import { AccionTarea, EstadoTarea, HistorialTarea, PrioridadTarea, TareaFila } from '../../core/models/tarea.model';

/** Severidad de p-tag. */
export type Severidad = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

export const ESTADOS_TAREA: Record<EstadoTarea, { label: string; severidad: Severidad }> = {
  PENDIENTE: { label: 'Pendiente', severidad: 'secondary' },
  EN_PROCESO: { label: 'En proceso', severidad: 'info' },
  EN_REVISION: { label: 'En revisión', severidad: 'warn' },
  DEVUELTA: { label: 'Devuelta', severidad: 'danger' },
  HECHA: { label: 'Hecha', severidad: 'success' },
  CANCELADA: { label: 'Cancelada', severidad: 'contrast' },
};

export const PRIORIDADES_TAREA: Record<PrioridadTarea, { label: string; severidad: Severidad }> = {
  ALTA: { label: 'Alta', severidad: 'danger' },
  NORMAL: { label: 'Normal', severidad: 'info' },
  BAJA: { label: 'Baja', severidad: 'secondary' },
};

export const PRIORIDAD_OPTS = (['ALTA', 'NORMAL', 'BAJA'] as PrioridadTarea[]).map((p) => ({
  label: PRIORIDADES_TAREA[p].label,
  value: p,
}));

/** Opciones del filtro de estado: grupos primero y luego cada estado. */
export const ESTADO_OPTS = [
  { label: 'Abiertas', value: 'ABIERTAS' },
  { label: 'Vencidas', value: 'VENCIDAS' },
  { label: 'Todas', value: 'TODAS' },
  ...(Object.keys(ESTADOS_TAREA) as EstadoTarea[]).map((e) => ({ label: ESTADOS_TAREA[e].label, value: e })),
];

/** Cómo se presenta cada acción y si pide nota. */
export interface AccionInfo {
  label: string;
  icon: string;
  clase: string;
  /** null = no pide nota; 'opcional' u 'obligatoria'. */
  nota: null | 'opcional' | 'obligatoria';
  placeholder?: string;
}

export const ACCIONES_TAREA: Record<Exclude<AccionTarea, 'EDITAR'>, AccionInfo> = {
  INICIAR: { label: 'Empezar', icon: 'pi pi-play', clase: 'btn-aura', nota: null },
  TERMINAR: {
    label: 'Marcar como terminada',
    icon: 'pi pi-check',
    clase: 'btn-aura',
    nota: 'opcional',
    placeholder: 'Qué hiciste (opcional): número de la compra, observaciones…',
  },
  APROBAR: {
    label: 'Aprobar',
    icon: 'pi pi-check-circle',
    clase: 'btn-aura',
    nota: 'opcional',
    placeholder: 'Comentario (opcional)',
  },
  DEVOLVER: {
    label: 'Devolver',
    icon: 'pi pi-replay',
    clase: 'p-button-outlined p-button-warning',
    nota: 'obligatoria',
    placeholder: 'Qué falta o qué hay que corregir',
  },
  CANCELAR: {
    label: 'Cancelar tarea',
    icon: 'pi pi-ban',
    clase: 'p-button-outlined p-button-danger',
    nota: 'obligatoria',
    placeholder: 'Motivo de la cancelación',
  },
  REABRIR: {
    label: 'Reabrir tarea',
    icon: 'pi pi-refresh',
    clase: 'btn-aura',
    nota: 'obligatoria',
    placeholder: 'Por qué la reabres: qué falta o qué hay que volver a hacer',
  },
};

/** Texto de una línea del historial. */
export function textoHistorial(h: HistorialTarea): string {
  switch (h.tipo) {
    case 'CREADA':
      return 'Asignó la tarea';
    case 'REASIGNADA':
      return 'La reasignó';
    case 'EDITADA':
      return 'Editó la tarea';
    case 'NOTA':
      return 'Comentó';
    case 'ESTADO':
      // De cerrada a pendiente solo pasa al reabrirla.
      if (h.estadoNuevo === 'PENDIENTE' && (h.estadoAnterior === 'HECHA' || h.estadoAnterior === 'CANCELADA')) {
        return 'Reabrió la tarea';
      }
      return verboEstado(h.estadoNuevo);
  }
}

function verboEstado(e: EstadoTarea | null): string {
  switch (e) {
    case 'EN_PROCESO':
      return 'Empezó la tarea';
    case 'EN_REVISION':
      return 'La entregó para revisión';
    case 'DEVUELTA':
      return 'La devolvió';
    case 'HECHA':
      return 'La dio por hecha';
    case 'CANCELADA':
      return 'La canceló';
    case 'PENDIENTE':
      return 'La dejó pendiente';
    default:
      return 'Cambió el estado';
  }
}

/** Icono del historial según el tipo. */
export function iconoHistorial(h: HistorialTarea): string {
  if (h.tipo === 'NOTA') return 'pi pi-comment';
  if (h.tipo === 'CREADA') return 'pi pi-send';
  if (h.tipo === 'REASIGNADA') return 'pi pi-user-edit';
  if (h.tipo === 'EDITADA') return 'pi pi-pencil';
  if (h.estadoNuevo === 'PENDIENTE' && (h.estadoAnterior === 'HECHA' || h.estadoAnterior === 'CANCELADA')) {
    return 'pi pi-refresh';
  }
  if (h.estadoNuevo === 'HECHA') return 'pi pi-check-circle';
  if (h.estadoNuevo === 'DEVUELTA') return 'pi pi-replay';
  if (h.estadoNuevo === 'CANCELADA') return 'pi pi-ban';
  return 'pi pi-arrow-right';
}

/** "Vence hoy", "Venció hace 3 días", "Vence en 2 días"; null sin fecha. */
export function textoVencimiento(fechaLimite: string | null, estado: EstadoTarea): string | null {
  if (!fechaLimite || estado === 'HECHA' || estado === 'CANCELADA') return null;
  const [y, m, d] = fechaLimite.substring(0, 10).split('-').map(Number);
  const limite = new Date(y, m - 1, d);
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const dias = Math.round((limite.getTime() - hoy.getTime()) / 86_400_000);
  if (dias === 0) return 'Vence hoy';
  if (dias === 1) return 'Vence mañana';
  if (dias > 1) return `Vence en ${dias} días`;
  return dias === -1 ? 'Venció ayer' : `Venció hace ${-dias} días`;
}

// ── Progreso (trazabilidad para quien asignó) ───────────────────────────

/** Cómo se pinta una etapa: hecha, en la que va, con problema o aún no. */
export type TonoEtapa = 'hecha' | 'actual' | 'alerta' | 'cancelada' | 'futura';

export interface EtapaTarea {
  label: string;
  icon: string;
  /** Cuándo pasó; null si no ha pasado (o pasó sin quedar fecha). */
  fecha: string | null;
  tono: TonoEtapa;
}

/**
 * Etapas de la tarea, de la asignación al cierre: Asignada → Vista → Empezada →
 * Terminada (o Entregada → Aprobada si pide revisión). Una etapa cuenta como
 * hecha si tiene fecha o si ya pasó una posterior (empezarla implica haberla visto).
 */
export function etapasTarea(t: TareaFila): EtapaTarea[] {
  const hecha = t.estado === 'HECHA';
  const pasos: { label: string; icon: string; fecha: string | null; ok: boolean }[] = [
    { label: 'Asignada', icon: 'pi pi-send', fecha: t.createdAt, ok: true },
    { label: 'Vista', icon: 'pi pi-eye', fecha: t.vistaAt, ok: !!t.vistaAt },
    { label: 'Empezada', icon: 'pi pi-play', fecha: t.iniciadaAt, ok: !!t.iniciadaAt },
  ];
  if (t.requiereRevision) {
    pasos.push({ label: 'Entregada', icon: 'pi pi-inbox', fecha: t.entregadaAt, ok: !!t.entregadaAt || hecha });
    pasos.push({ label: 'Aprobada', icon: 'pi pi-verified', fecha: hecha ? t.cerradaAt : null, ok: hecha });
  } else {
    pasos.push({ label: 'Terminada', icon: 'pi pi-check', fecha: hecha ? t.cerradaAt : null, ok: hecha });
  }
  // Si pasó una etapa posterior, las anteriores también (aunque no tengan fecha).
  for (let i = pasos.length - 2; i >= 0; i--) pasos[i].ok = pasos[i].ok || pasos[i + 1].ok;

  const actual = pasos.findIndex((p) => !p.ok);
  const etapas: EtapaTarea[] = pasos.map((p, i) => ({
    label: p.label,
    icon: p.icon,
    fecha: p.fecha,
    tono: p.ok ? 'hecha' : i === actual && t.estado !== 'CANCELADA' ? 'actual' : 'futura',
  }));

  if (t.estado === 'DEVUELTA' && actual >= 0) {
    // Se la devolvieron: está otra vez en sus manos para corregir.
    etapas[actual] = { ...etapas[actual], label: 'Devuelta', icon: 'pi pi-replay', tono: 'alerta' };
  }
  if (t.estado === 'CANCELADA') {
    const hasta = actual < 0 ? etapas.length : actual;
    return [
      ...etapas.slice(0, hasta),
      { label: 'Cancelada', icon: 'pi pi-ban', fecha: t.cerradaAt, tono: 'cancelada' },
    ];
  }
  return etapas;
}

/** Lectura corta del progreso para la tabla: la etapa en que va y desde cuándo. */
export interface ProgresoCorto {
  /** Etapa alcanzada: "Sin ver", "Vista", "Empezada", "Por revisar", "Devuelta", "Aprobada"… */
  etiqueta: string;
  /** Desde cuándo está en esa etapa (para "hace 2 h"); null si no se sabe. */
  desde: string | null;
  /** normal: avanza · revisar: espera a quien asignó · alerta: devuelta · cerrada: hecha · cancelada. */
  tono: 'normal' | 'revisar' | 'alerta' | 'cerrada' | 'cancelada';
}

export function progresoCorto(t: TareaFila): ProgresoCorto {
  switch (t.estado) {
    case 'CANCELADA':
      return { etiqueta: 'Cancelada', desde: t.cerradaAt, tono: 'cancelada' };
    case 'HECHA':
      return { etiqueta: t.requiereRevision ? 'Aprobada' : 'Terminada', desde: t.cerradaAt, tono: 'cerrada' };
    case 'EN_REVISION':
      return { etiqueta: 'Por revisar', desde: t.entregadaAt, tono: 'revisar' };
    case 'DEVUELTA':
      return { etiqueta: 'Devuelta', desde: null, tono: 'alerta' };
    case 'EN_PROCESO':
      return { etiqueta: 'Empezada', desde: t.iniciadaAt, tono: 'normal' };
    default:
      return t.vistaAt
        ? { etiqueta: 'Vista', desde: t.vistaAt, tono: 'normal' }
        : { etiqueta: 'Sin ver', desde: t.createdAt, tono: 'normal' };
  }
}

/** "ahora", "hace 5 min", "hace 3 h", "hace 2 d"; null sin fecha. */
export function haceCuanto(fecha: string | null): string | null {
  if (!fecha) return null;
  const min = Math.max(0, Math.floor((Date.now() - new Date(fecha).getTime()) / 60_000));
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.floor(h / 24)} d`;
}
