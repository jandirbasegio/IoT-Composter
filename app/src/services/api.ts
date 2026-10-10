import axios from 'axios';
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

const http = axios.create({ baseURL: API_BASE_URL, timeout: 10000 });

/** Troca o endereço da API em tempo de execução (tela de configurações). */
export function definirBaseUrl(url: string) {
  http.defaults.baseURL = url;
}

/** Extrai a mensagem de erro enviada pela API (campo "erro"), se houver. */
export function mensagemDeErro(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const msg = (err.response?.data as { erro?: string } | undefined)?.erro;
    if (msg) return msg;
    if (!err.response) return 'Sem conexÃ£o com a API. Verifique o IP e a rede.';
  }
  return 'Ocorreu um erro inesperado.';
}

function paraCiclo(c: CicloResponse): Ciclo {
  return {
    id: c.id,
    status: c.status,
    dataInicio: new Date(c.data_inicio),
    dataFechamento: c.data_fechamento ? new Date(c.data_fechamento) : null,
    diasEstimados: c.dias_estimados_compostagem,
    totalAnimais: c.total_animais ?? 0,
    pesoTotalKg: c.peso_total_kg ?? 0,
    maiorPesoKg: c.maior_peso_kg ?? null,
  };
}

export async function buscarLeituras(limite = 30): Promise<Leitura[]> {
  const { data } = await http.get<LeituraResponse[]>('/leituras', { params: { limite } });
  return data.map((l) => ({
    id: l.id,
    temperaturaAmbiente: Number(l.temperatura_ambiente),
    umidadeAmbiente: Number(l.umidade_ambiente),
    temperaturaComposteira: Number(l.temperatura_composteira),
    gasAmoniaRaw: l.gas_amonia_raw,
    dataHora: new Date(l.data_hora),
  }));
}

export async function registrarToken(token: string): Promise<void> {
  const payload: RegistrarTokenPayload = { token };
  await http.post('/tokens', payload);
}

/** Retorna null quando nÃ£o hÃ¡ ciclo em andamento (a API responde 404). */
export async function buscarCicloAtual(): Promise<Ciclo | null> {
  try {
    const { data } = await http.get<CicloResponse>('/ciclos/atual');
    return paraCiclo(data);
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 404) return null;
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

export async function fecharCelula(): Promise<Ciclo> {
  const { data } = await http.post<CicloResponse>('/ciclos/fechar');
  return paraCiclo(data);
}

export async function iniciarMaturacao(): Promise<void> {
  await http.post('/ciclos/maturacao');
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
