import { processarAlertas } from './alertaService.js';
import { obterCicloMonitorado } from './cicloService.js';
import type { Leitura } from './leituraService.js';
import { verificarSeloSanitario } from './patogenoService.js';

/**
 * Efeitos colaterais de uma leitura já salva: alertas (ATIVA e MATURACAO) e selo sanitário (ATIVA).
 * Roda em segundo plano; erros são registrados e nunca chegam ao ESP32.
 */
export async function processarLeitura(leitura: Leitura): Promise<void> {
  const monitorado = await obterCicloMonitorado(leitura.composteira_id);
  if (!monitorado) return;
  const { ciclo, segundosDesdeFechamento } = monitorado;
  const status = ciclo.status === 'MATURACAO' ? 'MATURACAO' : 'ATIVA';

  // Independentes: a falha de um não derruba o outro.
  const resultados = await Promise.allSettled([
    processarAlertas(leitura, ciclo.id, { status, segundosDesdeFechamento }),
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
