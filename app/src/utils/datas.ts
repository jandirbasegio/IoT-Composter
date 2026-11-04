// Datas no fuso do celular. Um "dia" vai da meia-noite até a meia-noite seguinte.

export const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

const DIAS_DA_SEMANA = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

export function inicioDoDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Soma dias de calendário (não 24 h), para não errar em mudanças de horário de verão. */
export function somarDias(d: Date, dias: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias);
}

export function mesmoDia(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

const doisDigitos = (n: number) => String(n).padStart(2, '0');

/** 04/11/2026 */
export function formatarDia(d: Date): string {
  return `${doisDigitos(d.getDate())}/${doisDigitos(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** 14:05 */
export function formatarHora(d: Date): string {
  return `${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`;
}

/** "Hoje, 04/11", "Ontem, 03/11" ou "Segunda-feira, 02/11/2026". */
export function rotuloDoDia(d: Date, hoje = new Date()): string {
  const curto = `${doisDigitos(d.getDate())}/${doisDigitos(d.getMonth() + 1)}`;
  if (mesmoDia(d, hoje)) return `Hoje, ${curto}`;
  if (mesmoDia(d, somarDias(hoje, -1))) return `Ontem, ${curto}`;
  return `${DIAS_DA_SEMANA[d.getDay()]}, ${formatarDia(d)}`;
}
