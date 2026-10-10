import type { Request, Response } from 'express';
import { RegraNegocioError } from '../errors.js';
import {
  adicionarAnimal,
  fecharCelula,
  iniciarCiclo,
  iniciarMaturacao,
  listarAnimaisDoCiclo,
  listarCiclos,
  obterCicloAtualResumo,
} from '../services/cicloService.js';

function tratarErro(err: unknown, res: Response) {
  if (err instanceof RegraNegocioError) {
    return res.status(err.status).json({ erro: err.message });
  }
  console.error(err);
  return res.status(500).json({ erro: 'Erro interno' });
}

export async function getCicloAtual(_req: Request, res: Response) {
  try {
    const ciclo = await obterCicloAtualResumo();
    return ciclo ? res.json(ciclo) : res.status(404).json({ erro: 'Nenhum ciclo em andamento' });
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function postIniciarCiclo(_req: Request, res: Response) {
  try {
    return res.status(201).json(await iniciarCiclo());
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function postAdicionarAnimal(req: Request, res: Response) {
  const peso = req.body?.peso_estimado_kg;
  if (typeof peso !== 'number' || !Number.isFinite(peso) || peso <= 0 || peso > 1000) {
    return res.status(400).json({ erro: 'peso_estimado_kg deve ser um n√∫mero entre 0 e 1000' });
  }
  const quantidade = req.body?.quantidade ?? 1;
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 1000) {
    return res.status(400).json({ erro: 'quantidade deve ser um inteiro entre 1 e 1000' });
  }
  try {
    return res.status(201).json(await adicionarAnimal(peso, quantidade));
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function getCiclos(_req: Request, res: Response) {
  try {
    return res.json(await listarCiclos());
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function getAnimaisDoCiclo(req: Request, res: Response) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ erro: 'id de ciclo inv·lido' });
  }
  try {
    return res.json(await listarAnimaisDoCiclo(id));
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function postFecharCelula(_req: Request, res: Response) {
  try {
    return res.json(await fecharCelula());
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function postIniciarMaturacao(_req: Request, res: Response) {
  try {
    return res.json(await iniciarMaturacao());
  } catch (err) {
    return tratarErro(err, res);
  }
}
