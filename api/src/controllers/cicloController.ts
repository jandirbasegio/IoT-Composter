import type { Request, Response } from 'express';
import { COMPOSTEIRA_PADRAO_ID, MATURACAO_DIAS_MAX, MATURACAO_DIAS_MIN } from '../config/regras.js';
import {
  adicionarAnimal,
  esvaziarCelula,
  fecharCelula,
  iniciarCiclo,
  iniciarMaturacao,
  listarAnimaisDoCiclo,
  listarCiclos,
  obterCicloAtualResumo,
} from '../services/cicloService.js';
import { tratarErro } from '../utils/http.js';
import { lerId } from '../utils/parametros.js';
import { lerDiasEmAndamento } from '../utils/regrasCiclo.js';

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

  // Opcional: a leira já compostava havia N dias (começou antes de usar o app).
  const emAndamento = lerDiasEmAndamento(req.body?.dias_em_andamento);
  if (!emAndamento.valido) return res.status(400).json({ erro: emAndamento.erro });
  try {
    return res.json(await fecharCelula(composteiraId, emAndamento.dias));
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
  // Opcional: o produtor define o prazo da cura. Sem ele, o ciclo mantém o padrão (30 dias).
  const dias = req.body?.dias_estimados_maturacao;
  if (
    dias !== undefined &&
    (!Number.isInteger(dias) || dias < MATURACAO_DIAS_MIN || dias > MATURACAO_DIAS_MAX)
  ) {
    return res.status(400).json({
      erro: `dias_estimados_maturacao deve ser um inteiro entre ${MATURACAO_DIAS_MIN} e ${MATURACAO_DIAS_MAX}`,
    });
  }
  try {
    const { ciclo, encerradoAntesDoPrazo } = await iniciarMaturacao(composteiraId, force, dias);
    return res.json({ ...ciclo, encerrado_antes_do_prazo: encerradoAntesDoPrazo });
  } catch (err) {
    return tratarErro(err, res);
  }
}

/** MATURACAO -> CONCLUIDO. Antes do prazo responde 403; `force: true` assume o risco. */
export async function postEsvaziarCelula(req: Request, res: Response) {
  const composteiraId = composteiraDaRota(req, res);
  if (composteiraId === null) return;

  const force = req.body?.force ?? false;
  if (typeof force !== 'boolean') {
    return res.status(400).json({ erro: 'force deve ser true ou false' });
  }
  try {
    const { ciclo, encerradoAntesDoPrazo } = await esvaziarCelula(composteiraId, force);
    return res.json({
      ...ciclo,
      encerrado_antes_do_prazo: encerradoAntesDoPrazo,
      ...(encerradoAntesDoPrazo
        ? { aviso: 'Ciclo concluído antes do período mínimo de maturação. O composto pode não estar estabilizado.' }
        : {}),
    });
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
