// Formato bruto retornado por GET /api/leituras.
// O mysql2 devolve colunas DECIMAL como string, por isso os campos aceitam os dois tipos.
// Sensor null = sem leitura (com problema ou desconectado).
export interface LeituraResponse {
  id: number;
  temperatura_ambiente: string | number | null;
  umidade_ambiente: string | number | null;
  temperatura_composteira: string | number | null;
  gas_amonia_raw: number | null;
  // Nível do gás calculado pela API (faixas em api/src/config/regras.ts); null sem leitura.
  gas_nivel?: NivelGas | null;
  data_hora: string;
  // Sinal Wi-Fi do ESP32; null em leituras antigas ou de firmware que não o envia.
  wifi_rssi?: number | null;
  wifi_qualidade?: QualidadeWifi | null;
  wifi_percentual?: number | null;
}

export type QualidadeWifi = 'EXCELENTE' | 'BOA' | 'REGULAR' | 'FRACA' | 'MUITO_FRACA';

/** DESPREZIVEL = abaixo da menor faixa: sem gás, valor desconsiderado. */
export type NivelGas = 'CRITICO' | 'MEDIO' | 'BAIXO' | 'DESPREZIVEL';

// Formato normalizado usado pela interface.
export interface Leitura {
  id: number;
  /** Sensores: null = sem leitura (sensor com problema ou desconectado). */
  temperaturaAmbiente: number | null;
  umidadeAmbiente: number | null;
  temperaturaComposteira: number | null;
  gasAmoniaRaw: number | null;
  /** Vem pronto da API; null com o sensor sem leitura (ou API antiga, sem o campo). */
  gasNivel: NivelGas | null;
  dataHora: Date;
  /** Sinal Wi-Fi em dBm (mais perto de 0 = melhor); null quando o ESP32 não informou. */
  wifiRssi: number | null;
  wifiQualidade: QualidadeWifi | null;
  /** 0 a 100, para barras de sinal. */
  wifiPercentual: number | null;
}

export interface RegistrarTokenPayload {
  token: string;
}

export type StatusCiclo = 'ENCHIMENTO' | 'ATIVA' | 'MATURACAO' | 'CONCLUIDO';

export interface CicloResponse {
  id: number;
  status: StatusCiclo;
  data_inicio: string;
  data_fechamento: string | null;
  dias_em_andamento_ao_fechar?: number | null;
  data_inicio_maturacao?: string | null;
  data_conclusao?: string | null;
  dias_estimados_maturacao?: number;
  encerrado_antes_do_prazo?: boolean | null;
  dias_estimados_compostagem: number | null;
  // Resumo dos animais; ausente nas respostas de mutação (ex.: POST /ciclos/animais).
  total_animais?: number;
  peso_total_kg?: number;
  maior_peso_kg?: number | null;
  patogenos_eliminados?: boolean;
}

export interface Ciclo {
  id: number;
  status: StatusCiclo;
  dataInicio: Date;
  dataFechamento: Date | null;
  /**
   * Compostagem que já estava em andamento ao fechar a célula: dias informados pelo produtor.
   * Nesse caso dataFechamento foi recuada esses dias. null = compostagem nova.
   */
  diasEmAndamentoAoFechar: number | null;
  dataInicioMaturacao: Date | null;
  dataConclusao: Date | null;
  /** Prazo mínimo da maturação (30 dias por padrão). */
  diasEstimadosMaturacao: number;
  /** Concluído com force antes do prazo (true), no prazo (false) ou sem registro (null). */
  encerradoAntesDoPrazo: boolean | null;
  diasEstimados: number | null;
  totalAnimais: number;
  pesoTotalKg: number;
  maiorPesoKg: number | null;
  /** Selo sanitário: 72 h seguidas acima de 55 °C. */
  patogenosEliminados: boolean;
}

export interface AnimalResponse {
  id: number;
  ciclo_id: number;
  peso_estimado_kg: string | number;
  quantidade: number;
  data_adicao: string;
}

/** Um lançamento: `quantidade` animais de aproximadamente `pesoKg` cada. */
export interface LancamentoAnimal {
  id: number;
  pesoKg: number;
  quantidade: number;
  dataAdicao: Date;
}

export type NivelAlerta = 'NORMAL' | 'BAIXO' | 'MEDIO' | 'CRITICO' | 'SEM_LEITURA';
