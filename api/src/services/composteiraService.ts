import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db.js';
import { RegraNegocioError } from '../errors.js';
import type { Composteira } from '../types/composteira.js';

// A ocupação não é guardada: vem do ciclo em aberto (índice único), então nunca fica
// dessincronizada. A composteira volta a ficar livre quando o ciclo é esvaziado (CONCLUIDO).
const SELECT_COM_OCUPACAO = `
  SELECT c.id, c.nome, c.status,
         k.id AS ciclo_aberto_id, k.status AS ciclo_aberto_status
    FROM composteiras c
    LEFT JOIN ciclos_compostagem k ON k.composteira_em_aberto = c.id`;

function paraComposteira(row: RowDataPacket): Composteira {
  return {
    id: row.id,
    nome: row.nome,
    status: row.status,
    ocupada: row.ciclo_aberto_id !== null,
    ciclo_aberto_id: row.ciclo_aberto_id,
    ciclo_aberto_status: row.ciclo_aberto_status,
  };
}

export async function listarComposteiras(): Promise<Composteira[]> {
  const [rows] = await pool.query<RowDataPacket[]>(`${SELECT_COM_OCUPACAO} ORDER BY c.id`);
  return rows.map(paraComposteira);
}

export async function buscarComposteira(id: number): Promise<Composteira> {
  const [rows] = await pool.execute<RowDataPacket[]>(`${SELECT_COM_OCUPACAO} WHERE c.id = ?`, [id]);
  if (!rows[0]) throw new RegraNegocioError(404, `Composteira ${id} não encontrada.`);
  return paraComposteira(rows[0]);
}

export async function criarComposteira(nome: string): Promise<Composteira> {
  try {
    const [result] = await pool.execute<ResultSetHeader>('INSERT INTO composteiras (nome) VALUES (?)', [nome]);
    return buscarComposteira(result.insertId);
  } catch (err) {
    if ((err as { code?: string }).code === 'ER_DUP_ENTRY') {
      throw new RegraNegocioError(409, `Já existe uma composteira chamada "${nome}".`);
    }
    throw err;
  }
}
