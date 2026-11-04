import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import type { Pool, PoolConnection } from 'mysql2/promise';
import { pool } from '../config/db.js';
import { RegraNegocioError } from '../errors.js';
import type { Ciclo, CicloResumo, EventoAnimal } from '../types/ciclo.js';
import {
  MENSAGEM_MATURACAO_NAO_ATINGIDA,
  MENSAGEM_PRAZO_NAO_ATINGIDO,
  decidirPrazo,
  diasDecorridos,
} from '../utils/regrasCiclo.js';

type Executor = Pool | PoolConnection;

/** Ciclo monitorado (ATIVA ou MATURACAO) com o tempo desde o fechamento, pelo relógio do banco. */
export interface CicloMonitorado {
  ciclo: Ciclo;
  segundosDesdeFechamento: number;
}

/** Estados que ocupam a composteira: ela só fica livre quando o ciclo é esvaziado (CONCLUIDO). */
const STATUS_EM_ABERTO = `'ENCHIMENTO', 'ATIVA', 'MATURACAO'`;

/** Fórmula da Embrapa: tempo (dias) = 7,42 * raiz(peso em kg), do maior animal da leira. */
export function estimarDiasCompostagem(maiorPesoKg: number): number {
  return Math.ceil(7.42 * Math.sqrt(maiorPesoKg));
}

/** Normaliza a linha do banco (booleano de TINYINT, sem a coluna gerada interna). */
function paraCiclo(row: RowDataPacket): Ciclo {
  const { composteira_em_aberto: _interna, segundos_desde_fechamento: _tempo, ...resto } = row;
  return {
    ...resto,
    patogenos_eliminados: Boolean(row.patogenos_eliminados),
    // Ausente antes da migração 09.
    dias_em_andamento_ao_fechar:
      row.dias_em_andamento_ao_fechar === null || row.dias_em_andamento_ao_fechar === undefined
        ? null
        : Number(row.dias_em_andamento_ao_fechar),
    // NULL (não registrado) é diferente de false (cumpriu o prazo).
    encerrado_antes_do_prazo:
      row.encerrado_antes_do_prazo === null || row.encerrado_antes_do_prazo === undefined
        ? null
        : Boolean(row.encerrado_antes_do_prazo),
  } as Ciclo;
}

/** Trava a composteira para serializar operações de ciclo concorrentes sobre ela. */
async function travarComposteira(conn: PoolConnection, composteiraId: number): Promise<void> {
  const [rows] = await conn.execute<RowDataPacket[]>(
    'SELECT id FROM composteiras WHERE id = ? FOR UPDATE',
    [composteiraId],
  );
  if (!rows[0]) throw new RegraNegocioError(404, `Composteira ${composteiraId} não encontrada.`);
}

async function buscarCicloAberto(
  db: Executor,
  composteiraId: number,
  paraAtualizar = false,
): Promise<Ciclo | null> {
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT * FROM ciclos_compostagem
      WHERE composteira_id = ? AND status IN (${STATUS_EM_ABERTO})
      ORDER BY id DESC LIMIT 1 ${paraAtualizar ? 'FOR UPDATE' : ''}`,
    [composteiraId],
  );
  return rows[0] ? paraCiclo(rows[0]) : null;
}

export function obterCicloAtual(composteiraId: number): Promise<Ciclo | null> {
  return buscarCicloAberto(pool, composteiraId);
}

/** Ciclo ATIVA ou MATURACAO da composteira (se houver). Usado pelas regras de alerta. */
export async function obterCicloMonitorado(composteiraId: number): Promise<CicloMonitorado | null> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT *, TIMESTAMPDIFF(SECOND, data_fechamento, NOW()) AS segundos_desde_fechamento
       FROM ciclos_compostagem
      WHERE composteira_id = ? AND status IN ('ATIVA', 'MATURACAO') AND data_fechamento IS NOT NULL
      ORDER BY id DESC LIMIT 1`,
    [composteiraId],
  );
  if (!rows[0]) return null;
  return { ciclo: paraCiclo(rows[0]), segundosDesdeFechamento: Number(rows[0].segundos_desde_fechamento) };
}

const SELECT_RESUMO = `
  SELECT c.*,
         COALESCE(SUM(e.quantidade), 0) AS total_animais,
         COALESCE(SUM(e.quantidade * e.peso_estimado_kg), 0) AS peso_total_kg,
         MAX(e.peso_estimado_kg) AS maior_peso_kg
    FROM ciclos_compostagem c
    LEFT JOIN eventos_animais e ON e.ciclo_id = c.id`;

function paraResumo(row: RowDataPacket): CicloResumo {
  return {
    ...paraCiclo(row),
    total_animais: Number(row.total_animais),
    peso_total_kg: Number(row.peso_total_kg),
    maior_peso_kg: row.maior_peso_kg === null ? null : Number(row.maior_peso_kg),
  };
}

/** Ciclo em andamento da composteira com o total de animais, peso total e maior peso. */
export async function obterCicloAtualResumo(composteiraId: number): Promise<CicloResumo | null> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `${SELECT_RESUMO}
      WHERE c.composteira_id = ? AND c.status IN (${STATUS_EM_ABERTO})
      GROUP BY c.id ORDER BY c.id DESC LIMIT 1`,
    [composteiraId],
  );
  return rows[0] ? paraResumo(rows[0]) : null;
}

/** Ciclos (mais recentes primeiro) com o resumo dos animais; opcionalmente de uma composteira. */
export async function listarCiclos(composteiraId?: number): Promise<CicloResumo[]> {
  const filtro = composteiraId === undefined ? '' : 'WHERE c.composteira_id = ?';
  const [rows] = await pool.query<RowDataPacket[]>(
    `${SELECT_RESUMO} ${filtro} GROUP BY c.id ORDER BY c.id DESC LIMIT 50`,
    composteiraId === undefined ? [] : [composteiraId],
  );
  return rows.map(paraResumo);
}

export async function listarAnimaisDoCiclo(cicloId: number): Promise<EventoAnimal[]> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT * FROM eventos_animais WHERE ciclo_id = ? ORDER BY id DESC',
    [cicloId],
  );
  return rows.map((r) => ({
    ...(r as EventoAnimal),
    peso_estimado_kg: Number(r.peso_estimado_kg),
  }));
}

/** Executa `trabalho` numa transação com a composteira travada; faz commit/rollback e libera a conexão. */
async function emTransacao<T>(
  composteiraId: number,
  trabalho: (conn: PoolConnection) => Promise<T>,
): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await travarComposteira(conn, composteiraId);
    const resultado = await trabalho(conn);
    await conn.commit();
    return resultado;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function lerCiclo(conn: PoolConnection, cicloId: number): Promise<Ciclo> {
  const [rows] = await conn.execute<RowDataPacket[]>('SELECT * FROM ciclos_compostagem WHERE id = ?', [
    cicloId,
  ]);
  return paraCiclo(rows[0] as RowDataPacket);
}

export async function iniciarCiclo(composteiraId: number): Promise<Ciclo> {
  try {
    return await emTransacao(composteiraId, async (conn) => {
      const [comp] = await conn.execute<RowDataPacket[]>('SELECT status FROM composteiras WHERE id = ?', [
        composteiraId,
      ]);
      if (comp[0]?.status !== 'ATIVA') {
        throw new RegraNegocioError(409, `A composteira ${composteiraId} está inativa.`);
      }
      if (await buscarCicloAberto(conn, composteiraId, true)) {
        throw new RegraNegocioError(
          409,
          'Já existe um ciclo em andamento (ENCHIMENTO, ATIVA ou MATURACAO) nesta composteira. ' +
            'Esvazie a célula para iniciar outro.',
        );
      }
      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO ciclos_compostagem (composteira_id, status) VALUES (?, 'ENCHIMENTO')`,
        [composteiraId],
      );
      return lerCiclo(conn, result.insertId);
    });
  } catch (err) {
    // Rede de segurança: o índice único do banco barra dois ciclos abertos na mesma composteira.
    if ((err as { code?: string }).code === 'ER_DUP_ENTRY') {
      throw new RegraNegocioError(409, 'Já existe um ciclo em andamento nesta composteira.');
    }
    throw err;
  }
}

export function adicionarAnimal(
  composteiraId: number,
  pesoKg: number,
  quantidade = 1,
): Promise<{ evento: EventoAnimal; ciclo: Ciclo }> {
  return emTransacao(composteiraId, async (conn) => {
    const ciclo = await buscarCicloAberto(conn, composteiraId, true);
    if (!ciclo) {
      throw new RegraNegocioError(409, 'Nenhum ciclo em ENCHIMENTO. Inicie um ciclo primeiro.');
    }
    if (ciclo.status === 'ATIVA') {
      throw new RegraNegocioError(
        409,
        'A célula está ATIVA. Adicionar um animal agora zeraria a quarentena sanitária; ' +
          'inicie um novo ciclo depois de esvaziar a célula.',
      );
    }
    if (ciclo.status === 'MATURACAO') {
      throw new RegraNegocioError(
        409,
        'A célula está em MATURACAO. Esvazie a célula antes de iniciar um novo ciclo.',
      );
    }

    const [result] = await conn.execute<ResultSetHeader>(
      'INSERT INTO eventos_animais (ciclo_id, peso_estimado_kg, quantidade) VALUES (?, ?, ?)',
      [ciclo.id, pesoKg, quantidade],
    );

    const [maxRows] = await conn.execute<RowDataPacket[]>(
      'SELECT MAX(peso_estimado_kg) AS maior FROM eventos_animais WHERE ciclo_id = ?',
      [ciclo.id],
    );
    const dias = estimarDiasCompostagem(Number(maxRows[0]?.maior));
    await conn.execute('UPDATE ciclos_compostagem SET dias_estimados_compostagem = ? WHERE id = ?', [
      dias,
      ciclo.id,
    ]);

    const [eventoRows] = await conn.execute<RowDataPacket[]>('SELECT * FROM eventos_animais WHERE id = ?', [
      result.insertId,
    ]);
    const evento = eventoRows[0] as EventoAnimal;
    return {
      evento: { ...evento, peso_estimado_kg: Number(evento.peso_estimado_kg) },
      ciclo: { ...ciclo, dias_estimados_compostagem: dias },
    };
  });
}

/**
 * ENCHIMENTO -> ATIVA: inicia a contagem dos dias termofílicos (data_fechamento).
 * `diasEmAndamento`: a leira já compostava havia esse tanto de dias (começou antes de usar o
 * app). O fechamento é gravado esses dias atrás, para os prazos contarem o tempo já decorrido.
 * O selo sanitário não muda: continua exigindo 72 h de leituras reais acima de 55 °C.
 */
export function fecharCelula(composteiraId: number, diasEmAndamento?: number): Promise<Ciclo> {
  return emTransacao(composteiraId, async (conn) => {
    const ciclo = await buscarCicloAberto(conn, composteiraId, true);
    if (!ciclo || ciclo.status !== 'ENCHIMENTO') {
      throw new RegraNegocioError(409, 'Operação exige um ciclo com status ENCHIMENTO.');
    }
    const [rows] = await conn.execute<RowDataPacket[]>(
      'SELECT COUNT(*) AS total FROM eventos_animais WHERE ciclo_id = ?',
      [ciclo.id],
    );
    if (Number(rows[0]?.total) === 0) {
      throw new RegraNegocioError(409, 'Adicione ao menos um animal antes de fechar a célula.');
    }
    if (diasEmAndamento === undefined) {
      await conn.execute(
        `UPDATE ciclos_compostagem SET status = 'ATIVA', data_fechamento = CURRENT_TIMESTAMP WHERE id = ?`,
        [ciclo.id],
      );
    } else {
      try {
        await conn.execute(
          `UPDATE ciclos_compostagem
              SET status = 'ATIVA', data_fechamento = CURRENT_TIMESTAMP - INTERVAL ? DAY,
                  dias_em_andamento_ao_fechar = ?
            WHERE id = ?`,
          // Registrado para auditoria: esses dias foram informados pelo produtor, não medidos.
          [diasEmAndamento, diasEmAndamento, ciclo.id],
        );
      } catch (err) {
        if ((err as { code?: string }).code === 'ER_BAD_FIELD_ERROR') {
          throw new RegraNegocioError(
            500,
            'Banco desatualizado: rode api/sql/09_compostagem_em_andamento.sql para registrar compostagens em andamento.',
          );
        }
        throw err;
      }
    }
    return lerCiclo(conn, ciclo.id);
  });
}

export interface ResultadoMaturacao {
  ciclo: Ciclo;
  /** true quando o ciclo foi encerrado antes do prazo por decisão do usuário (force). */
  encerradoAntesDoPrazo: boolean;
}

/**
 * ATIVA -> MATURACAO com trava de segurança: exige dias_decorridos >= dias_estimados.
 * `diasEstimadosMaturacao` (opcional) define o prazo da cura deste ciclo.
 * Antes do prazo responde 403, a menos que `force` seja true (o usuário assume o risco).
 */
export function iniciarMaturacao(
  composteiraId: number,
  force = false,
  diasEstimadosMaturacao?: number,
): Promise<ResultadoMaturacao> {
  return emTransacao(composteiraId, async (conn) => {
    const ciclo = await buscarCicloAberto(conn, composteiraId, true);
    if (!ciclo || ciclo.status !== 'ATIVA') {
      throw new RegraNegocioError(409, 'Operação exige um ciclo com status ATIVA.');
    }

    const [rows] = await conn.execute<RowDataPacket[]>(
      'SELECT TIMESTAMPDIFF(SECOND, data_fechamento, NOW()) AS segundos FROM ciclos_compostagem WHERE id = ?',
      [ciclo.id],
    );
    const decorridos = diasDecorridos(Number(rows[0]?.segundos ?? 0));
    const decisao = decidirPrazo(decorridos, ciclo.dias_estimados_compostagem, force);

    if (!decisao.permitido) {
      throw new RegraNegocioError(403, MENSAGEM_PRAZO_NAO_ATINGIDO, {
        dias_decorridos: decorridos,
        dias_estimados: ciclo.dias_estimados_compostagem,
        patogenos_eliminados: ciclo.patogenos_eliminados,
        pode_forcar: true,
      });
    }

    // Zera o relógio do anti-spam de temperatura: o alerta de reativação da maturação não deve
    // ser suprimido por um alerta da fase ativa disparado nas horas anteriores.
    await conn.execute(
      `UPDATE ciclos_compostagem
          SET status = 'MATURACAO', data_inicio_maturacao = NOW(), ultimo_alerta_temperatura = NULL,
              dias_estimados_maturacao = COALESCE(?, dias_estimados_maturacao)
        WHERE id = ?`,
      // Sem o parâmetro, mantém o valor atual do ciclo (30 dias por padrão).
      [diasEstimadosMaturacao ?? null, ciclo.id],
    );
    return { ciclo: await lerCiclo(conn, ciclo.id), encerradoAntesDoPrazo: decisao.forcado };
  });
}

/**
 * MATURACAO -> CONCLUIDO ("esvaziar célula"): exige dias_decorridos na maturação >=
 * dias_estimados_maturacao (30 por padrão). Antes disso responde 403, a menos que `force`
 * seja true. Ao concluir, a composteira fica livre para um novo ciclo.
 */
export function esvaziarCelula(composteiraId: number, force = false): Promise<ResultadoMaturacao> {
  return emTransacao(composteiraId, async (conn) => {
    const ciclo = await buscarCicloAberto(conn, composteiraId, true);
    if (!ciclo || ciclo.status !== 'MATURACAO') {
      throw new RegraNegocioError(409, 'Operação exige um ciclo com status MATURACAO.');
    }

    const [rows] = await conn.execute<RowDataPacket[]>(
      `SELECT TIMESTAMPDIFF(SECOND, COALESCE(data_inicio_maturacao, data_fechamento), NOW()) AS segundos
         FROM ciclos_compostagem WHERE id = ?`,
      [ciclo.id],
    );
    const decorridos = diasDecorridos(Number(rows[0]?.segundos ?? 0));
    const decisao = decidirPrazo(decorridos, ciclo.dias_estimados_maturacao, force);

    if (!decisao.permitido) {
      throw new RegraNegocioError(403, MENSAGEM_MATURACAO_NAO_ATINGIDA, {
        dias_decorridos: decorridos,
        dias_estimados: ciclo.dias_estimados_maturacao,
        pode_forcar: true,
      });
    }

    await conn.execute(
      `UPDATE ciclos_compostagem
          SET status = 'CONCLUIDO', data_conclusao = NOW(), encerrado_antes_do_prazo = ?
        WHERE id = ?`,
      // Gravado para auditoria: o fato de ter sido forçado não pode se perder depois da resposta.
      [decisao.forcado, ciclo.id],
    );
    return { ciclo: await lerCiclo(conn, ciclo.id), encerradoAntesDoPrazo: decisao.forcado };
  });
}
