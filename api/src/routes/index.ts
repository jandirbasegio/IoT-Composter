import { Router } from 'express';
import {
  getAnimaisDoCiclo,
  getCicloAtual,
  getCiclos,
  postAdicionarAnimal,
  postEsvaziarCelula,
  postFecharCelula,
  postIniciarCiclo,
  postIniciarMaturacao,
} from '../controllers/cicloController.js';
import { getComposteira, getComposteiras, postComposteira } from '../controllers/composteiraController.js';
import { criarLeitura, criarLote, listarLeituras } from '../controllers/leituraController.js';
import { registrarToken } from '../controllers/tokenController.js';

const router = Router();

router.post('/leituras', criarLeitura);
router.post('/leituras/lote', criarLote);
router.get('/leituras', listarLeituras);
router.post('/tokens', registrarToken);

router.get('/composteiras', getComposteiras);
router.post('/composteiras', postComposteira);
router.get('/composteiras/:composteiraId', getComposteira);

// Ações de ciclo: por composteira (`/composteiras/:composteiraId/ciclos/...`) e, por
// compatibilidade com o app atual, na composteira padrão (`/ciclos/...`).
for (const base of ['/composteiras/:composteiraId/ciclos', '/ciclos']) {
  router.get(base, getCiclos);
  router.post(base, postIniciarCiclo);
  router.get(`${base}/atual`, getCicloAtual);
  router.post(`${base}/animais`, postAdicionarAnimal);
  router.post(`${base}/fechar`, postFecharCelula);
  router.post(`${base}/maturacao`, postIniciarMaturacao);
  router.post(`${base}/esvaziar`, postEsvaziarCelula);
}
router.get('/ciclos/:id/animais', getAnimaisDoCiclo);

export default router;
