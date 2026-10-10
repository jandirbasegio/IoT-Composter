import type { Response } from 'express';
import { RegraNegocioError } from '../errors.js';

/** Converte erros de negócio em resposta HTTP; qualquer outro vira 500 sem vazar detalhes. */
export function tratarErro(err: unknown, res: Response) {
  if (err instanceof RegraNegocioError) {
    return res.status(err.status).json({ erro: err.message, ...(err.detalhes ? { detalhes: err.detalhes } : {}) });
  }
  console.error(err);
  return res.status(500).json({ erro: 'Erro interno' });
}
