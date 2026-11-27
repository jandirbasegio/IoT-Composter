import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Ciclo, Leitura } from '../types';

// Últimos dados recebidos da API, para o app continuar mostrando algo quando ela estiver fora.
// Mudou o formato de Leitura ou Ciclo? Aumente a versão: o cache antigo é descartado.
const VERSAO = 1;
const CHAVE_LEITURAS = 'cache_leituras';
const CHAVE_CICLO = 'cache_ciclo_atual';
const CHAVE_CICLOS = 'cache_ciclos';

export interface Salvo<T> {
  dados: T;
  /** Quando os dados vieram da API. */
  salvoEm: Date;
}

interface Envelope {
  versao: number;
  salvoEm: string;
  dados: unknown;
}

// JSON guarda Date como texto ISO; estas funções devolvem os campos de data como Date.
const data = (v: unknown) => new Date(v as string);
const dataOuNull = (v: unknown) => (v ? new Date(v as string) : null);

function reviverLeitura(l: Leitura): Leitura {
  return { ...l, dataHora: data(l.dataHora), gasNivel: l.gasNivel ?? null }; // ausente em caches antigos
}

function reviverCiclo(c: Ciclo): Ciclo {
  return {
    ...c,
    dataInicio: data(c.dataInicio),
    dataFechamento: dataOuNull(c.dataFechamento),
    diasEmAndamentoAoFechar: c.diasEmAndamentoAoFechar ?? null, // ausente em caches antigos
    dataInicioMaturacao: dataOuNull(c.dataInicioMaturacao),
    dataConclusao: dataOuNull(c.dataConclusao),
  };
}

async function ler<T>(chave: string, reviver: (dados: unknown) => T): Promise<Salvo<T> | null> {
  try {
    const texto = await AsyncStorage.getItem(chave);
    if (!texto) return null;
    const env = JSON.parse(texto) as Envelope;
    if (env.versao !== VERSAO) return null;
    return { dados: reviver(env.dados), salvoEm: new Date(env.salvoEm) };
  } catch {
    return null; // cache ilegível: segue como se não houvesse
  }
}

async function gravar(chave: string, dados: unknown): Promise<void> {
  const env: Envelope = { versao: VERSAO, salvoEm: new Date().toISOString(), dados };
  try {
    await AsyncStorage.setItem(chave, JSON.stringify(env));
  } catch {
    // Sem armazenamento o app só perde o modo offline.
  }
}

export const lerLeiturasSalvas = () =>
  ler(CHAVE_LEITURAS, (d) => (d as Leitura[]).map(reviverLeitura));
export const salvarLeituras = (leituras: Leitura[]) => gravar(CHAVE_LEITURAS, leituras);

export const lerCicloSalvo = () =>
  ler(CHAVE_CICLO, (d) => (d === null ? null : reviverCiclo(d as Ciclo)));
export const salvarCiclo = (ciclo: Ciclo | null) => gravar(CHAVE_CICLO, ciclo);

export const lerCiclosSalvos = () => ler(CHAVE_CICLOS, (d) => (d as Ciclo[]).map(reviverCiclo));
export const salvarCiclos = (ciclos: Ciclo[]) => gravar(CHAVE_CICLOS, ciclos);
