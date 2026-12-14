import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { SkeletonModule } from 'primeng/skeleton';
import { MessageService } from 'primeng/api';
import { lastValueFrom } from 'rxjs';

import {
  CompraModel,
  CompraPageableDto,
  CompraTableModel,
  EstadoCompra,
  TipoDocumentoCompra,
} from '../../../core/models/compra.model';
import { CompraService } from '../../../core/services/compra.service';
import { CompraPdfService } from '../../../core/services/compra-pdf.service';
import { AlertService } from '../../../shared/pipes/alert.service';
import { DetalleCompraComponent } from '../detail/detalle-compra.component';
import { ComprobanteEgresoComponent } from '../comprobante-egreso/comprobante-egreso.component';

type TagSeverity =
  | 'success'
  | 'secondary'
  | 'info'
  | 'warn'
  | 'danger'
  | 'contrast'
  | undefined;
import { DocumentoSoporteDialogComponent } from '../../../shared/components/documento-soporte-dialog/documento-soporte-dialog.component';

import { PuedeDirective } from '../../../shared/directives/puede.directive';
@Component({
  selector: 'app-index-compras',
  standalone: true,
  imports: [
    PuedeDirective,
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    TagModule,
    ToastModule,
    TooltipModule,
    SkeletonModule,
    DetalleCompraComponent,
    ComprobanteEgresoComponent,
    DocumentoSoporteDialogComponent,
  ],
  providers: [MessageService],
  templateUrl: './index-compras.component.html',
  styleUrls: ['./index-compras.component.scss'],
})
export class IndexComprasComponent implements OnInit {
  // Documento soporte electrónico
  public showDocSoporte = false;
  public compraDocSoporteId: number | null = null;

  abrirDocumentoSoporte(item: CompraTableModel): void {
    this.compraDocSoporteId = item.id;
    this.showDocSoporte = true;
  }

  // Comprobante de egreso
  public showComprobante = false;
  public compraComprobante: CompraModel | null = null;

  // Sidebar detalle
  public showDetalle = false;
  public selectedCompraId: number | null = null;

  // Tabla
  public items: CompraTableModel[] = [];
  public loadingTable = true;
  public totalRecords = 0;
  public rowSize = 15;
  public searchQuery = '';
  public lastLazyEvent!: TableLazyLoadEvent;

  constructor(
    private readonly compraService: CompraService,
    private readonly compraPdf: CompraPdfService,
    private readonly alertService: AlertService,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    // Tras guardar en el formulario plano, si fue de contado se abre el comprobante
    const state = history.state;
    if (state?.['savedCompra']) {
      const compra = state['savedCompra'] as CompraModel;
      if (compra?.formaPago === 'CONTADO') {
        this.compraComprobante = compra;
        this.showComprobante = true;
      }
    }
  }

  async loadTable(event: TableLazyLoadEvent): Promise<void> {
    this.lastLazyEvent = event;
    this.loadingTable = true;
    const page =
      event.first != null && event.rows
        ? Math.floor(event.first / event.rows)
        : 0;
    const sortField = Array.isArray(event.sortField)
      ? event.sortField[0]
      : event.sortField;

    const dto: CompraPageableDto = {
      page,
      rows: event.rows ?? this.rowSize,
      search: this.searchQuery || null,
      order_by: sortField ?? 'c.id',
      order: event.sortOrder === 1 ? 'ASC' : 'DESC',
    };

    try {
      const res = await lastValueFrom(this.compraService.page(dto));
      this.items = res?.data?.content ?? [];
      this.totalRecords = res?.data?.totalElements ?? 0;
    } catch (err: any) {
      if (err?.status !== 206)
        this.alertService.showError(
          'Error',
          'No se pudieron cargar las compras.',
        );
      this.items = [];
      this.totalRecords = 0;
    } finally {
      this.loadingTable = false;
    }
  }

  onSearch(): void {
    if (this.lastLazyEvent) this.loadTable({ ...this.lastLazyEvent, first: 0 });
  }
  clearSearch(): void {
    this.searchQuery = '';
    this.onSearch();
  }
  private reloadTable(): void {
    if (this.lastLazyEvent) this.loadTable(this.lastLazyEvent);
  }

  // ─── Nueva / editar compra (formulario plano ruteado) ─────
  openForm(): void {
    this.router.navigate(['/compras/nueva']);
  }

  /** Reporte por documento, proveedor y producto, con Excel y PDF. */
  verReporte(): void {
    this.router.navigate(['/compras/reporte']);
  }

  editarCompra(item: CompraTableModel): void {
    this.router.navigate(['/compras', item.id, 'editar']);
  }

  verComprobante(item: CompraTableModel): void {
    this.compraService.getById(item.id).subscribe({
      next: (res) => {
        this.compraComprobante = res?.data ?? null;
        this.showComprobante = true;
      },
      error: () =>
        this.alertService.showError(
          'Error',
          'No se pudo cargar el comprobante.',
        ),
    });
  }

  // ─── PDF ──────────────────────────────────────────────────
  public descargandoPdfId: number | null = null;

  async descargarPdf(item: CompraTableModel): Promise<void> {
    this.descargandoPdfId = item.id;
    try {
      await this.compraPdf.descargar(item.id);
    } catch {
      this.alertService.showError('Error', 'No se pudo generar el PDF de la compra.');
    } finally {
      this.descargandoPdfId = null;
    }
  }

  // ─── Detalle ──────────────────────────────────────────────
  verDetalle(item: CompraTableModel): void {
    this.selectedCompraId = item.id;
    this.showDetalle = true;
  }
  onDetalleClosed(): void {
    this.showDetalle = false;
    this.selectedCompraId = null;
  }
  onCompraAnulada(): void {
    this.showDetalle = false;
    this.selectedCompraId = null;
    this.reloadTable();
  }

  // ─── UI helpers ───────────────────────────────────────────
  formatFecha(f: string): string {
    return new Date(f).toLocaleDateString('es-CO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }

  getEstadoSeverity(e: EstadoCompra): TagSeverity {
    return e === 'RECIBIDA' ? 'success' : 'danger';
  }

  getEstadoLabel(e: EstadoCompra): string {
    return e === 'RECIBIDA' ? 'Recibida' : 'Anulada';
  }

  /**
   * Qué documento es cada fila. Se muestra siempre, no solo en las notas
   * crédito: una lista donde solo algunas filas están etiquetadas obliga a
   * deducir que las demás son facturas.
   */
  getTipoDocLabel(t: TipoDocumentoCompra | null): string {
    switch (t) {
      case 'NOTA_CREDITO':
        return 'Nota crédito';
      case 'NOTA_DEBITO':
        return 'Nota débito';
      case 'RECIBO':
        return 'Recibo';
      default:
        return 'Factura';
    }
  }

  /** Sufijo de la clase CSS del chip; mismo criterio de color que el estado de cuenta. */
  getTipoDocClase(t: TipoDocumentoCompra | null): string {
    switch (t) {
      case 'NOTA_CREDITO':
        return 'nc';
      case 'NOTA_DEBITO':
        return 'nd';
      case 'RECIBO':
        return 'recibo';
      default:
        return 'factura';
    }
  }

  esNotaCredito(item: CompraTableModel): boolean {
    return item.tipoDocumento === 'NOTA_CREDITO';
  }
}

