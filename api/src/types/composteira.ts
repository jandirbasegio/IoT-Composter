export type StatusComposteira = 'ATIVA' | 'INATIVA';

export interface Composteira {
  id: number;
  nome: string;
  status: StatusComposteira;
}
