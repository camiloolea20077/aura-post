import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { DropdownModule } from 'primeng/dropdown';
import { DatePickerModule } from 'primeng/datepicker';
import { lastValueFrom } from 'rxjs';

import {
  ReporteComprasDocumentoModel,
  ReporteComprasModel,
  tipoDocumentoCompraLabel,
  VistaReporteCompras,
} from '../../../core/models/reporte-compras.model';
import { TerceroTableModel } from '../../../core/models/tercero.model';
import { ReporteComprasService } from '../../../core/services/reporte-compras.service';
import { ReporteComprasExportService } from '../../../core/services/reporte-compras-export.service';
import { SedeActualService } from '../../../core/services/sede-actual.service';
import { TerceroAutocompleteComponent } from '../../../shared/components/tercero-autocomplete/tercero-autocomplete.component';
import { AlertService } from '../../../shared/pipes/alert.service';
import { FechaEsPipe } from '../../../shared/pipes/fecha-es.pipe';
import { aFechaLocal } from '../../../shared/utils/fecha.util';
import { DetalleCompraComponent } from '../detail/detalle-compra.component';

/**
 * Reporte de compras dentro del módulo Compras (no es un submódulo de Reportes:
 * usa el permiso de Compras). Un mismo rango visto por documento, por proveedor
 * o por producto, con quién vende más barato cada producto.
 */
@Component({
  selector: 'app-reporte-compras',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    TagModule,
    TooltipModule,
    DropdownModule,
    DatePickerModule,
    TerceroAutocompleteComponent,
    FechaEsPipe,
    DetalleCompraComponent,
  ],
  templateUrl: './reporte-compras.component.html',
  styleUrls: ['./reporte-compras.component.scss'],
})
export class ReporteComprasComponent implements OnInit {
  private readonly service = inject(ReporteComprasService);
  private readonly exportador = inject(ReporteComprasExportService);
  private readonly sedeActual = inject(SedeActualService);
  private readonly alertService = inject(AlertService);
  private readonly router = inject(Router);

  readonly vistas: { label: string; value: VistaReporteCompras }[] = [
    { label: 'Documento', value: 'DOCUMENTO' },
    { label: 'Proveedor', value: 'PROVEEDOR' },
    { label: 'Producto', value: 'PRODUCTO' },
  ];
  readonly tipoLabel = tipoDocumentoCompraLabel;

  // Filtros
  vista: VistaReporteCompras = 'DOCUMENTO';
  desde: Date | null = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  hasta: Date | null = new Date();
  proveedor: TerceroTableModel | null = null;
  sedeId: number | null = null;
  sedesOpts: { id: number | null; nombre: string }[] = [];

  reporte: ReporteComprasModel | null = null;
  loading = false;
  exportando: 'excel' | 'pdf' | null = null;
  /** Descarta respuestas viejas si se cambian los filtros rápido. */
  private consulta = 0;

  // Detalle de una compra
  showDetalle = false;
  compraId: number | null = null;

  async ngOnInit(): Promise<void> {
    const { sedes, todas } = await this.sedeActual.opciones();
    this.sedesOpts = [
      { id: null, nombre: todas ? 'Todas las sedes' : 'Todas mis sedes' },
      ...sedes.map((s) => ({ id: s.id, nombre: s.nombre })),
    ];
    this.consultar();
  }

  async consultar(): Promise<void> {
    const turno = ++this.consulta;
    this.loading = true;
    try {
      const res = await lastValueFrom(
        this.service.consultar({
          desde: aFechaLocal(this.desde),
          hasta: aFechaLocal(this.hasta),
          proveedorId: this.proveedor?.id ?? null,
          sucursalId: this.sedeId,
        }),
      );
      if (turno === this.consulta) this.reporte = res?.data ?? null;
    } catch (err: any) {
      if (turno !== this.consulta) return;
      this.reporte = null;
      this.alertService.showError('Error', err?.error?.message || 'No se pudo generar el reporte de compras.');
    } finally {
      if (turno === this.consulta) this.loading = false;
    }
  }

  onProveedor(t: TerceroTableModel | null): void {
    this.proveedor = t;
    this.consultar();
  }

  get sinDatos(): boolean {
    return !this.reporte?.documentos.length;
  }

  async exportar(formato: 'excel' | 'pdf'): Promise<void> {
    if (!this.reporte) return;
    this.exportando = formato;
    try {
      if (formato === 'excel') await this.exportador.excel(this.reporte, this.textoFiltros());
      else await this.exportador.pdf(this.reporte, this.vista, this.textoFiltros());
    } catch {
      this.alertService.showError('Error', 'No se pudo generar el archivo.');
    } finally {
      this.exportando = null;
    }
  }

  verCompra(d: ReporteComprasDocumentoModel): void {
    this.compraId = d.id;
    this.showDetalle = true;
  }

  cerrarDetalle(): void {
    this.showDetalle = false;
    this.compraId = null;
  }

  onAnulada(): void {
    this.cerrarDetalle();
    this.consultar();
  }

  volver(): void {
    this.router.navigate(['/compras']);
  }

  private textoFiltros(): string {
    const partes = [`Del ${this.reporte!.desde} al ${this.reporte!.hasta}`];
    if (this.proveedor) partes.push(this.proveedor.nombreCompleto);
    if (this.sedeId) partes.push(this.sedesOpts.find((s) => s.id === this.sedeId)?.nombre ?? '');
    return partes.filter(Boolean).join(' · ');
  }
}
