import { Injectable, inject } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';

import { ReporteStockMinimoLineaModel } from '../models/inventario.model';
import { ExcelReporteService } from '../../shared/services/excel-reporte.service';
import { aFechaLocal } from '../../shared/utils/fecha.util';
import { imagenDataUrl } from '../../shared/utils/imagen-data-url';
import { pdfCajaDocumento, pdfEmpresa, pdfLayoutZebra, pdfTd, pdfTh, PDF_COLOR } from '../../shared/utils/pdf-estilo';
import { EmpresaConfig, EmpresaService } from './empresa.service';

(pdfMake as any).vfs = (pdfFonts as any).pdfMake?.vfs || pdfFonts;

/** Excel y PDF del reporte de existencias y stock mínimo. */
@Injectable({ providedIn: 'root' })
export class ReporteStockMinimoExportService {
  private readonly excelReporte = inject(ExcelReporteService);
  private readonly empresas = inject(EmpresaService);

  /** @param subtitulo qué cubre ("Sede Principal · En o bajo el mínimo") */
  async excel(lineas: ReporteStockMinimoLineaModel[], subtitulo: string): Promise<void> {
    await this.excelReporte.descargar({
      titulo: 'Reporte de stock mínimo',
      subtitulo,
      archivo: this.archivo(),
      hojas: [
        {
          nombre: 'Stock mínimo',
          columnas: [
            { titulo: 'SKU', ancho: 16 },
            { titulo: 'Producto', ancho: 38 },
            { titulo: 'Categoría', ancho: 20 },
            { titulo: 'Sede', ancho: 18 },
            { titulo: 'Bodega', ancho: 18 },
            { titulo: 'Unidad', ancho: 9 },
            { titulo: 'Stock actual', tipo: 'numero' },
            { titulo: 'Stock mínimo', tipo: 'numero' },
            { titulo: 'Falta', tipo: 'numero' },
            { titulo: 'Costo con IVA', tipo: 'pesos' },
            { titulo: 'Costo de reponer con IVA', tipo: 'pesos', ancho: 18 },
            { titulo: 'Proveedor más barato', ancho: 30 },
            { titulo: 'Su precio con IVA', tipo: 'pesos' },
            { titulo: 'Estado', ancho: 16 },
          ],
          filas: [
            ...lineas.map((l) => [
              l.productoSku ?? '', l.productoNombre, l.categoriaNombre ?? '', l.sucursalNombre, l.bodegaNombre ?? '',
              l.unidadAbreviatura ?? '', l.stockActual, l.stockMinimo || null, l.stockMinimo ? l.faltante : null,
              l.costoConIva, l.stockMinimo ? l.costoReposicion : null,
              l.proveedores?.baratoProveedorNombre ?? '', l.proveedores?.baratoPrecioConIva ?? null, this.estado(l),
            ]),
            {
              estilo: 'total' as const,
              valores: ['Total', '', '', '', '', '', null, null, null, null, this.reposicion(lineas), '', null, ''],
            },
          ],
        },
      ],
    });
  }

  async pdf(lineas: ReporteStockMinimoLineaModel[], subtitulo: string): Promise<void> {
    const res = await lastValueFrom(this.empresas.getConfig()).catch(() => null);
    const emp: EmpresaConfig = res?.data ?? {};
    const logo = emp.logoUrl ? await imagenDataUrl(emp.logoUrl) : null;
    const nit = emp.nit ? `NIT ${emp.nit}${emp.dv ? '-' + emp.dv : ''}` : null;

    pdfMake
      .createPdf({
        pageSize: 'LETTER',
        pageOrientation: 'landscape',
        pageMargins: [24, 24, 24, 30],
        content: [
          {
            columns: [
              { width: '*', ...pdfEmpresa(logo, emp.razonSocial || emp.nombreComercial || '', nit, [emp.direccion]) },
              {
                width: 250,
                ...pdfCajaDocumento('REPORTE DE STOCK MÍNIMO', aFechaLocal(new Date()), [['Incluye', subtitulo]]),
              },
            ],
            columnGap: 10,
          },
          {
            margin: [0, 10, 0, 0],
            table: {
              headerRows: 1,
              widths: [56, '*', 84, 42, 42, 42, 58, 62, 110],
              body: [
                [
                  pdfTh('SKU'), pdfTh('Producto'), pdfTh('Sede / bodega'), pdfTh('Stock', 'right'),
                  pdfTh('Mínimo', 'right'), pdfTh('Falta', 'right'), pdfTh('Costo con IVA', 'right'),
                  pdfTh('Reponer', 'right'), pdfTh('Proveedor más barato'),
                ],
                ...lineas.map((l) => [
                  pdfTd(l.productoSku),
                  pdfTd(l.productoNombre),
                  pdfTd([l.sucursalNombre, l.bodegaNombre].filter(Boolean).join(' · ')),
                  pdfTd(this.numero(l.stockActual), 'right', l.bajoMinimo ? { color: PDF_COLOR.rojo, bold: true } : {}),
                  pdfTd(l.stockMinimo ? this.numero(l.stockMinimo) : null, 'right'),
                  pdfTd(l.stockMinimo ? this.numero(l.faltante) : null, 'right', { bold: true }),
                  pdfTd(this.cop(l.costoConIva), 'right'),
                  pdfTd(l.stockMinimo ? this.cop(l.costoReposicion) : null, 'right'),
                  pdfTd(
                    l.proveedores
                      ? `${l.proveedores.baratoProveedorNombre}\n${this.cop(l.proveedores.baratoPrecioConIva)} con IVA`
                      : null,
                  ),
                ]),
              ],
            },
            layout: pdfLayoutZebra(),
          },
          {
            margin: [0, 10, 0, 0],
            alignment: 'right',
            fontSize: 10,
            bold: true,
            color: PDF_COLOR.texto,
            text: `Reponer todo hasta el mínimo: ${this.cop(this.reposicion(lineas))} con IVA`,
          },
        ],
        footer: (pagina: number, total: number) => ({
          text: `Página ${pagina} de ${total}`,
          alignment: 'center',
          fontSize: 7,
          margin: [0, 8, 0, 0],
        }),
      } as any)
      .download(`${this.archivo()}.pdf`);
  }

  /** Lo que costaría, con IVA, llevar todas las líneas a su mínimo. */
  reposicion(lineas: ReporteStockMinimoLineaModel[]): number {
    return lineas.reduce((s, l) => s + Number(l.costoReposicion || 0), 0);
  }

  private estado(l: ReporteStockMinimoLineaModel): string {
    if (!l.stockMinimo) return 'Sin mínimo';
    return l.bajoMinimo ? 'Bajo el mínimo' : 'En orden';
  }

  private archivo(): string {
    return `stock-minimo_${aFechaLocal(new Date())}`;
  }

  private cop(v: number): string {
    return `$ ${this.numero(Math.round(Number(v)))}`;
  }

  private numero(v: number): string {
    return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 4 }).format(Number(v));
  }
}
