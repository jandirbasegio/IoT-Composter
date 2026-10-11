import { LEITURA_ALERTA_IDADE_MAX_MIN } from '../config/regras.js';
import { processarAlertas } from './alertaService.js';
import { obterCicloMonitorado } from './cicloService.js';
import type { Leitura } from './leituraService.js';
import { verificarSeloSanitario } from './patogenoService.js';

/**
 * Só leituras recentes geram push. Uma leitura reenviada depois de uma queda de internet
 * descreve o passado: alertar sobre ela seria ruído (o produtor já foi avisado, ou o problema
 * já passou). O selo sanitário não tem essa restrição: usa o horário real de cada leitura.
 */
export function leituraEhRecente(leitura: Leitura, agoraMs = Date.now()): boolean {
  if (leitura.lido_em === undefined) return true; // sem horário: chegou agora
  return agoraMs - leitura.lido_em * 1000 <= LEITURA_ALERTA_IDADE_MAX_MIN * 60_000;
}

/**
 * Efeitos colaterais de uma leitura já salva: alertas (ATIVA e MATURACAO) e selo sanitário (ATIVA).
 * Roda em segundo plano; erros são registrados e nunca chegam ao ESP32.
 */
export async function processarLeitura(
  leitura: Leitura,
  { alertar }: { alertar: boolean } = { alertar: true },
): Promise<void> {
  const monitorado = await obterCicloMonitorado(leitura.composteira_id);
  if (!monitorado) return;
  const { ciclo, segundosDesdeFechamento } = monitorado;
  const status = ciclo.status === 'MATURACAO' ? 'MATURACAO' : 'ATIVA';

  // Independentes: a falha de um não derruba o outro.
  const resultados = await Promise.allSettled([
    alertar
      ? processarAlertas(leitura, ciclo.id, { status, segundosDesdeFechamento })
      : Promise.resolve(),
    // O selo sanitário só se conquista na fase ativa.
    status === 'ATIVA'
      ? verificarSeloSanitario(
          ciclo.id,
          ciclo.composteira_id,
          segundosDesdeFechamento,
          ciclo.patogenos_eliminados,
        )
      : Promise.resolve(false),
  ]);
  for (const r of resultados) {
    if (r.status === 'rejected') console.error('Erro ao processar leitura:', r.reason);
  }
}
