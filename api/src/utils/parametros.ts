/** Converte um parâmetro de rota/query em id inteiro positivo; null se inválido. */
export function lerId(valor: unknown): number | null {
  if (typeof valor !== 'string' || !/^\d+$/.test(valor)) return null;
  const n = Number(valor);
  return Number.isSafeInteger(n) && n >= 1 ? n : null;
}
