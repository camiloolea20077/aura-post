import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { TimelineModule } from 'primeng/timeline';

import { AccionTarea, ModoTarea, TareaDetalle } from '../../../core/models/tarea.model';
import { TareaService } from '../../../core/services/tarea.service';
import { ResponseModel } from '../../../shared/utils/responde.models';
import { AlertService } from '../../../shared/pipes/alert.service';
import {
  ACCIONES_TAREA,
  AccionInfo,
  ESTADOS_TAREA,
  EtapaTarea,
  PRIORIDADES_TAREA,
  etapasTarea,
  iconoHistorial,
  textoHistorial,
  textoVencimiento,
} from '../tareas.util';

type AccionConNota = Exclude<AccionTarea, 'EDITAR'>;

/**
 * Ficha de una tarea: datos, historial, comentarios y las acciones que el back
 * ofrece a quien la abre (el asignado o quien gestiona).
 */
@Component({
  selector: 'app-tarea-detalle-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ButtonModule, DialogModule, SkeletonModule, TagModule, TextareaModule, TimelineModule],
  templateUrl: './tarea-detalle-dialog.component.html',
  styleUrls: ['./tarea-detalle-dialog.component.scss'],
})
export class TareaDetalleDialogComponent implements OnChanges {
  @Input() visible = false;
  @Input() tareaId: number | null = null;
  @Input() modo: ModoTarea = 'MIAS';
  @Output() visibleChange = new EventEmitter<boolean>();
  /** La tarea cambió (estado o comentario): el listado se recarga. */
  @Output() cambio = new EventEmitter<TareaDetalle>();
  /** Quien gestiona pidió editarla. */
  @Output() editar = new EventEmitter<TareaDetalle>();

  readonly estados = ESTADOS_TAREA;
  readonly prioridades = PRIORIDADES_TAREA;
  readonly textoHistorial = textoHistorial;
  readonly iconoHistorial = iconoHistorial;

  tarea: TareaDetalle | null = null;
  /** Etapas de la tarea (Asignada → Vista → Empezada → …), calculadas al cargarla. */
  etapas: EtapaTarea[] = [];
  cargando = false;
  trabajando = false;
  /** Acción que espera la nota antes de confirmarse. */
  pidiendo: AccionConNota | null = null;
  nota = '';
  comentario = '';

  constructor(
    private readonly tareas: TareaService,
    private readonly alert: AlertService,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  ngOnChanges(c: SimpleChanges): void {
    if ((c['visible'] || c['tareaId']) && this.visible && this.tareaId) this.cargar();
  }

  /** Acciones de estado (sin EDITAR, que es un botón aparte). */
  get accionesEstado(): AccionConNota[] {
    return (this.tarea?.acciones ?? []).filter((a): a is AccionConNota => a !== 'EDITAR');
  }

  get puedeEditar(): boolean {
    return !!this.tarea?.acciones.includes('EDITAR');
  }

  get abierta(): boolean {
    return !!this.tarea && this.tarea.estado !== 'HECHA' && this.tarea.estado !== 'CANCELADA';
  }

  get vencimiento(): string | null {
    return this.tarea ? textoVencimiento(this.tarea.fechaLimite, this.tarea.estado) : null;
  }

  info(a: AccionConNota): AccionInfo {
    return ACCIONES_TAREA[a];
  }

  /** Ejecuta la acción, o primero pide la nota si la acción la usa. */
  accion(a: AccionConNota): void {
    if (this.info(a).nota) {
      this.pidiendo = a;
      this.nota = '';
      return;
    }
    this.ejecutar(a, null);
  }

  confirmar(): void {
    if (!this.pidiendo) return;
    const nota = this.nota.trim() || null;
    if (this.info(this.pidiendo).nota === 'obligatoria' && !nota) return;
    this.ejecutar(this.pidiendo, nota);
  }

  comentar(): void {
    const texto = this.comentario.trim();
    if (!texto || !this.tarea) return;
    this.enviar(this.tareas.comentar(this.tarea.id, texto, this.modo), null, () => (this.comentario = ''));
  }

  cerrar(): void {
    this.pidiendo = null;
    this.visible = false;
    this.visibleChange.emit(false);
  }

  private ejecutar(a: AccionConNota, nota: string | null): void {
    if (!this.tarea) return;
    const id = this.tarea.id;
    const peticiones: Record<AccionConNota, () => Observable<ResponseModel<TareaDetalle>>> = {
      INICIAR: () => this.tareas.iniciar(id),
      TERMINAR: () => this.tareas.terminar(id, nota),
      APROBAR: () => this.tareas.aprobar(id, nota),
      DEVOLVER: () => this.tareas.devolver(id, nota ?? ''),
      CANCELAR: () => this.tareas.cancelar(id, nota ?? ''),
      REABRIR: () => this.tareas.reabrir(id, nota ?? ''),
    };
    this.enviar(peticiones[a](), this.mensaje(a), () => (this.pidiendo = null));
  }

  private mensaje(a: AccionConNota): string {
    if (a === 'TERMINAR') {
      return this.tarea?.requiereRevision ? 'Quedó en revisión de quien la asignó' : 'Tarea terminada';
    }
    return { INICIAR: 'Tarea en proceso', APROBAR: 'Tarea aprobada', DEVOLVER: 'Tarea devuelta', CANCELAR: 'Tarea cancelada',
      REABRIR: 'Tarea reabierta: vuelve a quedar pendiente',
    }[a];
  }

  private enviar(peticion: Observable<ResponseModel<TareaDetalle>>, exito: string | null, alTerminar: () => void): void {
    this.trabajando = true;
    peticion.subscribe({
      next: (r) => {
        this.trabajando = false;
        this.tarea = r.data;
        this.etapas = etapasTarea(r.data);
        alTerminar();
        if (exito) this.alert.showSuccess(exito, r.data.titulo);
        this.cambio.emit(r.data);
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.trabajando = false;
        this.alert.showError('Tarea', err?.error?.message ?? 'No se pudo completar la acción.');
        this.cdr.markForCheck();
      },
    });
  }

  private cargar(): void {
    this.cargando = true;
    this.pidiendo = null;
    this.comentario = '';
    this.tarea = null;
    this.tareas.obtener(this.tareaId!, this.modo).subscribe({
      next: (r) => {
        this.tarea = r.data;
        this.etapas = etapasTarea(r.data);
        this.cargando = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.cargando = false;
        this.alert.showError('Tarea', err?.error?.message ?? 'No se encontró la tarea.');
        this.cerrar();
        this.cdr.markForCheck();
      },
    });
  }
}
