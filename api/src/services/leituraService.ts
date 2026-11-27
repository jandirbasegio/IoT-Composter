import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/db.js';
import { RegraNegocioError } from '../errors.js';
import { consultaLeituras, type FiltroLeituras } from '../utils/filtroLeituras.js';
import { comNivelGas } from '../utils/gas.js';
import { comQualidadeWifi } from '../utils/wifi.js';

/** Nos sensores, null = sem leitura (sensor com problema ou desconectado; o ESP32 mandou vazio). */
export interface Leitura {
  composteira_id: number;
  temperatura_ambiente: number | null;
  umidade_ambiente: number | null;
  temperatura_composteira: number | null;
  gas_amonia_raw: number | null;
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

/** Leituras da mais recente para a mais antiga, conforme o filtro (período, composteira, página). */
export async function buscarLeituras(filtro: FiltroLeituras) {
  const { sql, params } = consultaLeituras(filtro);
  const [rows] = await pool.query<RowDataPacket[]>(sql, params);
  return rows.map((r) =>
    comNivelGas(comQualidadeWifi(r as RowDataPacket & { wifi_rssi?: number | null; gas_amonia_raw?: number | null })),
  );
}
