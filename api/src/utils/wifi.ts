import { WIFI_RSSI_MAX_DBM, WIFI_RSSI_MIN_DBM, WIFI_RSSI_NIVEIS } from '../config/regras.js';

export type QualidadeWifi = 'EXCELENTE' | 'BOA' | 'REGULAR' | 'FRACA' | 'MUITO_FRACA';

/**
 * Valida o RSSI informado pelo ESP32. Devolve o inteiro em dBm, ou undefined quando ausente ou
 * implausível (o WiFi.RSSI() devolve 0 sem conexão): o RSSI é diagnóstico e nunca deve derrubar
 * uma leitura de sensores.
 */
export function lerWifiRssi(valor: unknown): number | undefined {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return undefined;
  const dbm = Math.round(valor);
  return dbm >= WIFI_RSSI_MIN_DBM && dbm <= WIFI_RSSI_MAX_DBM ? dbm : undefined;
}

/** Classifica o RSSI (dBm) em uma faixa de qualidade legível. */
export function qualidadeWifi(rssi: number): QualidadeWifi {
  return WIFI_RSSI_NIVEIS.find((n) => rssi >= n.minDbm)?.qualidade ?? 'MUITO_FRACA';
}

/** Converte o RSSI em 0 a 100 % (-100 dBm = 0 %, -50 dBm ou mais = 100 %), para barras no app. */
export function percentualWifi(rssi: number): number {
  return Math.max(0, Math.min(100, 2 * (rssi + 100)));
}

/** Acrescenta `wifi_qualidade` e `wifi_percentual` à linha do banco (null se o ESP32 não informou). */
export function comQualidadeWifi<T extends { wifi_rssi?: number | null }>(linha: T) {
  const rssi = linha.wifi_rssi;
  const tem = rssi !== null && rssi !== undefined;
  return {
    ...linha,
    wifi_qualidade: tem ? qualidadeWifi(rssi) : null,
    wifi_percentual: tem ? percentualWifi(rssi) : null,
  };
}
