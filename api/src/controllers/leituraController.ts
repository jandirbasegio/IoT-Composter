import type { Request, Response } from 'express';
import { processarLeitura } from '../services/processamentoLeitura.js';
import { salvarLeitura, ultimasLeituras } from '../services/leituraService.js';
import { tratarErro } from '../utils/http.js';
import { lerId } from '../utils/parametros.js';
import { validarLeitura } from '../utils/validacaoLeitura.js';

export async function criarLeitura(req: Request, res: Response) {
  const validacao = validarLeitura(req.body);
  if (!validacao.valida) {
    return res.status(400).json({ erro: 'Leitura rejeitada', detalhes: validacao.erros });
  }
  const { leitura } = validacao;

  try {
    const id = await salvarLeitura(leitura);

    // Alertas e selo sanitário rodam em segundo plano para não atrasar o ESP32.
    processarLeitura(leitura).catch((err) => console.error('Erro ao processar leitura:', err));

    return res.status(201).json({ id, ...leitura });
  } catch (err) {
    return tratarErro(err, res);
  }
}

export async function listarLeituras(req: Request, res: Response) {
  const pedido = Number(req.query.limite);
  const limite = Number.isInteger(pedido) && pedido >= 1 ? Math.min(pedido, 200) : 20;

  let composteiraId: number | undefined;
  if (req.query.composteira_id !== undefined) {
    const id = lerId(req.query.composteira_id);
    if (id === null) return res.status(400).json({ erro: 'composteira_id inválido' });
    composteiraId = id;
  }

  try {
    return res.json(await ultimasLeituras(limite, composteiraId));
  } catch (err) {
    return tratarErro(err, res);
  }
}
