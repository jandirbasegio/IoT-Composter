import type { Request, Response } from 'express';
import { buscarComposteira, criarComposteira, listarComposteiras } from '../services/composteiraService.js';
import { tratarErro } from '../utils/http.js';
import { lerId } from '../utils/parametros.js';

export async function getComposteiras(_req: Request, res: Response) {
  try {
    return res.json(await listarComposteiras());
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function getComposteira(req: Request, res: Response) {
  const id = lerId(req.params.composteiraId);
  if (id === null) return res.status(400).json({ erro: 'composteiraId inválido' });
  try {
    return res.json(await buscarComposteira(id));
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function postComposteira(req: Request, res: Response) {
  const nome = typeof req.body?.nome === 'string' ? req.body.nome.trim() : '';
  if (nome.length < 1 || nome.length > 80) {
    return res.status(400).json({ erro: 'nome deve ter entre 1 e 80 caracteres' });
  }
  try {
    return res.status(201).json(await criarComposteira(nome));
  } catch (err) {
    return tratarErro(err, res);
  }
}
