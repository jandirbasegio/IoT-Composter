import { EM_ANDAMENTO_DIAS_MAX, EM_ANDAMENTO_DIAS_MIN } from '../config/regras.js';

const SEGUNDOS_DIA = 24 * 60 * 60;

export function diasDecorridos(segundosDesdeFechamento: number): number {
  return Math.max(0, Math.floor(segundosDesdeFechamento / SEGUNDOS_DIA));
}

export const MENSAGEM_PRAZO_NAO_ATINGIDO =
  'O tempo de eliminação de patógenos não foi atingido. Risco de contaminação.';

export const MENSAGEM_MATURACAO_NAO_ATINGIDA =
  'O período mínimo de maturação não foi atingido. O composto pode não estar estabilizado.';

export type DecisaoPrazo = { permitido: true; forcado: boolean } | { permitido: false };
export type DecisaoMaturacao = DecisaoPrazo;

/**
 * Trava de prazo: só libera com dias_decorridos >= prazo, ou se o usuário assumir o risco
 * (force). Serve às duas travas: ATIVA -> MATURACAO e MATURACAO -> CONCLUIDO. Função pura.
 */
export function decidirPrazo(
  diasDecorridosNaFase: number,
  prazoDias: number | null,
  force: boolean,
): DecisaoPrazo {
  if (prazoDias === null || diasDecorridosNaFase >= prazoDias) {
    return { permitido: true, forcado: false };
  }
  return force ? { permitido: true, forcado: true } : { permitido: false };
}

/** Trava ATIVA -> MATURACAO (prazo de eliminação de patógenos). */
export const decidirMaturacao = decidirPrazo;

export type ResultadoDiasEmAndamento = { valido: true; dias?: number } | { valido: false; erro: string };

/**
 * Valida `dias_em_andamento` do fechamento da célula: há quantos dias a leira já compostava
 * antes de usar o app. Ausente (ou null) = compostagem nova. Função pura.
 */
export function lerDiasEmAndamento(valor: unknown): ResultadoDiasEmAndamento {
  if (valor === undefined || valor === null) return { valido: true };
  if (
    typeof valor !== 'number' ||
    !Number.isInteger(valor) ||
    valor < EM_ANDAMENTO_DIAS_MIN ||
    valor > EM_ANDAMENTO_DIAS_MAX
  ) {
    return {
      valido: false,
      erro: `dias_em_andamento deve ser um inteiro entre ${EM_ANDAMENTO_DIAS_MIN} e ${EM_ANDAMENTO_DIAS_MAX}`,
    };
  }
  return { valido: true, dias: valor };
}
