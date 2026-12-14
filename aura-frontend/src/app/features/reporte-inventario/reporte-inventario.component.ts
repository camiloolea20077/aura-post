import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { Observable, lastValueFrom } from 'rxjs';

import { ReporteInventarioLineaModel } from '../../core/models/reporte-inventario.model';
import { ReporteService } from '../../core/services/reporte.service';
import { AlertService } from '../../shared/pipes/alert.service';
import { FechaEsPipe } from '../../shared/pipes/fecha-es.pipe';

type FiltroStock = 'TODOS' | 'CON_STOCK' | 'SIN_STOCK' | 'INACTIVOS';

/**
 * Informe de stock: existencia de cada producto, su costo sin y con IVA, y qué
 * proveedor lo vende más barato y más caro. En pantalla sale lo mismo que bajan
 * el Excel y el PDF.
 */
@Component({
  selector: 'app-reporte-inventario',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DropdownModule,
    InputTextModule,
    TableModule,
    TagModule,
    TooltipModule,
    FechaEsPipe,
  ],
  templateUrl: './reporte-inventario.component.html',
  styleUrls: ['./reporte-inventario.component.scss'],
})
export class ReporteInventarioComponent implements OnInit {
  private readonly reporteService = inject(ReporteService);
  private readonly alertService = inject(AlertService);

  readonly filtros: { label: string; value: FiltroStock }[] = [
    { label: 'Todos los productos', value: 'TODOS' },
    { label: 'Con existencias', value: 'CON_STOCK' },
    { label: 'Sin existencias', value: 'SIN_STOCK' },
    { label: 'Inactivos', value: 'INACTIVOS' },
  ];

  busqueda = '';
  filtro: FiltroStock = 'TODOS';
  loading = true;
  descargando: 'excel' | 'pdf' | null = null;

  lineas: ReporteInventarioLineaModel[] = [];
  visibles: ReporteInventarioLineaModel[] = [];

  ngOnInit(): void {
    this.cargar();
  }

  async cargar(): Promise<void> {
    this.loading = true;
    try {
      const res = await lastValueFrom(this.reporteService.inventario());
      this.lineas = res?.data ?? [];
      this.filtrar();
    } catch {
      this.alertService.showError('Error', 'No se pudo cargar el informe de stock.');
    } finally {
      this.loading = false;
    }
  }

  /** Busca por producto, SKU, categoría o proveedor. */
  filtrar(): void {
    const q = this.busqueda.toLowerCase().trim();
    this.visibles = this.lineas.filter((l) => this.pasaFiltro(l) && (!q || this.contiene(l, q)));
  }

  limpiarBusqueda(): void {
    this.busqueda = '';
    this.filtrar();
  }

  descargarExcel(): Promise<void> {
    return this.descargar('excel', this.reporteService.inventarioExcel(), (b) =>
      this.reporteService.descargar(b, 'informe_stock.xlsx'),
    );
  }

  descargarPdf(): Promise<void> {
    return this.descargar('pdf', this.reporteService.inventarioPdf(), (b) =>
      this.reporteService.visualizarPdf(b),
    );
  }

  estado(l: ReporteInventarioLineaModel): string {
    if (!l.activo) return 'Inactivo';
    return Number(l.stock) === 0 ? 'Sin stock' : 'Activo';
  }

  severidad(l: ReporteInventarioLineaModel): 'success' | 'warn' | 'secondary' {
    if (!l.activo) return 'secondary';
    return Number(l.stock) === 0 ? 'warn' : 'success';
  }

  private pasaFiltro(l: ReporteInventarioLineaModel): boolean {
    switch (this.filtro) {
      case 'CON_STOCK':
        return l.activo && Number(l.stock) > 0;
      case 'SIN_STOCK':
        return l.activo && Number(l.stock) <= 0;
      case 'INACTIVOS':
        return !l.activo;
      default:
        return true;
    }
  }

  private contiene(l: ReporteInventarioLineaModel, q: string): boolean {
    return [
      l.nombre,
      l.sku,
      l.categoria,
      l.proveedores?.baratoProveedorNombre,
      l.proveedores?.caroProveedorNombre,
    ].some((t) => !!t && t.toLowerCase().includes(q));
  }

  private async descargar(
    formato: 'excel' | 'pdf',
    peticion: Observable<Blob>,
    guardar: (b: Blob) => void,
  ): Promise<void> {
    this.descargando = formato;
    try {
      guardar(await lastValueFrom(peticion));
    } catch {
      this.alertService.showError('Error', 'No se pudo generar el archivo.');
    } finally {
      this.descargando = null;
    }
  }
}
