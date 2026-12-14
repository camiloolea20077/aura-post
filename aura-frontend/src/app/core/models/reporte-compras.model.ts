import { TipoDocumentoCompra } from './compra.model';
import { PrecioProveedorProductoModel } from './reporte-inventario.model';

/** Filtros del reporte de compras (fechas yyyy-MM-dd). */
export interface ReporteComprasFiltroDto {
  desde: string | null;
  hasta: string | null;
  proveedorId: number | null;
  sucursalId: number | null;
}

/** Totales del rango, ya con las notas crédito restadas. */
export interface ReporteComprasTotalesModel {
  compras: number;
  notasCredito: number;
  valorNotasCredito: number;
  base: number;
  descuento: number;
  iva: number;
  fletes: number;
  total: number;
  retenciones: number;
  neto: number;
}

/** Un documento del rango; las notas crédito vienen en negativo. */
export interface ReporteComprasDocumentoModel {
  id: number;
  fecha: string;
  tipoDocumento: TipoDocumentoCompra;
  numeroCompra: string | null;
  proveedorId: number;
  proveedorNombre: string;
  proveedorDocumento: string | null;
  sucursalNombre: string;
  formaPago: string | null;
  base: number;
  descuento: number;
  iva: number;
  fletes: number;
  total: number;
  retenciones: number;
  neto: number;
}

export interface ReporteComprasProveedorModel {
  proveedorId: number;
  proveedorNombre: string;
  proveedorDocumento: string | null;
  compras: number;
  notasCredito: number;
  base: number;
  iva: number;
  total: number;
  retenciones: number;
  neto: number;
  /** Porcentaje del total comprado (0–100). */
  participacion: number;
  ultimaCompra: string | null;
}

export interface ReporteComprasProductoModel {
  productoId: number;
  sku: string | null;
  nombre: string;
  categoria: string | null;
  unidadAbreviatura: string | null;
  cantidad: number;
  base: number;
  iva: number;
  total: number;
  /** Null si lo comprado se devolvió completo. */
  costoPromedio: number | null;
  costoPromedioConIva: number | null;
  proveedores: PrecioProveedorProductoModel | null;
}

export interface ReporteComprasModel {
  desde: string;
  hasta: string;
  totales: ReporteComprasTotalesModel;
  documentos: ReporteComprasDocumentoModel[];
  proveedores: ReporteComprasProveedorModel[];
  productos: ReporteComprasProductoModel[];
}

/** Cómo se mira el reporte. */
export type VistaReporteCompras = 'DOCUMENTO' | 'PROVEEDOR' | 'PRODUCTO';

const TIPO_DOCUMENTO: Record<string, string> = {
  FACTURA_COMPRA: 'Factura',
  NOTA_CREDITO: 'Nota crédito',
  NOTA_DEBITO: 'Nota débito',
  RECIBO: 'Recibo',
};

/** Nombre del tipo de documento de compra para mostrar. */
export const tipoDocumentoCompraLabel = (t: string | null): string =>
  TIPO_DOCUMENTO[t ?? 'FACTURA_COMPRA'] ?? 'Factura';
