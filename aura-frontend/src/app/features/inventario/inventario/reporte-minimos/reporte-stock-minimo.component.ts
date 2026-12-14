import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { lastValueFrom } from 'rxjs';

import { ReporteStockMinimoLineaModel } from '../../../../core/models/inventario.model';
import { InventarioService } from '../../../../core/services/inventario.service';
import { ReporteStockMinimoExportService } from '../../../../core/services/reporte-stock-minimo-export.service';
import { AlertService } from '../../../../shared/pipes/alert.service';

type Alcance = 'BAJO' | 'CON_MINIMO' | 'TODOS';

/** Saca en Excel o PDF las existencias de la sede y bodega elegidas con su mínimo. */
@Component({
  selector: 'app-reporte-stock-minimo',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, DialogModule, DropdownModule],
  templateUrl: './reporte-stock-minimo.component.html',
  styleUrls: ['./reporte-stock-minimo.component.scss'],
})
export class ReporteStockMinimoComponent implements OnChanges {
  private readonly inventario = inject(InventarioService);
  private readonly alertService = inject(AlertService);
  readonly exportador = inject(ReporteStockMinimoExportService);

  @Input() visible = false;
  @Input() sedeId: number | null = null;
  @Input() bodegaId: number | null = null;
  /** Nombre de la sede y bodega, para mostrar qué cubre. */
  @Input() lugar = '';
  @Output() visibleChange = new EventEmitter<boolean>();

  readonly alcances: { label: string; value: Alcance }[] = [
    { label: 'En o bajo el mínimo', value: 'BAJO' },
    { label: 'Todos los que tienen mínimo', value: 'CON_MINIMO' },
    { label: 'Todo el inventario', value: 'TODOS' },
  ];

  alcance: Alcance = 'BAJO';
  lineas: ReporteStockMinimoLineaModel[] = [];
  elegidas: ReporteStockMinimoLineaModel[] = [];
  costoReponer = 0;
  hayMinimos = false;
  loading = false;
  error = false;
  exportando: 'excel' | 'pdf' | null = null;

  ngOnChanges(ch: SimpleChanges): void {
    if (ch['visible'] && this.visible) this.cargar();
  }

  async cargar(): Promise<void> {
    this.loading = true;
    this.error = false;
    this.lineas = [];
    try {
      const res = await lastValueFrom(this.inventario.reporteMinimos(this.sedeId, this.bodegaId));
      this.lineas = res?.data ?? [];
    } catch {
      this.error = true;
    } finally {
      this.hayMinimos = this.lineas.some((l) => l.stockMinimo > 0);
      // Sin mínimos configurados, "bajo el mínimo" siempre saldría vacío.
      this.alcance = this.hayMinimos ? 'BAJO' : 'TODOS';
      this.filtrar();
      this.loading = false;
    }
  }

  filtrar(): void {
    this.elegidas = this.lineas.filter((l) => {
      if (this.alcance === 'BAJO') return l.bajoMinimo;
      return this.alcance === 'TODOS' || l.stockMinimo > 0;
    });
    this.costoReponer = this.exportador.reposicion(this.elegidas);
  }

  async exportar(formato: 'excel' | 'pdf'): Promise<void> {
    this.exportando = formato;
    const incluye = `${this.lugar} · ${this.alcances.find((a) => a.value === this.alcance)!.label}`;
    try {
      await this.exportador[formato](this.elegidas, incluye);
    } catch {
      this.alertService.showError('Error', 'No se pudo generar el archivo.');
    } finally {
      this.exportando = null;
    }
  }

  cerrar(): void {
    this.visible = false;
    this.visibleChange.emit(false);
  }
}
