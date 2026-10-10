const MS_DIA = 24 * 60 * 60 * 1000;

export function formatarPeso(kg: number): string {
  return `${kg.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg`;
}

export function formatarData(d: Date): string {
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function rotuloAnimais(qtd: number): string {
  return `${qtd} ${qtd === 1 ? 'animal' : 'animais'}`;
}

/** Data prevista para o fim da compostagem (fechamento + dias estimados). */
export function previsaoTermino(fechamento: Date | null, dias: number | null): Date | null {
  if (!fechamento || !dias) return null;
  return new Date(fechamento.getTime() + dias * MS_DIA);
}
