import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db.js';
import {
  PATOGENOS_JANELA_HORAS,
  PATOGENOS_LACUNA_MAX_MIN,
  PATOGENOS_TEMP_MIN_C,
  PATOGENOS_VERIFICACAO_MIN,
} from '../config/regras.js';

/** Resumo das leituras da composteira na janela de 72 h, calculado pelo banco. */
export interface ResumoJanela {
  total: number;
  /** Leituras com temperatura <= limite (qualquer uma quebra a sequência). */
  abaixoDoLimite: number;
  /** Segundos entre o início da janela e a primeira leitura. */
  segundosAteAPrimeira: number | null;
  /** Segundos entre a última leitura e agora. */
  segundosDesdeAUltima: number | null;
  /** Maior intervalo entre duas leituras seguidas, em segundos. */
  maiorLacunaSegundos: number;
}

/**
 * Time-at-temperature: a janela inteira precisa estar coberta por leituras, todas acima do
 * limite e sem buracos de telemetria maiores que a tolerância. Leituras sem a temperatura da
 * leira (sensor com problema) não entram: o tempo sem medição conta como buraco. Função pura.
 */
export function janelaCumpreSelo(
  r: ResumoJanela,
  lacunaMaxSegundos = PATOGENOS_LACUNA_MAX_MIN * 60,
): boolean {
  if (r.total === 0 || r.segundosAteAPrimeira === null || r.segundosDesdeAUltima === null) return false;
  return (
    r.abaixoDoLimite === 0 &&
    r.segundosAteAPrimeira <= lacunaMaxSegundos &&
    r.segundosDesdeAUltima <= lacunaMaxSegundos &&
    r.maiorLacunaSegundos <= lacunaMaxSegundos
  );
}

async function resumirJanela(composteiraId: number): Promise<ResumoJanela> {
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(x.t <= ?), 0) AS abaixo,
            TIMESTAMPDIFF(SECOND, NOW() - INTERVAL ${PATOGENOS_JANELA_HORAS} HOUR, MIN(x.data_hora)) AS ate_primeira,
            TIMESTAMPDIFF(SECOND, MAX(x.data_hora), NOW()) AS desde_ultima,
            COALESCE(MAX(x.lacuna_s), 0) AS maior_lacuna
       FROM (
         SELECT temperatura_composteira AS t, data_hora,
                TIMESTAMPDIFF(SECOND, LAG(data_hora) OVER (ORDER BY data_hora, id), data_hora) AS lacuna_s
           FROM leituras_sensores
          WHERE composteira_id = ? AND data_hora >= NOW() - INTERVAL ${PATOGENOS_JANELA_HORAS} HOUR
            AND temperatura_composteira IS NOT NULL
       ) x`,
    [PATOGENOS_TEMP_MIN_C, composteiraId],
  );
  const r = rows[0] as RowDataPacket;
  const numeroOuNulo = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    total: Number(r.total),
    abaixoDoLimite: Number(r.abaixo),
    segundosAteAPrimeira: numeroOuNulo(r.ate_primeira),
    segundosDesdeAUltima: numeroOuNulo(r.desde_ultima),
    maiorLacunaSegundos: Number(r.maior_lacuna),
  };
}

// Só otimização (evita varrer 72 h a cada POST do ESP32); a decisão em si vem sempre do banco.
const ultimaVerificacao = new Map<number, number>();

/**
 * Se um ciclo ATIVA ficou 72 h seguidas acima de 55 °C, marca patogenos_eliminados = true.
 * O selo nunca é revertido. Retorna true quando o selo foi concedido nesta chamada.
 */
export async function verificarSeloSanitario(
  cicloId: number,
  composteiraId: number,
  segundosDesdeFechamento: number,
  jaEliminados: boolean,
): Promise<boolean> {
  if (jaEliminados) return false;
  // A célula precisa estar fechada há pelo menos a janela inteira.
  if (segundosDesdeFechamento < PATOGENOS_JANELA_HORAS * 3600) return false;

  const agora = Date.now();
  if (agora - (ultimaVerificacao.get(cicloId) ?? 0) < PATOGENOS_VERIFICACAO_MIN * 60_000) return false;
  ultimaVerificacao.set(cicloId, agora);

  if (!janelaCumpreSelo(await resumirJanela(composteiraId))) return false;

  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE ciclos_compostagem SET patogenos_eliminados = TRUE
      WHERE id = ? AND status = 'ATIVA' AND patogenos_eliminados = FALSE`,
    [cicloId],
  );
  return result.affectedRows === 1;
}
