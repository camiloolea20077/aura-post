import { Injectable, inject } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';

import {
  ReporteComprasModel,
  tipoDocumentoCompraLabel,
  VistaReporteCompras,
} from '../models/reporte-compras.model';
import { ExcelReporteService, HojaExcel } from '../../shared/services/excel-reporte.service';
import { aDate } from '../../shared/utils/fecha.util';
import { imagenDataUrl } from '../../shared/utils/imagen-data-url';
import {
  pdfCajaDocumento,
  pdfEmpresa,
  pdfLayoutZebra,
  pdfTablaTotales,
  pdfTd,
  pdfTh,
} from '../../shared/utils/pdf-estilo';
import { EmpresaConfig, EmpresaService } from './empresa.service';

(pdfMake as any).vfs = (pdfFonts as any).pdfMake?.vfs || pdfFonts;

type Alineacion = 'left' | 'right' | 'center';

/** Tabla de una vista en el PDF. */
interface TablaPdf {
  titulo: string;
  anchos: (string | number)[];
  columnas: [string, Alineacion][];
  filas: string[][];
}

/** Excel y PDF del reporte de compras. */
@Injectable({ providedIn: 'root' })
export class ReporteComprasExportService {
  private readonly excelReporte = inject(ExcelReporteService);
  private readonly empresas = inject(EmpresaService);

  /** Un libro con las tres vistas: documentos, proveedores y productos. */
  async excel(r: ReporteComprasModel, filtros: string): Promise<void> {
    await this.excelReporte.descargar({
      titulo: 'Reporte de compras',
      subtitulo: filtros,
      archivo: this.archivo(r),
      hojas: [this.hojaDocumentos(r), this.hojaProveedores(r), this.hojaProductos(r)],
    });
  }

  /** Totales y la tabla de la vista que se está mirando. */
  async pdf(r: ReporteComprasModel, vista: VistaReporteCompras, filtros: string): Promise<void> {
    const res = await lastValueFrom(this.empresas.getConfig()).catch(() => null);
    const emp: EmpresaConfig = res?.data ?? {};
    const logo = emp.logoUrl ? await imagenDataUrl(emp.logoUrl) : null;
    pdfMake.createPdf(this.documento(r, vista, filtros, emp, logo)).download(`${this.archivo(r)}.pdf`);
  }

  // ─── Excel ───────────────────────────────────────────────────────────
  private hojaDocumentos(r: ReporteComprasModel): HojaExcel {
    const t = r.totales;
    return {
      nombre: 'Documentos',
      columnas: [
        { titulo: 'Fecha', tipo: 'fecha' },
        { titulo: 'Tipo', ancho: 14 },
        { titulo: 'Número', ancho: 16 },
        { titulo: 'Proveedor', ancho: 34 },
        { titulo: 'NIT / CC', ancho: 16 },
        { titulo: 'Sede', ancho: 18 },
        { titulo: 'Forma de pago', ancho: 14 },
        { titulo: 'Descuento', tipo: 'pesos' },
        { titulo: 'Base', tipo: 'pesos' },
        { titulo: 'IVA', tipo: 'pesos' },
        { titulo: 'Fletes', tipo: 'pesos' },
        { titulo: 'Total', tipo: 'pesos' },
        { titulo: 'Retenciones', tipo: 'pesos' },
        { titulo: 'Neto a pagar', tipo: 'pesos' },
      ],
      filas: [
        ...r.documentos.map((d) => [
          aDate(d.fecha), tipoDocumentoCompraLabel(d.tipoDocumento), d.numeroCompra ?? `#${d.id}`,
          d.proveedorNombre, d.proveedorDocumento ?? '', d.sucursalNombre, d.formaPago ?? '',
          d.descuento, d.base, d.iva, d.fletes, d.total, d.retenciones, d.neto,
        ]),
        {
          estilo: 'total' as const,
          valores: ['Total', '', '', '', '', '', '',
            t.descuento, t.base, t.iva, t.fletes, t.total, t.retenciones, t.neto],
        },
      ],
    };
  }

  private hojaProveedores(r: ReporteComprasModel): HojaExcel {
    const t = r.totales;
    return {
      nombre: 'Proveedores',
      columnas: [
        { titulo: 'Proveedor', ancho: 36 },
        { titulo: 'NIT / CC', ancho: 16 },
        { titulo: 'Compras', tipo: 'numero' },
        { titulo: 'Notas crédito', tipo: 'numero' },
        { titulo: 'Base', tipo: 'pesos' },
        { titulo: 'IVA', tipo: 'pesos' },
        { titulo: 'Total', tipo: 'pesos' },
        { titulo: 'Retenciones', tipo: 'pesos' },
        { titulo: 'Neto a pagar', tipo: 'pesos' },
        { titulo: '% del total', tipo: 'porcentaje' },
        { titulo: 'Última compra', tipo: 'fecha', ancho: 14 },
      ],
      filas: [
        ...r.proveedores.map((p) => [
          p.proveedorNombre, p.proveedorDocumento ?? '', p.compras, p.notasCredito,
          p.base, p.iva, p.total, p.retenciones, p.neto, p.participacion / 100, aDate(p.ultimaCompra),
        ]),
        {
          estilo: 'total' as const,
          valores: ['Total', '', t.compras, t.notasCredito, t.base, t.iva, t.total, t.retenciones, t.neto, null, null],
        },
      ],
    };
  }

  private hojaProductos(r: ReporteComprasModel): HojaExcel {
    return {
      nombre: 'Productos',
      columnas: [
        { titulo: 'SKU', ancho: 16 },
        { titulo: 'Producto', ancho: 36 },
        { titulo: 'Categoría', ancho: 20 },
        { titulo: 'Cantidad', tipo: 'numero' },
        { titulo: 'Unidad', ancho: 9 },
        { titulo: 'Costo promedio', tipo: 'pesos' },
        { titulo: 'Costo promedio con IVA', tipo: 'pesos' },
        { titulo: 'Base', tipo: 'pesos' },
        { titulo: 'IVA', tipo: 'pesos' },
        { titulo: 'Total', tipo: 'pesos' },
        { titulo: 'Proveedor más barato', ancho: 30 },
        { titulo: 'Más barato: precio sin IVA', tipo: 'pesos' },
        { titulo: 'Proveedor más caro', ancho: 30 },
        { titulo: 'Más caro: precio sin IVA', tipo: 'pesos' },
      ],
      filas: [
        ...r.productos.map((p) => [
          p.sku ?? '', p.nombre, p.categoria ?? '', p.cantidad, p.unidadAbreviatura ?? '',
          p.costoPromedio, p.costoPromedioConIva, p.base, p.iva, p.total,
          p.proveedores?.baratoProveedorNombre ?? '', p.proveedores?.baratoPrecio ?? null,
          p.proveedores?.caroProveedorNombre ?? '', p.proveedores?.caroPrecio ?? null,
        ]),
        {
          estilo: 'total' as const,
          valores: ['Total', '', '', null, '', null, null,
            this.sumar(r, 'base'), this.sumar(r, 'iva'), this.sumar(r, 'total'), '', null, '', null],
        },
      ],
    };
  }

  private sumar(r: ReporteComprasModel, campo: 'base' | 'iva' | 'total'): number {
    return r.productos.reduce((s, p) => s + Number(p[campo] || 0), 0);
  }

  // ─── PDF ─────────────────────────────────────────────────────────────
  private documento(
    r: ReporteComprasModel,
    vista: VistaReporteCompras,
    filtros: string,
    emp: EmpresaConfig,
    logo: string | null,
  ): any {
    const t = r.totales;
    const nit = emp.nit ? `NIT ${emp.nit}${emp.dv ? '-' + emp.dv : ''}` : null;
    const tabla = this.tabla(r, vista);
    return {
      pageSize: 'LETTER',
      pageOrientation: 'landscape',
      pageMargins: [24, 24, 24, 30],
      content: [
        {
          columns: [
            { width: '*', ...pdfEmpresa(logo, emp.razonSocial || emp.nombreComercial || '', nit, [emp.direccion]) },
            { width: 250, ...pdfCajaDocumento('REPORTE DE COMPRAS', tabla.titulo, [['Filtros', filtros]]) },
          ],
          columnGap: 10,
        },
        {
          margin: [0, 10, 0, 0],
          table: {
            headerRows: 1,
            widths: tabla.anchos,
            body: [
              tabla.columnas.map(([titulo, al]) => pdfTh(titulo, al)),
              ...tabla.filas.map((f) => f.map((v, i) => pdfTd(v, tabla.columnas[i][1]))),
            ],
          },
          layout: pdfLayoutZebra(),
        },
        {
          margin: [0, 10, 0, 0],
          unbreakable: true,
          columns: [
            { width: '*', text: '' },
            {
              width: 260,
              ...pdfTablaTotales(
                [
                  ['Compras', `${t.compras}`],
                  ['Notas crédito', `${t.notasCredito} (${this.cop(-t.valorNotasCredito)})`],
                  ['Base', this.cop(t.base)],
                  ['IVA', this.cop(t.iva)],
                  ['Fletes', this.cop(t.fletes)],
                  ['Total compras', this.cop(t.total)],
                  ['Retenciones', this.cop(t.retenciones)],
                ],
                ['Neto a pagar', this.cop(t.neto)],
              ),
            },
          ],
        },
      ],
      footer: (pagina: number, total: number) => ({
        text: `Página ${pagina} de ${total}`,
        alignment: 'center',
        fontSize: 7,
        margin: [0, 8, 0, 0],
      }),
    };
  }

  private tabla(r: ReporteComprasModel, vista: VistaReporteCompras): TablaPdf {
    switch (vista) {
      case 'PROVEEDOR':
        return {
          titulo: 'Por proveedor',
          anchos: ['*', 76, 46, 46, 76, 70, 76, 70, 76, 40],
          columnas: [
            ['Proveedor', 'left'], ['NIT / CC', 'left'], ['Compras', 'right'], ['Notas C.', 'right'],
            ['Base', 'right'], ['IVA', 'right'], ['Total', 'right'], ['Retenciones', 'right'],
            ['Neto', 'right'], ['%', 'right'],
          ],
          filas: r.proveedores.map((p) => [
            p.proveedorNombre, p.proveedorDocumento ?? '', `${p.compras}`, `${p.notasCredito}`,
            this.cop(p.base), this.cop(p.iva), this.cop(p.total), this.cop(p.retenciones),
            this.cop(p.neto), `${this.numero(p.participacion)}%`,
          ]),
        };
      case 'PRODUCTO':
        return {
          titulo: 'Por producto',
          anchos: [56, '*', 52, 62, 62, 68, 120, 120],
          columnas: [
            ['SKU', 'left'], ['Producto', 'left'], ['Cantidad', 'right'], ['Costo prom.', 'right'],
            ['Con IVA', 'right'], ['Total', 'right'], ['Proveedor más barato', 'left'],
            ['Proveedor más caro', 'left'],
          ],
          filas: r.productos.map((p) => [
            p.sku ?? '', p.nombre, `${this.numero(p.cantidad)} ${p.unidadAbreviatura ?? ''}`.trim(),
            this.cop(p.costoPromedio), this.cop(p.costoPromedioConIva), this.cop(p.total),
            this.proveedor(p.proveedores?.baratoProveedorNombre, p.proveedores?.baratoPrecio),
            this.proveedor(p.proveedores?.caroProveedorNombre, p.proveedores?.caroPrecio),
          ]),
        };
      default:
        return {
          titulo: 'Por documento',
          anchos: [52, 56, 62, '*', 70, 70, 64, 70, 64, 70],
          columnas: [
            ['Fecha', 'left'], ['Tipo', 'left'], ['Número', 'left'], ['Proveedor', 'left'], ['Sede', 'left'],
            ['Base', 'right'], ['IVA', 'right'], ['Total', 'right'], ['Retenciones', 'right'], ['Neto', 'right'],
          ],
          filas: r.documentos.map((d) => [
            d.fecha.slice(0, 10), tipoDocumentoCompraLabel(d.tipoDocumento), d.numeroCompra ?? `#${d.id}`,
            d.proveedorNombre, d.sucursalNombre, this.cop(d.base), this.cop(d.iva), this.cop(d.total),
            this.cop(d.retenciones), this.cop(d.neto),
          ]),
        };
    }
  }

  private proveedor(nombre: string | null | undefined, precio: number | null | undefined): string {
    return nombre ? `${nombre}\n${this.cop(precio)}` : '';
  }

  private archivo(r: ReporteComprasModel): string {
    return `reporte-compras_${r.desde}_${r.hasta}`;
  }

  private cop(v: number | null | undefined): string {
    if (v == null) return '';
    const n = Math.round(Number(v));
    return `${n < 0 ? '-' : ''}$ ${this.numero(Math.abs(n))}`;
  }

  private numero(v: number): string {
    return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(Number(v));
  }
}
