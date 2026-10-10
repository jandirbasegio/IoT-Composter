import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db.js';
import { RegraNegocioError } from '../errors.js';
import type { Composteira } from '../types/composteira.js';

export async function listarComposteiras(): Promise<Composteira[]> {
  const [rows] = await pool.query<RowDataPacket[]>('SELECT * FROM composteiras ORDER BY id');
  return rows as Composteira[];
}

export async function buscarComposteira(id: number): Promise<Composteira> {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT * FROM composteiras WHERE id = ?', [id]);
  if (!rows[0]) throw new RegraNegocioError(404, `Composteira ${id} não encontrada.`);
  return rows[0] as Composteira;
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
