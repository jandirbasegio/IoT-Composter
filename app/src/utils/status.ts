import { colors } from '../theme';
import type { NivelAlerta, QualidadeWifi } from '../types';

export interface Status {
  nivel: NivelAlerta;
  cor: string;
  rotulo: string;
}

const NORMAL: Status = { nivel: 'NORMAL', cor: colors.normal, rotulo: 'Normal' };

// Mesmas faixas usadas pelo motor de alertas da API.
export function statusTemperatura(t: number): Status {
  if (t < 40) return { nivel: 'BAIXO', cor: colors.baixo, rotulo: 'Baixa' };
  if (t > 70) return { nivel: 'CRITICO', cor: colors.critico, rotulo: 'Crítica' };
  if (t > 65) return { nivel: 'MEDIO', cor: colors.medio, rotulo: 'Elevada' };
  return NORMAL;
}

export function statusGas(raw: number): Status {
  if (raw > 1800) return { nivel: 'CRITICO', cor: colors.critico, rotulo: 'Crítico' };
  if (raw >= 1000) return { nivel: 'MEDIO', cor: colors.medio, rotulo: 'Atenção' };
  return NORMAL;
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
