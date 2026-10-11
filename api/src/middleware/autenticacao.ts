import { timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/** Comparação em tempo constante, para a chave não vazar por diferença de tempo de resposta. */
export function chaveValida(recebida: unknown, esperada: string): boolean {
  if (typeof recebida !== 'string') return false;
  const a = Buffer.from(recebida);
  const b = Buffer.from(esperada);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Exige o cabeçalho `x-api-key` igual à chave configurada em API_KEY.
 * Sem chave configurada a verificação fica desligada (desenvolvimento local).
 */
export function exigirChave(esperada: string | undefined) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!esperada) return next();
    if (chaveValida(req.header('x-api-key'), esperada)) return next();
    return res.status(401).json({ erro: 'Chave de acesso inválida ou ausente' });
  };
}
