export type StatusComposteira = 'ATIVA' | 'INATIVA';

export interface Composteira {
  id: number;
  nome: string;
  status: StatusComposteira;
  /** Derivado do ciclo em aberto (ENCHIMENTO, ATIVA ou MATURACAO); livre após o esvaziamento. */
  ocupada: boolean;
  ciclo_aberto_id: number | null;
  ciclo_aberto_status: 'ENCHIMENTO' | 'ATIVA' | 'MATURACAO' | null;
}
