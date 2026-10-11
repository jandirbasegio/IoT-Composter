// Formato bruto retornado por GET /api/leituras.
// O mysql2 devolve colunas DECIMAL como string, por isso os campos aceitam os dois tipos.
export interface LeituraResponse {
  id: number;
  temperatura_ambiente: string | number;
  umidade_ambiente: string | number;
  temperatura_composteira: string | number;
  gas_amonia_raw: number;
  data_hora: string;
}

// Formato normalizado usado pela interface.
export interface Leitura {
  id: number;
  temperaturaAmbiente: number;
  umidadeAmbiente: number;
  temperaturaComposteira: number;
  gasAmoniaRaw: number;
  dataHora: Date;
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

export type NivelAlerta = 'NORMAL' | 'BAIXO' | 'MEDIO' | 'CRITICO';
