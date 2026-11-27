import { create, isAxiosError } from 'axios';
import { API_BASE_URL } from '../config';
import type {
  AnimalResponse,
  LancamentoAnimal,
  Ciclo,
  CicloResponse,
  Leitura,
  LeituraResponse,
  RegistrarTokenPayload,
} from '../types';

const http = create({ baseURL: API_BASE_URL, timeout: 10000 });

/** Troca o endereço da API em tempo de execução (tela de configurações). */
export function definirBaseUrl(url: string) {
  http.defaults.baseURL = url;
}

/** Define (ou remove, se vazia) a chave de acesso enviada em todas as requisições. */
export function definirChave(chave: string) {
  if (chave) http.defaults.headers.common['x-api-key'] = chave;
  else delete http.defaults.headers.common['x-api-key'];
}

/** A resposta veio da nossa API (JSON com "erro"), e não de um proxy ou túnel no caminho. */
function respostaDaApi(err: unknown): boolean {
  return isAxiosError(err) && typeof (err.response?.data as { erro?: unknown } | undefined)?.erro === 'string';
}

/**
 * A API não foi alcançada: sem rede ou servidor desligado. O túnel (ngrok) responde no lugar dela:
 * 502/503/504 com a API parada e 404 (em HTML) com o próprio túnel desligado.
 */
function semConexao(err: unknown): boolean {
  if (!isAxiosError(err)) return false;
  const status = err.response?.status;
  if (status === undefined) return true;
  return [404, 502, 503, 504].includes(status) && !respostaDaApi(err);
}

/** Extrai a mensagem de erro enviada pela API (campo "erro"), se houver. */
export function mensagemDeErro(err: unknown): string {
  if (isAxiosError(err)) {
    const msg = (err.response?.data as { erro?: string } | undefined)?.erro;
    if (err.response?.status === 401) {
      return 'Chave de acesso inválida ou ausente. Confira a chave na aba Ajustes.';
    }
    if (semConexao(err)) return 'Sem conexão com a API. Verifique o endereço e a rede.';
    if (msg) return msg;
  }
  return 'Ocorreu um erro inesperado.';
}

/** Motivo curto de uma falha ao atualizar, para o aviso discreto no topo das telas. */
export function motivoDaFalha(err: unknown): string {
  if (semConexao(err)) return 'Sem conexão com a API';
  if (isAxiosError(err) && err.response?.status === 401) return 'Chave de acesso inválida';
  return 'Não foi possível atualizar';
}

function paraCiclo(c: CicloResponse): Ciclo {
  return {
    id: c.id,
    status: c.status,
    dataInicio: new Date(c.data_inicio),
    dataFechamento: c.data_fechamento ? new Date(c.data_fechamento) : null,
    diasEmAndamentoAoFechar: c.dias_em_andamento_ao_fechar ?? null,
    dataInicioMaturacao: c.data_inicio_maturacao ? new Date(c.data_inicio_maturacao) : null,
    dataConclusao: c.data_conclusao ? new Date(c.data_conclusao) : null,
    diasEstimadosMaturacao: c.dias_estimados_maturacao ?? 30,
    encerradoAntesDoPrazo: c.encerrado_antes_do_prazo ?? null,
    diasEstimados: c.dias_estimados_compostagem,
    totalAnimais: c.total_animais ?? 0,
    pesoTotalKg: c.peso_total_kg ?? 0,
    maiorPesoKg: c.maior_peso_kg ?? null,
    patogenosEliminados: c.patogenos_eliminados ?? false,
  };
}

/** Sensor sem leitura continua null (Number(null) daria 0, um valor medido falso). */
const numeroOuNulo = (v: string | number | null | undefined) => (v === null || v === undefined ? null : Number(v));

function paraLeitura(l: LeituraResponse): Leitura {
  return {
    id: l.id,
    temperaturaAmbiente: numeroOuNulo(l.temperatura_ambiente),
    umidadeAmbiente: numeroOuNulo(l.umidade_ambiente),
    temperaturaComposteira: numeroOuNulo(l.temperatura_composteira),
    gasAmoniaRaw: numeroOuNulo(l.gas_amonia_raw),
    gasNivel: l.gas_nivel ?? null,
    dataHora: new Date(l.data_hora),
    wifiRssi: l.wifi_rssi ?? null,
    wifiQualidade: l.wifi_qualidade ?? null,
    wifiPercentual: l.wifi_percentual ?? null,
  };
}

const segundos = (d: Date) => Math.floor(d.getTime() / 1000);

export async function buscarLeituras(limite = 30): Promise<Leitura[]> {
  const { data } = await http.get<LeituraResponse[]>('/leituras', { params: { limite } });
  return data.map(paraLeitura);
}

/**
 * Leituras de `de` (inclusive) até `ate` (exclusivo), da mais recente para a mais antiga.
 * Para a página seguinte, passe em `depoisDe` a última leitura recebida.
 */
export async function buscarLeiturasDoPeriodo(
  de: Date,
  ate: Date,
  limite: number,
  depoisDe?: Leitura,
): Promise<Leitura[]> {
  const { data } = await http.get<LeituraResponse[]>('/leituras', {
    params: {
      limite,
      de: segundos(de),
      ate: segundos(ate),
      ...(depoisDe ? { antes: segundos(depoisDe.dataHora), antes_id: depoisDe.id } : {}),
    },
  });
  return data.map(paraLeitura);
}

export async function registrarToken(token: string): Promise<void> {
  const payload: RegistrarTokenPayload = { token };
  await http.post('/tokens', payload);
}

/** Retorna null quando não há ciclo em andamento (a API responde 404). */
export async function buscarCicloAtual(): Promise<Ciclo | null> {
  try {
    const { data } = await http.get<CicloResponse>('/ciclos/atual');
    return paraCiclo(data);
  } catch (err) {
    // Só o 404 da API significa "nenhum ciclo"; o do túnel desligado é falta de conexão.
    if (isAxiosError(err) && err.response?.status === 404 && respostaDaApi(err)) return null;
    throw err;
  }
}

export async function iniciarCiclo(): Promise<Ciclo> {
  const { data } = await http.post<CicloResponse>('/ciclos');
  return paraCiclo(data);
}

export async function adicionarAnimal(pesoKg: number, quantidade: number): Promise<Ciclo> {
  const { data } = await http.post<{ ciclo: CicloResponse }>('/ciclos/animais', {
    peso_estimado_kg: pesoKg,
    quantidade,
  });
  return paraCiclo(data.ciclo);
}

/**
 * ENCHIMENTO -> ATIVA. `diasEmAndamento`: a compostagem já estava em andamento havia esse tanto de
 * dias (começou antes de usar o app); a contagem dos prazos parte de lá. Sem ele, começa agora.
 */
export async function fecharCelula(diasEmAndamento?: number): Promise<Ciclo> {
  const { data } = await http.post<CicloResponse>(
    '/ciclos/fechar',
    diasEmAndamento !== undefined ? { dias_em_andamento: diasEmAndamento } : {},
  );
  return paraCiclo(data);
}

/** Dados de um bloqueio por prazo não atingido (HTTP 403 da API). */
export interface PrazoNaoAtingido {
  mensagem: string;
  diasDecorridos: number;
  diasEstimados: number | null;
}

/** Retorna os dados do bloqueio se a API recusou por prazo não atingido, ou null para outros erros. */
export function lerPrazoNaoAtingido(err: unknown): PrazoNaoAtingido | null {
  if (!isAxiosError(err) || err.response?.status !== 403) return null;
  const corpo = err.response.data as {
    erro?: string;
    detalhes?: { dias_decorridos?: number; dias_estimados?: number | null };
  };
  return {
    mensagem: corpo.erro ?? 'O prazo de segurança não foi atingido.',
    diasDecorridos: corpo.detalhes?.dias_decorridos ?? 0,
    diasEstimados: corpo.detalhes?.dias_estimados ?? null,
  };
}

/**
 * ATIVA -> MATURACAO. `force: true` encerra antes do prazo de eliminação de patógenos (o usuário
 * assume o risco). `diasEstimadosMaturacao` define o prazo da cura; sem ele a API usa 30 dias.
 */
export async function iniciarMaturacao(force = false, diasEstimadosMaturacao?: number): Promise<void> {
  await http.post('/ciclos/maturacao', {
    force,
    ...(diasEstimadosMaturacao !== undefined ? { dias_estimados_maturacao: diasEstimadosMaturacao } : {}),
  });
}

export async function buscarCiclos(): Promise<Ciclo[]> {
  const { data } = await http.get<CicloResponse[]>('/ciclos');
  return data.map(paraCiclo);
}

export async function buscarAnimaisDoCiclo(cicloId: number): Promise<LancamentoAnimal[]> {
  const { data } = await http.get<AnimalResponse[]>(`/ciclos/${cicloId}/animais`);
  return data.map((a) => ({
    id: a.id,
    pesoKg: Number(a.peso_estimado_kg),
    quantidade: a.quantidade,
    dataAdicao: new Date(a.data_adicao),
  }));
}

/** MATURACAO -> CONCLUIDO. `force: true` conclui antes do período mínimo de maturação. */
export async function esvaziarCelula(force = false): Promise<void> {
  await http.post('/ciclos/esvaziar', { force });
}
