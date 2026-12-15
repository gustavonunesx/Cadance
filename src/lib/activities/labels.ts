import type { Priority } from '@/lib/scheduler';
import type { ActivityStatus, Category, Confidence, StepStatus } from './types';

// COPY PROVISÓRIA — confirmar com o dono (P16).
export const CATEGORY_LABELS: Record<Category, string> = {
  estudo: 'Estudo',
  academico: 'Acadêmico',
  cliente: 'Cliente',
  pessoal: 'Pessoal',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
};

export const ACTIVITY_STATUS_LABELS: Record<ActivityStatus, string> = {
  ativo: 'Ativa',
  pausado: 'Pausada',
  concluido: 'Concluída',
};

export const STEP_STATUS_LABELS: Record<StepStatus, string> = {
  pendente: 'Pendente',
  em_andamento: 'Em andamento',
  concluida: 'Concluída',
};

export const CONFIDENCE_LABELS: Record<Confidence, string> = {
  alta: 'confiança alta',
  media: 'confiança média',
  baixa: 'confiança baixa',
};
