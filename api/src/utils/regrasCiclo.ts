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
