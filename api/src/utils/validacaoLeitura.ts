import type { Leitura } from '../services/leituraService.js';
import { COMPOSTEIRA_PADRAO_ID } from '../config/regras.js';

interface Faixa {
  min: number;
  max: number;
  inteiro?: boolean;
}

// Limites físicos dos sensores (descartam, por exemplo, o -127 do DS18B20 desconectado).
const FAIXAS: Record<Exclude<keyof Leitura, 'composteira_id'>, Faixa> = {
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

export type ResultadoValidacao =
  | { valida: true; leitura: Leitura }
  | { valida: false; erros: string[] };

export function validarLeitura(body: unknown): ResultadoValidacao {
  const dados = (body ?? {}) as Record<string, unknown>;
  const erros: string[] = [];

  for (const [campo, faixa] of Object.entries(FAIXAS) as [keyof typeof FAIXAS, Faixa][]) {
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

  // Firmwares antigos do ESP32 não enviam composteira_id: assumem a composteira padrão.
  const composteiraId = dados.composteira_id ?? COMPOSTEIRA_PADRAO_ID;
  if (typeof composteiraId !== 'number' || !Number.isInteger(composteiraId) || composteiraId < 1) {
    erros.push('composteira_id: deve ser um inteiro positivo');
  }

  if (erros.length > 0) return { valida: false, erros };
  return {
    valida: true,
    leitura: {
      composteira_id: composteiraId as number,
      temperatura_ambiente: dados.temperatura_ambiente as number,
      umidade_ambiente: dados.umidade_ambiente as number,
      temperatura_composteira: dados.temperatura_composteira as number,
      gas_amonia_raw: dados.gas_amonia_raw as number,
    },
  };
}
