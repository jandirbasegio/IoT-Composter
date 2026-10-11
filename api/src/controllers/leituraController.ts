import type { Request, Response } from 'express';
import { leituraEhRecente, processarLeitura } from '../services/processamentoLeitura.js';
import { salvarLeitura, ultimasLeituras, type Leitura } from '../services/leituraService.js';
import { tratarErro } from '../utils/http.js';
import { lerId } from '../utils/parametros.js';
import { validarLeitura, validarLote } from '../utils/validacaoLeitura.js';

export async function criarLeitura(req: Request, res: Response) {
  const validacao = validarLeitura(req.body);
  if (!validacao.valida) {
    return res.status(400).json({ erro: 'Leitura rejeitada', detalhes: validacao.erros });
  }
  const { leitura } = validacao;

  try {
    const salva = await salvarLeitura(leitura);
    // Reenvio de algo que já estava salvo: sucesso, para o ESP32 apagar da fila dele.
    if (salva.duplicada) return res.status(200).json({ duplicada: true });

    // Alertas e selo sanitário rodam em segundo plano para não atrasar o ESP32.
    processarLeitura(leitura, { alertar: leituraEhRecente(leitura) }).catch((err) =>
      console.error('Erro ao processar leitura:', err),
    );

    return res.status(201).json({ id: salva.id, ...leitura });
  } catch (err) {
    return tratarErro(err, res);
  }
}

/**
 * Recebe várias leituras de uma vez (o ESP32 esvaziando a fila depois de uma queda de internet).
 * Responde 200 com o resultado por item; leituras inválidas ficam em `rejeitadas` e as já salvas
 * contam como `duplicadas`, então reenviar o mesmo lote é seguro.
 */
export async function criarLote(req: Request, res: Response) {
  const validacao = validarLote(req.body);
  if (!validacao.valido) return res.status(400).json({ erro: validacao.erro });

  try {
    let salvas = 0;
    let duplicadas = 0;
    const gravadas: Leitura[] = [];
    // Em sequência: mantém a ordem do reenvio e não sobrecarrega o banco.
    for (const { leitura } of validacao.leituras) {
      const r = await salvarLeitura(leitura);
      if (r.duplicada) duplicadas++;
      else {
        salvas++;
        gravadas.push(leitura);
      }
    }

    // Uma única avaliação por lote, com a leitura mais recente: evita uma enxurrada de pushes.
    if (gravadas.length > 0) {
      const maisRecente = gravadas.reduce((a, b) => ((b.lido_em ?? Infinity) > (a.lido_em ?? Infinity) ? b : a));
      processarLeitura(maisRecente, { alertar: leituraEhRecente(maisRecente) }).catch((err) =>
        console.error('Erro ao processar lote:', err),
      );
    }

    return res.status(200).json({
      recebidas: validacao.leituras.length + validacao.rejeitadas.length,
      salvas,
      duplicadas,
      rejeitadas: validacao.rejeitadas,
    });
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
