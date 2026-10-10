export type StatusCiclo = 'ENCHIMENTO' | 'ATIVA' | 'MATURACAO';

export interface Ciclo {
  id: number;
  composteira_id: number;
  status: StatusCiclo;
  data_inicio: Date;
  data_fechamento: Date | null;
  dias_estimados_compostagem: number | null;
  ultimo_alerta_temperatura: Date | null;
  ultimo_alerta_amonia: Date | null;
  patogenos_eliminados: boolean;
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
