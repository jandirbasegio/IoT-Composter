import { lerId } from './parametros.js';

export const LIMITE_PADRAO = 20;
export const LIMITE_MAXIMO = 200;

export interface FiltroLeituras {
  limite: number;
  composteiraId?: number;
  /** Início do período (inclusive), em segundos desde 1970. */
  de?: number;
  /** Fim do período (exclusivo), em segundos desde 1970. */
  ate?: number;
  /** Paginação: só leituras anteriores a esta (a última da página anterior). */
  antes?: { epoch: number; id: number };
}

export type ResultadoFiltro = { valido: true; filtro: FiltroLeituras } | { valido: false; erro: string };

const ISO_COM_FUSO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;

/**
 * Lê um instante da query: segundos desde 1970 ou ISO 8601 com fuso. Sem fuso seria ambíguo
 * (dependeria do fuso do servidor), por isso é recusado.
 */
export function lerInstante(valor: unknown): number | null {
  if (typeof valor !== 'string') return null;
  if (/^\d{1,11}$/.test(valor)) return Number(valor);
  if (!ISO_COM_FUSO.test(valor)) return null;
  const ms = Date.parse(valor);
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
}

/** Valida a query de GET /leituras: limite, composteira_id, período (de/ate) e cursor (antes/antes_id). */
export function lerFiltroLeituras(query: Record<string, unknown>): ResultadoFiltro {
  const pedido = Number(query.limite);
  const filtro: FiltroLeituras = {
    limite: Number.isInteger(pedido) && pedido >= 1 ? Math.min(pedido, LIMITE_MAXIMO) : LIMITE_PADRAO,
  };
  const formato = 'use segundos desde 1970 ou ISO 8601 com fuso (ex.: 2026-11-04T00:00:00-03:00)';

  if (query.composteira_id !== undefined) {
    const id = lerId(query.composteira_id);
    if (id === null) return { valido: false, erro: 'composteira_id inválido' };
    filtro.composteiraId = id;
  }

  for (const campo of ['de', 'ate'] as const) {
    if (query[campo] === undefined) continue;
    const epoch = lerInstante(query[campo]);
    if (epoch === null) return { valido: false, erro: `${campo} inválido: ${formato}` };
    filtro[campo] = epoch;
  }
  if (filtro.de !== undefined && filtro.ate !== undefined && filtro.de >= filtro.ate) {
    return { valido: false, erro: 'de precisa ser anterior a ate' };
  }

  if (query.antes !== undefined || query.antes_id !== undefined) {
    const epoch = lerInstante(query.antes);
    const id = lerId(query.antes_id);
    if (epoch === null || id === null) {
      return { valido: false, erro: 'antes e antes_id vão juntos: data_hora e id da última leitura recebida' };
    }
    filtro.antes = { epoch, id };
  }

  return { valido: true, filtro };
}

/** Monta a consulta, da leitura mais recente para a mais antiga. */
export function consultaLeituras(filtro: FiltroLeituras): { sql: string; params: number[] } {
  const condicoes: string[] = [];
  const params: number[] = [];
  if (filtro.composteiraId !== undefined) {
    condicoes.push('composteira_id = ?');
    params.push(filtro.composteiraId);
  }
  // FROM_UNIXTIME converte no mesmo fuso da sessão em que o TIMESTAMP é comparado.
  if (filtro.de !== undefined) {
    condicoes.push('data_hora >= FROM_UNIXTIME(?)');
    params.push(filtro.de);
  }
  if (filtro.ate !== undefined) {
    condicoes.push('data_hora < FROM_UNIXTIME(?)');
    params.push(filtro.ate);
  }
  // Mesmo critério do ORDER BY, para a página seguinte não repetir nem pular leituras.
  if (filtro.antes) {
    condicoes.push('(data_hora < FROM_UNIXTIME(?) OR (data_hora = FROM_UNIXTIME(?) AND id < ?))');
    params.push(filtro.antes.epoch, filtro.antes.epoch, filtro.antes.id);
  }

  const where = condicoes.length ? `WHERE ${condicoes.join(' AND ')} ` : '';
  // LIMIT é interpolado (inteiro validado) pois prepared statements do mysql2 não aceitam LIMIT ?
  const n = Math.max(1, Math.floor(filtro.limite));
  return {
    sql: `SELECT * FROM leituras_sensores ${where}ORDER BY data_hora DESC, id DESC LIMIT ${n}`,
    params,
  };
}
