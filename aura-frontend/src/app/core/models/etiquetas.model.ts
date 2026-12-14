export interface ProductoSinCodigo {
  id: number;
  nombre: string;
  sku: string | null;
  precio: number;
  categoriaId: number | null;
  categoriaNombre: string | null;
  codigoBarras: string | null;
  // UI
  seleccionado: boolean;
  copias: number;
  codigoGenerado: string | null;
  generando: boolean;
  /** El producto tiene código de barras guardado en BD. */
  guardado: boolean;
  /** Recién generado en esta sesión: sólo sirve para resaltar la fila. */
  recienGenerado: boolean;
}

/** Cómo se imprimen las etiquetas. Se recuerda en el equipo. */
export interface EtiquetaSettings {
  columnas: number;
  fontSizeTitulo: number;
  /** Número debajo de las barras. */
  fontSizeCodigo: number;
  fontSizeSku: number;
  mostrarNombre: boolean;
  mostrarSku: boolean;
  mostrarPrecio: boolean;
  maxCaracteresNombre: number;
  /** Separación entre etiquetas, en px. */
  espaciado: number;
  /** Ancho del código de barras dentro de la etiqueta, en %. */
  anchoEtiqueta: number;
  marginVertical: number;
  marginHorizontal: number;
  /** Espacios en blanco al comienzo, para aprovechar una hoja ya usada. */
  saltarEtiquetas: number;
  alinearFinal: boolean;
  /** La hoja mide lo que ocupen las etiquetas (rollo térmico). */
  ahorrarPapel: boolean;
}

/** Una etiqueta lista para pintar. */
export interface EtiquetaImpresion {
  nombre: string;
  sku: string | null;
  codigo: string;
  precio: number;
  /** Código de barras como imagen (data URL); null si no se pudo dibujar. */
  barras: string | null;
}
