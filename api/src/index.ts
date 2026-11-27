import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import { exigirChave } from './middleware/autenticacao.js';
import { logRequisicoes } from './middleware/logRequisicoes.js';
import routes from './routes/index.js';

const CHAVE_TAMANHO_MIN = 16;
const apiKey = process.env.API_KEY?.trim() || undefined;

if (apiKey !== undefined && apiKey.length < CHAVE_TAMANHO_MIN) {
  throw new Error(`API_KEY muito curta: use pelo menos ${CHAVE_TAMANHO_MIN} caracteres.`);
}
if (apiKey === undefined) {
  console.warn('AVISO: API_KEY não definida. A API está sem autenticação; não a exponha à internet.');
}

const app = express();

// Primeiro de tudo, para registrar também as respostas 401 (sem chave) e 400 (JSON inválido).
app.use(logRequisicoes);
app.use(cors());
app.use(express.json());

// Sem autenticação, para o proxy e o monitoramento verificarem se a API está de pé.
app.get('/health', (_req, res) => res.json({ ok: true }));

app.use('/api', exigirChave(apiKey), routes);

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => {
  console.log(`API da composteira rodando na porta ${port}`);
});
