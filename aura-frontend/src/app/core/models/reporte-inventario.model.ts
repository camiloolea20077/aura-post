/**
 * Proveedor que vende más barato y más caro un producto, comparando el último
 * precio de compra de cada uno. `caro*` viene null si solo hay un proveedor o
 * si todos cobran igual.
 */
export interface PrecioProveedorProductoModel {
  productoId: number;
  proveedores: number;
  baratoProveedorId: number;
  baratoProveedorNombre: string;
  /** Sin IVA, por unidad base. */
  baratoPrecio: number;
  baratoPrecioConIva: number;
  baratoFecha: string;
  caroProveedorId: number | null;
  caroProveedorNombre: string | null;
  caroPrecio: number | null;
  caroPrecioConIva: number | null;
  caroFecha: string | null;
}

/** Una fila del informe de stock. */
export interface ReporteInventarioLineaModel {
  productoId: number;
  sku: string | null;
  nombre: string;
  categoria: string | null;
  stock: number;
  costo: number;
  costoConIva: number;
  precio: number;
  ivaPorcentaje: number;
  activo: boolean;
  /** Null si el producto no tiene compras. */
  proveedores: PrecioProveedorProductoModel | null;
}
