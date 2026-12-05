import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { Observable, Subject, debounceTime } from 'rxjs';

import {
  EstadoTarea,
  FiltroTareas,
  ModoTarea,
  PaginaTareas,
  PrioridadTarea,
  ResumenTareas,
  TareaDetalle,
  TareaFila,
} from '../../../core/models/tarea.model';
import { TareaService } from '../../../core/services/tarea.service';
import { PuedeDirective } from '../../../shared/directives/puede.directive';
import { AlertService } from '../../../shared/pipes/alert.service';
import { ResponseModel } from '../../../shared/utils/responde.models';
import { TareaDetalleDialogComponent } from '../detalle/tarea-detalle-dialog.component';
import { TareaFormDialogComponent } from '../form/tarea-form-dialog.component';
import {
  ESTADOS_TAREA,
  ESTADO_OPTS,
  EtapaTarea,
  PRIORIDADES_TAREA,
  etapasTarea,
  haceCuanto,
  progresoCorto,
  textoVencimiento,
} from '../tareas.util';

/** Progreso ya calculado de una fila (el template no recalcula en cada ciclo). */
interface ProgresoFila {
  /** Un segmento por etapa: hecha, actual o futura (y alerta/cancelada). */
  etapas: EtapaTarea[];
  etiqueta: string;
  /** "hace 2 h": cuánto lleva en la etapa (delata las tareas quietas). */
  hace: string | null;
  tono: string;
}

/** Chip de la cabecera: un conteo que filtra la lista al tocarlo. */
interface Chip {
  clave: 'ABIERTAS' | 'VENCIDAS' | 'DEVUELTA' | 'EN_REVISION';
  label: string;
  valor: number;
  tono: 'info' | 'danger' | 'warn';
}

/**
 * Listado de tareas. La ruta dice el modo:
 * - MIAS: "Mis tareas", las del usuario (cualquier usuario).
 * - GESTION: las que asignó (o todas), con crear, editar y revisar.
 */
@Component({
  selector: 'app-tareas-lista',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DropdownModule,
    InputTextModule,
    TableModule,
    TagModule,
    TooltipModule,
    PuedeDirective,
    TareaDetalleDialogComponent,
    TareaFormDialogComponent,
  ],
  templateUrl: './tareas-lista.component.html',
  styleUrls: ['./tareas-lista.component.scss'],
})
export class TareasListaComponent implements OnInit {
  readonly estadoOpts = ESTADO_OPTS;
  readonly vistaOpts = [
    { label: 'Las que asigné', value: 'ASIGNADAS' },
    { label: 'Todas las de la empresa', value: 'TODAS' },
  ];

  modo: ModoTarea = 'MIAS';
  vista: 'ASIGNADAS' | 'TODAS' = 'ASIGNADAS';
  tareas: TareaFila[] = [];
  /** Progreso por id de tarea, para la columna Progreso de la gestión. */
  progreso: Record<number, ProgresoFila> = {};
  total = 0;
  rows = 15;
  primera = 0;
  loading = false;
  search = '';
  filtro: FiltroTareas = { estado: 'ABIERTAS' };
  chips: Chip[] = [];

  detalleVisible = false;
  detalleId: number | null = null;
  formVisible = false;
  editando: TareaDetalle | null = null;

  private readonly buscar$ = new Subject<void>();
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private readonly tareasSrv: TareaService,
    private readonly alert: AlertService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.modo = (this.route.snapshot.data['modo'] as ModoTarea) ?? 'MIAS';
    this.filtro = { ...this.filtro, estado: this.estadoInicial };
    this.buscar$.pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.recargar());
    this.cargarResumen();
    // Desde la campana: ?tareaId= abre esa tarea (también si ya estaba en la página).
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((q) => {
      const id = Number(q.get('tareaId'));
      if (!id) return;
      this.detalleId = id;
      this.detalleVisible = true;
      this.cdr.markForCheck();
      this.router.navigate([], { queryParams: { tareaId: null }, queryParamsHandling: 'merge', replaceUrl: true });
    });
  }

  get esGestion(): boolean {
    return this.modo === 'GESTION';
  }

  /** Del equipo se ven todas al entrar; las mías, solo las abiertas. */
  get estadoInicial(): 'TODAS' | 'ABIERTAS' {
    return this.esGestion ? 'TODAS' : 'ABIERTAS';
  }

  onLazy(e: TableLazyLoadEvent): void {
    this.primera = e.first ?? 0;
    this.rows = e.rows ?? this.rows;
    this.cargar();
  }

  onBuscar(): void {
    this.buscar$.next();
  }

  recargar(): void {
    this.primera = 0;
    this.cargar();
  }

  /** Tocar un chip filtra; tocarlo otra vez vuelve al filtro inicial. */
  usarChip(c: Chip): void {
    this.filtro = { ...this.filtro, estado: this.filtro.estado === c.clave ? this.estadoInicial : c.clave };
    this.recargar();
  }

  abrir(t: TareaFila): void {
    this.detalleId = t.id;
    this.detalleVisible = true;
  }

  nueva(): void {
    this.editando = null;
    this.formVisible = true;
  }

  onEditar(t: TareaDetalle): void {
    this.editando = t;
    this.formVisible = true;
  }

  /** Algo cambió en una tarea: se recargan lista y conteos. */
  onCambio(): void {
    this.cargar();
    this.cargarResumen();
  }

  estadoDe(e: EstadoTarea) {
    return ESTADOS_TAREA[e];
  }

  prioridadDe(p: PrioridadTarea) {
    return PRIORIDADES_TAREA[p];
  }

  vencimiento(t: TareaFila): string | null {
    return textoVencimiento(t.fechaLimite, t.estado);
  }

  /** Texto del tooltip de una etapa: su nombre y cuándo pasó. */
  tooltipEtapa(e: EtapaTarea): string {
    if (!e.fecha) return e.tono === 'hecha' ? e.label : `${e.label}: todavía no`;
    const f = new Date(e.fecha);
    const dia = f.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const hora = f.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
    return `${e.label}: ${dia} ${hora}`;
  }

  private cargar(): void {
    this.loading = true;
    const pagina = Math.floor(this.primera / this.rows);
    const peticion: Observable<ResponseModel<PaginaTareas>> = this.esGestion
      ? this.tareasSrv.listar(this.vista, pagina, this.rows, this.search, this.filtro)
      : this.tareasSrv.listarMias(pagina, this.rows, this.search, this.filtro);
    peticion.subscribe({
      next: (r) => {
        this.tareas = r.data?.content ?? [];
        this.progreso = Object.fromEntries(
          this.tareas.map((t) => {
            const p = progresoCorto(t);
            return [t.id, { etapas: etapasTarea(t), etiqueta: p.etiqueta, hace: haceCuanto(p.desde), tono: p.tono }];
          }),
        );
        this.total = r.data?.totalElements ?? 0;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.loading = false;
        this.alert.showError('Tareas', err?.error?.message ?? 'No se pudieron cargar las tareas.');
        this.cdr.markForCheck();
      },
    });
  }

  private cargarResumen(): void {
    this.tareasSrv.resumen().subscribe({
      next: (r) => {
        this.chips = this.armarChips(r.data);
        this.cdr.markForCheck();
      },
    });
  }

  private armarChips(r: ResumenTareas): Chip[] {
    if (this.esGestion) {
      return [{ clave: 'EN_REVISION', label: 'Esperan tu revisión', valor: r.porRevisar, tono: 'warn' }];
    }
    return [
      { clave: 'ABIERTAS', label: 'Por hacer', valor: r.abiertas, tono: 'info' },
      { clave: 'VENCIDAS', label: 'Vencidas', valor: r.vencidas, tono: 'danger' },
      { clave: 'DEVUELTA', label: 'Devueltas', valor: r.devueltas, tono: 'warn' },
      { clave: 'EN_REVISION', label: 'En revisión', valor: r.enRevision, tono: 'info' },
    ];
  }
}
