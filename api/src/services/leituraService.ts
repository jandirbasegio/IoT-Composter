import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db.js';
import { RegraNegocioError } from '../errors.js';

export interface Leitura {
  composteira_id: number;
  temperatura_ambiente: number;
  umidade_ambiente: number;
  temperatura_composteira: number;
  gas_amonia_raw: number;
}

export async function salvarLeitura(l: Leitura): Promise<number> {
  try {
    const [result] = await pool.execute<ResultSetHeader>(
      `INSERT INTO leituras_sensores
         (composteira_id, temperatura_ambiente, umidade_ambiente, temperatura_composteira, gas_amonia_raw)
       VALUES (?, ?, ?, ?, ?)`,
      [l.composteira_id, l.temperatura_ambiente, l.umidade_ambiente, l.temperatura_composteira, l.gas_amonia_raw],
    );
    return result.insertId;
  } catch (err) {
    if ((err as { code?: string }).code === 'ER_NO_REFERENCED_ROW_2') {
      throw new RegraNegocioError(404, `Composteira ${l.composteira_id} não encontrada.`);
    }
    throw err;
  }
}

export async function ultimasLeituras(limite = 20, composteiraId?: number): Promise<RowDataPacket[]> {
  // LIMIT é interpolado (inteiro validado) pois prepared statements do mysql2 não aceitam LIMIT ?
  const n = Math.max(1, Math.floor(limite));
  const filtro = composteiraId === undefined ? '' : 'WHERE composteira_id = ?';
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT * FROM leituras_sensores ${filtro} ORDER BY data_hora DESC, id DESC LIMIT ${n}`,
    composteiraId === undefined ? [] : [composteiraId],
  );
  return rows;
}
