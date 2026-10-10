import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_IP, API_PORT } from '../config';
import { definirBaseUrl } from './api';

const CHAVE = 'api_host';
const PADRAO = `${API_IP}:${API_PORT}`;

/** Aceita "192.168.0.15" ou "192.168.0.15:3000"; devolve null se for inválido. */
export function normalizarHost(texto: string): string | null {
  const limpo = texto.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const m = /^([A-Za-z0-9.-]+)(?::(\d{1,5}))?$/.exec(limpo);
  if (!m) return null;
  const porta = m[2] ? Number(m[2]) : API_PORT;
  if (porta < 1 || porta > 65535) return null;
  return `${m[1]}:${porta}`;
}

export function hostPadrao(): string {
  return PADRAO;
}

/** Lê o host salvo (se houver) e aplica ao cliente HTTP. Retorna o host em uso. */
export async function carregarHost(): Promise<string> {
  let host = PADRAO;
  try {
    const salvo = await AsyncStorage.getItem(CHAVE);
    if (salvo) host = salvo;
  } catch {
    // Sem armazenamento: segue com o padrão de config.ts.
  }
  definirBaseUrl(`http://${host}/api`);
  return host;
}

export async function salvarHost(host: string): Promise<void> {
  await AsyncStorage.setItem(CHAVE, host);
  definirBaseUrl(`http://${host}/api`);
}

export async function restaurarHost(): Promise<void> {
  await AsyncStorage.removeItem(CHAVE);
  definirBaseUrl(`http://${PADRAO}/api`);
}
