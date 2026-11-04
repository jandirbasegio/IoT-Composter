import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db.js';
import { RegraNegocioError } from '../errors.js';
import { comQualidadeWifi } from '../utils/wifi.js';

export interface Leitura {
  composteira_id: number;
  temperatura_ambiente: number;
  umidade_ambiente: number;
  temperatura_composteira: number;
  gas_amonia_raw: number;
  /** Intensidade do sinal Wi-Fi em dBm (negativo; mais perto de 0 = melhor). Ausente = não informado. */
  wifi_rssi?: number;
  /** Momento em que o sensor leu, em segundos desde 1970. Ausente = horário de chegada. */
  lido_em?: number;
}

export type ResultadoSalvar = { duplicada: false; id: number } | { duplicada: true };

/**
 * Salva a leitura. Uma leitura repetida (mesma composteira e mesmo segundo) não é erro: o
 * ESP32 reenvia quando não recebe a resposta, então a API responde "duplicada" e segue.
 */
export async function salvarLeitura(l: Leitura): Promise<ResultadoSalvar> {
  const comHorario = l.lido_em !== undefined;
  try {
    const [result] = await pool.execute<ResultSetHeader>(
      comHorario
        ? `INSERT INTO leituras_sensores
             (composteira_id, temperatura_ambiente, umidade_ambiente, temperatura_composteira, gas_amonia_raw, wifi_rssi, data_hora)
           VALUES (?, ?, ?, ?, ?, ?, FROM_UNIXTIME(?))`
        : `INSERT INTO leituras_sensores
             (composteira_id, temperatura_ambiente, umidade_ambiente, temperatura_composteira, gas_amonia_raw, wifi_rssi)
           VALUES (?, ?, ?, ?, ?, ?)`,
      [
        l.composteira_id,
        l.temperatura_ambiente,
        l.umidade_ambiente,
        l.temperatura_composteira,
        l.gas_amonia_raw,
        l.wifi_rssi ?? null,
        ...(comHorario ? [l.lido_em as number] : []),
      ],
    );
    return { duplicada: false, id: result.insertId };
  } catch (err) {
    const codigo = (err as { code?: string }).code;
    if (codigo === 'ER_DUP_ENTRY') return { duplicada: true };
    if (codigo === 'ER_NO_REFERENCED_ROW_2') {
      throw new RegraNegocioError(404, `Composteira ${l.composteira_id} não encontrada.`);
    }
    throw err;
  }
}

export async function ultimasLeituras(limite = 20, composteiraId?: number) {
  // LIMIT é interpolado (inteiro validado) pois prepared statements do mysql2 não aceitam LIMIT ?
  const n = Math.max(1, Math.floor(limite));
  const filtro = composteiraId === undefined ? '' : 'WHERE composteira_id = ?';
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT * FROM leituras_sensores ${filtro} ORDER BY data_hora DESC, id DESC LIMIT ${n}`,
    composteiraId === undefined ? [] : [composteiraId],
  );
  return rows.map((r) => comQualidadeWifi(r as RowDataPacket & { wifi_rssi?: number | null }));
}
