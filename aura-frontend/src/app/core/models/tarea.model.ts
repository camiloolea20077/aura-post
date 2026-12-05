/** Tareas asignadas a usuarios (backend: docs/PLAN_TAREAS.md). */

export type EstadoTarea = 'PENDIENTE' | 'EN_PROCESO' | 'EN_REVISION' | 'DEVUELTA' | 'HECHA' | 'CANCELADA';

export type PrioridadTarea = 'BAJA' | 'NORMAL' | 'ALTA';

/** Acciones que el back le ofrece a quien consulta la tarea. */
export type AccionTarea = 'INICIAR' | 'TERMINAR' | 'APROBAR' | 'DEVOLVER' | 'EDITAR' | 'CANCELAR' | 'REABRIR';

/** Filtro de los listados: un estado o un grupo (ABIERTAS, VENCIDAS, TODAS = sin filtro). */
export interface FiltroTareas {
  estado: EstadoTarea | 'ABIERTAS' | 'VENCIDAS' | 'TODAS' | null;
  asignadoA?: number | null;
  prioridad?: PrioridadTarea | null;
}

export interface TareaFila {
  id: number;
  titulo: string;
  prioridad: PrioridadTarea;
  estado: EstadoTarea;
  requiereRevision: boolean;
  asignadoA: number;
  asignadoNombre: string;
  asignadoPor: number;
  asignadoPorNombre: string;
  fechaLimite: string | null;
  vencida: boolean;
  createdAt: string;
  /** Cuándo la abrió el asignado por primera vez (null = no la ha visto). */
  vistaAt: string | null;
  iniciadaAt: string | null;
  entregadaAt: string | null;
  cerradaAt: string | null;
}

export interface HistorialTarea {
  id: number;
  tipo: 'CREADA' | 'ESTADO' | 'NOTA' | 'REASIGNADA' | 'EDITADA';
  estadoAnterior: EstadoTarea | null;
  estadoNuevo: EstadoTarea | null;
  nota: string | null;
  usuarioId: number | null;
  usuarioNombre: string | null;
  createdAt: string;
}

export interface TareaDetalle extends TareaFila {
  descripcion: string | null;
  acciones: AccionTarea[];
  historial: HistorialTarea[];
}

export interface GuardarTarea {
  titulo: string;
  descripcion: string | null;
  prioridad: PrioridadTarea;
  asignadoA: number | null;
  fechaLimite: string | null;
  requiereRevision: boolean;
}

export interface UsuarioAsignable {
  id: number;
  nombre: string;
  username: string;
  cargo: string | null;
}

export interface ResumenTareas {
  abiertas: number;
  vencidas: number;
  devueltas: number;
  enRevision: number;
  porRevisar: number;
}

export interface PaginaTareas {
  content: TareaFila[];
  totalElements: number;
}

/** Desde dónde se abre una tarea: el asignado (Mis tareas) o quien gestiona. */
export type ModoTarea = 'MIAS' | 'GESTION';
