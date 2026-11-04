export type StatusCiclo = 'ENCHIMENTO' | 'ATIVA' | 'MATURACAO' | 'CONCLUIDO';

export interface Ciclo {
  id: number;
  composteira_id: number;
  status: StatusCiclo;
  data_inicio: Date;
  data_fechamento: Date | null;
  /** Compostagem em andamento: dias que a leira já tinha ao fechar no app (informado). null = nova. */
  dias_em_andamento_ao_fechar: number | null;
  data_inicio_maturacao: Date | null;
  data_conclusao: Date | null;
  dias_estimados_compostagem: number | null;
  dias_estimados_maturacao: number;
  ultimo_alerta_temperatura: Date | null;
  ultimo_alerta_amonia: Date | null;
  patogenos_eliminados: boolean;
  /** true = concluído com force antes do prazo; false = no prazo; null = não registrado. */
  encerrado_antes_do_prazo: boolean | null;
}

export interface EventoAnimal {
  id: number;
  ciclo_id: number;
  peso_estimado_kg: number;
  quantidade: number;
  data_adicao: Date;
}

/** Ciclo acrescido do resumo dos animais lançados. */
export interface CicloResumo extends Ciclo {
  total_animais: number;
  peso_total_kg: number;
  maior_peso_kg: number | null;
}
