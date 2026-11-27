import { STATUS_CODES } from 'node:http';
import type { NextFunction, Request, Response } from 'express';

/**
 * Uma linha por requisição, para acompanhar na janela da API o que chega do ESP32 e do app:
 * "14:05:32  201 Created  POST /api/leituras  12 ms". O /health fica de fora: é só verificação.
 */
export function logRequisicoes(req: Request, res: Response, next: NextFunction) {
  const inicio = Date.now();
  res.on('finish', () => {
    if (req.path === '/health') return;
    const hora = new Date().toLocaleTimeString('pt-BR');
    const status = `${res.statusCode} ${STATUS_CODES[res.statusCode] ?? ''}`.trim();
    console.log(`${hora}  ${status}  ${req.method} ${req.originalUrl}  ${Date.now() - inicio} ms`);
  });
  next();
}
