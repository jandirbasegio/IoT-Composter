import type { Request, Response } from 'express';
import { COMPOSTEIRA_PADRAO_ID } from '../config/regras.js';
import {
  adicionarAnimal,
  fecharCelula,
  iniciarCiclo,
  iniciarMaturacao,
  listarAnimaisDoCiclo,
  listarCiclos,
  obterCicloAtualResumo,
} from '../services/cicloService.js';
import { tratarErro } from '../utils/http.js';
import { lerId } from '../utils/parametros.js';

/**
 * Composteira da requisição: `/composteiras/:composteiraId/...` usa o id da rota; as rotas
 * antigas (`/ciclos/...`) continuam apontando para a composteira padrão.
 */
function composteiraDaRota(req: Request, res: Response): number | null {
  const bruto = req.params.composteiraId;
  if (bruto === undefined) return COMPOSTEIRA_PADRAO_ID;
  const id = lerId(bruto);
  if (id === null) {
    res.status(400).json({ erro: 'composteiraId inválido' });
    return null;
  }
  return id;
}

export async function getCicloAtual(req: Request, res: Response) {
  const composteiraId = composteiraDaRota(req, res);
  if (composteiraId === null) return;
  try {
    const ciclo = await obterCicloAtualResumo(composteiraId);
    return ciclo ? res.json(ciclo) : res.status(404).json({ erro: 'Nenhum ciclo em andamento' });
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function postIniciarCiclo(req: Request, res: Response) {
  const composteiraId = composteiraDaRota(req, res);
  if (composteiraId === null) return;
  try {
    return res.status(201).json(await iniciarCiclo(composteiraId));
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function postAdicionarAnimal(req: Request, res: Response) {
  const composteiraId = composteiraDaRota(req, res);
  if (composteiraId === null) return;

  const peso = req.body?.peso_estimado_kg;
  if (typeof peso !== 'number' || !Number.isFinite(peso) || peso <= 0 || peso > 1000) {
    return res.status(400).json({ erro: 'peso_estimado_kg deve ser um número entre 0 e 1000' });
  }
  const quantidade = req.body?.quantidade ?? 1;
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 1000) {
    return res.status(400).json({ erro: 'quantidade deve ser um inteiro entre 1 e 1000' });
  }
  try {
    return res.status(201).json(await adicionarAnimal(composteiraId, peso, quantidade));
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function postFecharCelula(req: Request, res: Response) {
  const composteiraId = composteiraDaRota(req, res);
  if (composteiraId === null) return;
  try {
    return res.json(await fecharCelula(composteiraId));
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function postIniciarMaturacao(req: Request, res: Response) {
  const composteiraId = composteiraDaRota(req, res);
  if (composteiraId === null) return;

  const force = req.body?.force ?? false;
  if (typeof force !== 'boolean') {
    return res.status(400).json({ erro: 'force deve ser true ou false' });
  }
  try {
    const { ciclo, encerradoAntesDoPrazo } = await iniciarMaturacao(composteiraId, force);
    return res.json({ ...ciclo, encerrado_antes_do_prazo: encerradoAntesDoPrazo });
  } catch (err) {
    return tratarErro(err, res);
  }
}

/** Histórico de ciclos: de uma composteira (rota aninhada, ou ?composteira_id=) ou de todas. */
export async function getCiclos(req: Request, res: Response) {
  let composteiraId: number | undefined;
  const bruto = req.params.composteiraId ?? req.query.composteira_id;
  if (bruto !== undefined) {
    const id = lerId(bruto);
    if (id === null) return res.status(400).json({ erro: 'composteira_id inválido' });
    composteiraId = id;
  }
  try {
    return res.json(await listarCiclos(composteiraId));
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function getAnimaisDoCiclo(req: Request, res: Response) {
  const id = lerId(req.params.id);
  if (id === null) return res.status(400).json({ erro: 'id de ciclo inválido' });
  try {
    return res.json(await listarAnimaisDoCiclo(id));
  } catch (err) {
    return tratarErro(err, res);
  }
}
