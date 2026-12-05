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
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';

import { GuardarTarea, TareaDetalle, UsuarioAsignable } from '../../../core/models/tarea.model';
import { TareaService } from '../../../core/services/tarea.service';
import { AlertService } from '../../../shared/pipes/alert.service';
import { aDate, aFechaLocal } from '../../../shared/utils/fecha.util';
import { PRIORIDAD_OPTS } from '../tareas.util';

/** Crear o editar una tarea (quien asigna). */
@Component({
  selector: 'app-tarea-form-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ButtonModule, DatePickerModule, DialogModule, DropdownModule, InputTextModule, TextareaModule],
  templateUrl: './tarea-form-dialog.component.html',
  styles: [
    `
      .tf-usuario {
        display: flex;
        flex-direction: column;
        line-height: 1.2;
      }
      .tf-usuario small {
        color: var(--aura-text-muted);
        font-size: 0.75rem;
      }
    `,
  ],
})
export class TareaFormDialogComponent implements OnChanges {
  @Input() visible = false;
  /** Tarea a editar; null = nueva. */
  @Input() tarea: TareaDetalle | null = null;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() guardada = new EventEmitter<TareaDetalle>();

  readonly prioridadOpts = PRIORIDAD_OPTS;
  readonly revisionOpts = [
    { label: 'No: queda hecha cuando la terminen', value: false },
    { label: 'Sí: yo la apruebo o la devuelvo', value: true },
  ];
  /** Campo (no getter): un Date nuevo en cada ciclo congela el datepicker. */
  readonly hoy = new Date(new Date().setHours(0, 0, 0, 0));

  form: GuardarTarea = this.vacio();
  fechaLimite: Date | null = null;
  usuarios: UsuarioAsignable[] = [];
  guardando = false;
  intentado = false;

  constructor(
    private readonly tareas: TareaService,
    private readonly alert: AlertService,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  ngOnChanges(c: SimpleChanges): void {
    if (c['visible'] && this.visible) this.abrir();
  }

  get titulo(): string {
    return this.tarea ? 'Editar tarea' : 'Nueva tarea';
  }

  /** Muestra nombre y perfil en el selector de usuario. */
  etiquetaUsuario(u: UsuarioAsignable): string {
    return u.cargo ? `${u.nombre} · ${u.cargo}` : u.nombre;
  }

  guardar(): void {
    this.intentado = true;
    if (!this.form.titulo?.trim() || !this.form.asignadoA) return;
    this.guardando = true;
    const dto: GuardarTarea = { ...this.form, fechaLimite: aFechaLocal(this.fechaLimite) };
    const peticion = this.tarea ? this.tareas.actualizar(this.tarea.id, dto) : this.tareas.crear(dto);
    peticion.subscribe({
      next: (r) => {
        this.guardando = false;
        this.alert.showSuccess(this.tarea ? 'Tarea actualizada' : 'Tarea asignada', r.data.titulo);
        this.guardada.emit(r.data);
        this.cerrar();
      },
      error: (err) => {
        this.guardando = false;
        this.alert.showError('No se pudo guardar', err?.error?.message ?? 'Revise los datos e intente de nuevo.');
        this.cdr.markForCheck();
      },
    });
  }

  cerrar(): void {
    this.visible = false;
    this.visibleChange.emit(false);
  }

  private abrir(): void {
    this.intentado = false;
    const t = this.tarea;
    this.form = t
      ? {
          titulo: t.titulo,
          descripcion: t.descripcion,
          prioridad: t.prioridad,
          asignadoA: t.asignadoA,
          fechaLimite: t.fechaLimite,
          requiereRevision: t.requiereRevision,
        }
      : this.vacio();
    this.fechaLimite = aDate(t?.fechaLimite);
    if (!this.usuarios.length) {
      this.tareas.usuarios().subscribe({
        next: (r) => {
          this.usuarios = r.data ?? [];
          this.cdr.markForCheck();
        },
      });
    }
  }

  private vacio(): GuardarTarea {
    return {
      titulo: '',
      descripcion: null,
      prioridad: 'NORMAL',
      asignadoA: null,
      fechaLimite: null,
      requiereRevision: false,
    };
  }
}
