import { processarAlertas } from './alertaService.js';
import { obterCicloAtivo } from './cicloService.js';
import type { Leitura } from './leituraService.js';
import { verificarSeloSanitario } from './patogenoService.js';

/**
 * Efeitos colaterais de uma leitura já salva: alertas e selo sanitário, só para ciclos ATIVA.
 * Roda em segundo plano; erros são registrados e nunca chegam ao ESP32.
 */
export async function processarLeitura(leitura: Leitura): Promise<void> {
  const ativo = await obterCicloAtivo(leitura.composteira_id);
  if (!ativo) return;
  const { ciclo, segundosDesdeFechamento } = ativo;

  // Independentes: a falha de um não derruba o outro.
  const resultados = await Promise.allSettled([
    processarAlertas(leitura, ciclo.id, { segundosDesdeFechamento }),
    verificarSeloSanitario(
      ciclo.id,
      ciclo.composteira_id,
      segundosDesdeFechamento,
      ciclo.patogenos_eliminados,
    ),
  ]);
  for (const r of resultados) {
    if (r.status === 'rejected') console.error('Erro ao processar leitura:', r.reason);
  }
}
