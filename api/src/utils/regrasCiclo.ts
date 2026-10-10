const SEGUNDOS_DIA = 24 * 60 * 60;

export function diasDecorridos(segundosDesdeFechamento: number): number {
  return Math.max(0, Math.floor(segundosDesdeFechamento / SEGUNDOS_DIA));
}

export const MENSAGEM_PRAZO_NAO_ATINGIDO =
  'O tempo de eliminação de patógenos não foi atingido. Risco de contaminação.';

export type DecisaoMaturacao = { permitido: true; forcado: boolean } | { permitido: false };

/**
 * Trava de segurança ATIVA -> MATURACAO: só libera com dias_decorridos >= dias_estimados,
 * ou se o usuário assumir o risco (force). Função pura.
 */
export function decidirMaturacao(
  diasDecorridosNoCiclo: number,
  diasEstimados: number | null,
  force: boolean,
): DecisaoMaturacao {
  if (diasEstimados === null || diasDecorridosNoCiclo >= diasEstimados) {
    return { permitido: true, forcado: false };
  }
  return force ? { permitido: true, forcado: true } : { permitido: false };
}
