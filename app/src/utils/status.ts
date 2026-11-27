import { colors } from '../theme';
import type { Leitura, NivelAlerta, NivelGas, QualidadeWifi } from '../types';

export interface Status {
  nivel: NivelAlerta;
  cor: string;
  rotulo: string;
}

const NORMAL: Status = { nivel: 'NORMAL', cor: colors.normal, rotulo: 'Normal' };
/** Sensor com problema ou desconectado: o ESP32 enviou o valor vazio. */
export const SEM_LEITURA: Status = { nivel: 'SEM_LEITURA', cor: colors.textoSuave, rotulo: 'Sem leitura' };

/** Valor do sensor com `casas` decimais, ou "—" quando o sensor está sem leitura. */
export function formatarSensor(valor: number | null, casas: number): string {
  return valor === null ? '—' : valor.toFixed(casas);
}

// Mesmas faixas usadas pelo motor de alertas da API.
export function statusTemperatura(t: number | null): Status {
  if (t === null) return SEM_LEITURA;
  if (t < 40) return { nivel: 'BAIXO', cor: colors.baixo, rotulo: 'Baixa' };
  if (t > 70) return { nivel: 'CRITICO', cor: colors.critico, rotulo: 'Crítica' };
  if (t > 65) return { nivel: 'MEDIO', cor: colors.medio, rotulo: 'Elevada' };
  return NORMAL;
}

const GAS: Record<NivelGas, Status> = {
  CRITICO: { nivel: 'CRITICO', cor: colors.critico, rotulo: 'Muito alto' },
  MEDIO: { nivel: 'MEDIO', cor: colors.medio, rotulo: 'Médio' },
  BAIXO: { nivel: 'NORMAL', cor: colors.normal, rotulo: 'Baixo' },
  DESPREZIVEL: { nivel: 'NORMAL', cor: colors.normal, rotulo: 'Desprezível' },
};

/**
 * O nível do gás vem pronto da API: as faixas ficam só em api/src/config/regras.ts (GAS_NIVEIS),
 * então recalibrar o sensor não exige gerar o app de novo.
 */
export function statusGas(l: Pick<Leitura, 'gasAmoniaRaw' | 'gasNivel'>): Status {
  if (l.gasAmoniaRaw === null) return SEM_LEITURA;
  return l.gasNivel ? GAS[l.gasNivel] : NORMAL; // sem nível: API ainda não atualizada
}

const WIFI: Record<QualidadeWifi, { cor: string; rotulo: string }> = {
  EXCELENTE: { cor: colors.normal, rotulo: 'Excelente' },
  BOA: { cor: colors.normal, rotulo: 'Boa' },
  REGULAR: { cor: colors.medio, rotulo: 'Regular' },
  FRACA: { cor: colors.critico, rotulo: 'Fraca' },
  MUITO_FRACA: { cor: colors.critico, rotulo: 'Muito fraca' },
};

export function statusWifi(qualidade: QualidadeWifi): { cor: string; rotulo: string } {
  return WIFI[qualidade];
}

export function formatarDataHora(d: Date): string {
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
