import { GAS_NIVEIS } from '../config/regras.js';

/** Nível do gás. DESPREZIVEL = abaixo da menor faixa: sem gás, valor desconsiderado. */
export type NivelGas = 'CRITICO' | 'MEDIO' | 'BAIXO' | 'DESPREZIVEL';

/** Classifica o valor bruto do MQ-135 pelas faixas de `GAS_NIVEIS`. */
export function nivelGas(raw: number): NivelGas {
  return GAS_NIVEIS.find((n) => raw >= n.minRaw)?.nivel ?? 'DESPREZIVEL';
}

/** Acrescenta `gas_nivel` à linha do banco (null quando o sensor estava sem leitura). */
export function comNivelGas<T extends { gas_amonia_raw?: number | null }>(linha: T) {
  const raw = linha.gas_amonia_raw;
  return { ...linha, gas_nivel: raw === null || raw === undefined ? null : nivelGas(raw) };
}
