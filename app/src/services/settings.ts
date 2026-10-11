import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_IP, API_PORT } from '../config';
import { normalizarEndereco } from '../utils/endereco';
import { definirBaseUrl, definirChave } from './api';

const CHAVE_ENDERECO = 'api_endereco';
const CHAVE_LEGADA_HOST = 'api_host'; // versões antigas guardavam só "ip:porta"
const CHAVE_ACESSO = 'api_chave';
const ENDERECO_PADRAO = `http://${API_IP}:${API_PORT}`;

export interface ConfigApi {
  /** Origem da API sem o /api, ex.: "https://composteira.duckdns.org" ou "http://192.168.0.15:3000". */
  endereco: string;
  /** Chave enviada no cabeçalho x-api-key (vazia = sem autenticação). */
  chave: string;
}

export { normalizarEndereco };

export function enderecoPadrao(): string {
  return ENDERECO_PADRAO;
}

function aplicar(config: ConfigApi) {
  definirBaseUrl(`${config.endereco}/api`);
  definirChave(config.chave);
}

/** Lê a configuração salva (se houver) e a aplica ao cliente HTTP. */
export async function carregarConfig(): Promise<ConfigApi> {
  const config: ConfigApi = { endereco: ENDERECO_PADRAO, chave: '' };
  try {
    const salvo = await AsyncStorage.getItem(CHAVE_ENDERECO);
    const legado = salvo ? null : await AsyncStorage.getItem(CHAVE_LEGADA_HOST);
    if (salvo) config.endereco = salvo;
    else if (legado) config.endereco = normalizarEndereco(legado) ?? ENDERECO_PADRAO;
    config.chave = (await AsyncStorage.getItem(CHAVE_ACESSO)) ?? '';
  } catch {
    // Sem armazenamento: segue com o padrão de config.ts.
  }
  aplicar(config);
  return config;
}

export async function salvarConfig(config: ConfigApi): Promise<void> {
  await AsyncStorage.setItem(CHAVE_ENDERECO, config.endereco);
  await AsyncStorage.setItem(CHAVE_ACESSO, config.chave);
  aplicar(config);
}

export async function restaurarConfig(): Promise<ConfigApi> {
  await AsyncStorage.multiRemove([CHAVE_ENDERECO, CHAVE_LEGADA_HOST, CHAVE_ACESSO]);
  const config: ConfigApi = { endereco: ENDERECO_PADRAO, chave: '' };
  aplicar(config);
  return config;
}
