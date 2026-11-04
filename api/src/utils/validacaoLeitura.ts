import {
  COMPOSTEIRA_PADRAO_ID,
  LEITURA_FUTURO_TOLERANCIA_MIN,
  LEITURA_IDADE_MAX_DIAS,
  LOTE_MAX_LEITURAS,
} from '../config/regras.js';
import type { Leitura } from '../services/leituraService.js';
import { lerWifiRssi } from './wifi.js';

interface Faixa {
  min: number;
  max: number;
  inteiro?: boolean;
}

type CampoNumerico =
  | 'temperatura_composteira'
  | 'umidade_ambiente'
  | 'temperatura_ambiente'
  | 'gas_amonia_raw';

// Limites físicos dos sensores (descartam, por exemplo, o -127 do DS18B20 desconectado).
const FAIXAS: Record<CampoNumerico, Faixa> = {
  temperatura_composteira: { min: -10, max: 125 }, // DS18B20 (faixa do sensor; 85,00 tratado à parte)
  umidade_ambiente: { min: 0, max: 100 }, // DHT22
  temperatura_ambiente: { min: -10, max: 60 }, // DHT22
  gas_amonia_raw: { min: 0, max: 4095, inteiro: true }, // MQ-135, ADC de 12 bits
};

/** O DS18B20 devolve exatamente 85,00 °C no reset por queda de energia e -127 desconectado. */
const TEMPERATURAS_DE_FALHA_DS18B20 = [85, -127];

/** Compara no mesmo grão do banco (DECIMAL(5,2)): 84,996 também vira 85,00 ao ser salvo. */
function ehTemperaturaDeFalha(valor: number): boolean {
  const centesimos = Math.round(valor * 100);
  return TEMPERATURAS_DE_FALHA_DS18B20.some((falha) => centesimos === falha * 100);
}

export type ResultadoLidoEm = { valido: true; epoch: number } | { valido: false; erro: string };

const ISO_COM_FUSO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;

/**
 * Valida o horário em que o sensor leu (para reenvio de leituras guardadas durante uma queda).
 * Aceita segundos desde 1970 (número) ou texto ISO 8601 com fuso. Devolve epoch em segundos.
 * Rejeita horários no futuro (além da tolerância de relógio) e antigos demais.
 */
export function validarLidoEm(valor: unknown, agoraMs = Date.now()): ResultadoLidoEm {
  const formato = 'lido_em: use segundos desde 1970 (epoch) ou texto ISO 8601 com fuso (ex.: 2026-10-10T14:30:00Z)';
  let ms: number;

  if (typeof valor === 'number') {
    if (!Number.isFinite(valor) || valor <= 0 || valor > 1e11) return { valido: false, erro: formato };
    ms = Math.floor(valor) * 1000;
  } else if (typeof valor === 'string') {
    if (!ISO_COM_FUSO.test(valor)) return { valido: false, erro: formato };
    ms = Date.parse(valor);
    if (Number.isNaN(ms)) return { valido: false, erro: formato };
  } else {
    return { valido: false, erro: formato };
  }

  if (ms > agoraMs + LEITURA_FUTURO_TOLERANCIA_MIN * 60_000) {
    return { valido: false, erro: 'lido_em: horário no futuro (confira o relógio do ESP32)' };
  }
  if (ms < agoraMs - LEITURA_IDADE_MAX_DIAS * 86_400_000) {
    return { valido: false, erro: `lido_em: leitura com mais de ${LEITURA_IDADE_MAX_DIAS} dias` };
  }
  return { valido: true, epoch: Math.floor(ms / 1000) };
}

export type ResultadoValidacao =
  | { valida: true; leitura: Leitura }
  | { valida: false; erros: string[] };

/**
 * Valida uma leitura. `composteiraPadrao` vale quando o item não traz composteira_id
 * (firmwares antigos não enviam; no lote vem do corpo).
 */
export function validarLeitura(
  body: unknown,
  composteiraPadrao: number = COMPOSTEIRA_PADRAO_ID,
  agoraMs = Date.now(),
): ResultadoValidacao {
  const dados = (body ?? {}) as Record<string, unknown>;
  const erros: string[] = [];

  for (const [campo, faixa] of Object.entries(FAIXAS) as [CampoNumerico, Faixa][]) {
    const valor = dados[campo];
    if (typeof valor !== 'number' || !Number.isFinite(valor)) {
      erros.push(`${campo}: deve ser um número`);
    } else if (valor < faixa.min || valor > faixa.max) {
      erros.push(`${campo}: ${valor} fora da faixa permitida (${faixa.min} a ${faixa.max})`);
    } else if (faixa.inteiro && !Number.isInteger(valor)) {
      erros.push(`${campo}: deve ser inteiro`);
    } else if (campo === 'temperatura_composteira' && ehTemperaturaDeFalha(valor)) {
      erros.push(
        'temperatura_composteira: 85.00 (reset do DS18B20 por queda de energia) e -127.00 ' +
          '(sensor desconectado) são leituras de falha e foram descartadas',
      );
    }
  }

  const composteiraId = dados.composteira_id ?? composteiraPadrao;
  if (typeof composteiraId !== 'number' || !Number.isInteger(composteiraId) || composteiraId < 1) {
    erros.push('composteira_id: deve ser um inteiro positivo');
  }

  // Opcional: sem lido_em a leitura vale "agora" (horário de chegada).
  let lidoEm: number | undefined;
  if (dados.lido_em !== undefined && dados.lido_em !== null) {
    const r = validarLidoEm(dados.lido_em, agoraMs);
    if (r.valido) lidoEm = r.epoch;
    else erros.push(r.erro);
  }

  // Opcional e só diagnóstico: valor ausente ou implausível é ignorado, não derruba a leitura.
  const wifiRssi = lerWifiRssi(dados.wifi_rssi);

  if (erros.length > 0) return { valida: false, erros };
  return {
    valida: true,
    leitura: {
      composteira_id: composteiraId as number,
      temperatura_ambiente: dados.temperatura_ambiente as number,
      umidade_ambiente: dados.umidade_ambiente as number,
      temperatura_composteira: dados.temperatura_composteira as number,
      gas_amonia_raw: dados.gas_amonia_raw as number,
      ...(wifiRssi !== undefined ? { wifi_rssi: wifiRssi } : {}),
      ...(lidoEm !== undefined ? { lido_em: lidoEm } : {}),
    },
  };
}

export interface LeituraRejeitada {
  indice: number;
  erros: string[];
}

export type ResultadoLote =
  | { valido: true; leituras: { indice: number; leitura: Leitura }[]; rejeitadas: LeituraRejeitada[] }
  | { valido: false; erro: string };

/**
 * Valida um lote `{ composteira_id?, leituras: [...] }`. Itens inválidos não derrubam o lote:
 * viram `rejeitadas` com o índice original. Só um corpo malformado invalida tudo.
 */
export function validarLote(body: unknown, agoraMs = Date.now()): ResultadoLote {
  const dados = (body ?? {}) as Record<string, unknown>;
  const itens = dados.leituras;
  if (!Array.isArray(itens) || itens.length === 0) {
    return { valido: false, erro: 'leituras deve ser uma lista com ao menos uma leitura' };
  }
  if (itens.length > LOTE_MAX_LEITURAS) {
    return { valido: false, erro: `o lote aceita no máximo ${LOTE_MAX_LEITURAS} leituras por envio` };
  }

  const padrao = dados.composteira_id ?? COMPOSTEIRA_PADRAO_ID;
  if (typeof padrao !== 'number' || !Number.isInteger(padrao) || padrao < 1) {
    return { valido: false, erro: 'composteira_id deve ser um inteiro positivo' };
  }

  const leituras: { indice: number; leitura: Leitura }[] = [];
  const rejeitadas: LeituraRejeitada[] = [];
  itens.forEach((item, indice) => {
    const r = validarLeitura(item, padrao, agoraMs);
    if (r.valida) leituras.push({ indice, leitura: r.leitura });
    else rejeitadas.push({ indice, erros: r.erros });
  });
  return { valido: true, leituras, rejeitadas };
}
