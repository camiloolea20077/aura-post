import { Injectable } from '@angular/core';

import { EtiquetaImpresion, EtiquetaSettings, ProductoSinCodigo } from '../models/etiquetas.model';

const STORAGE_KEY = 'aura_pos_print_settings';
const JSBARCODE_URL = 'https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js';

const POR_DEFECTO: EtiquetaSettings = {
  columnas: 1,
  fontSizeTitulo: 14,
  fontSizeCodigo: 12,
  fontSizeSku: 12,
  mostrarNombre: true,
  mostrarSku: false,
  mostrarPrecio: true,
  maxCaracteresNombre: 50,
  espaciado: 10,
  anchoEtiqueta: 100,
  marginVertical: 5,
  marginHorizontal: 5,
  saltarEtiquetas: 0,
  alinearFinal: true,
  ahorrarPapel: false,
};

/** Arma e imprime las etiquetas de precio y recuerda su configuración. */
@Injectable({ providedIn: 'root' })
export class EtiquetasImpresionService {
  private libreria: Promise<void> | null = null;

  /** Configuración guardada en el equipo, completada con los valores por defecto. */
  cargarSettings(): EtiquetaSettings {
    try {
      const guardado: Partial<EtiquetaSettings> = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
      // Antes el SKU usaba el tamaño del número: quien ya lo ajustó lo conserva.
      const fontSizeSku = guardado.fontSizeSku ?? guardado.fontSizeCodigo ?? POR_DEFECTO.fontSizeSku;
      return { ...POR_DEFECTO, ...guardado, fontSizeSku };
    } catch {
      return { ...POR_DEFECTO };
    }
  }

  guardarSettings(settings: EtiquetaSettings): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }

  /** Carga el generador de códigos de barras una sola vez. */
  preparar(): Promise<void> {
    if ((window as any).JsBarcode) return Promise.resolve();
    this.libreria ??= new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = JSBARCODE_URL;
      script.onload = () => resolve();
      script.onerror = () => {
        this.libreria = null; // sin internet: se reintenta la próxima vez
        reject(new Error('No se pudo cargar el generador de códigos de barras'));
      };
      document.head.appendChild(script);
    });
    return this.libreria;
  }

  /**
   * Una etiqueta por copia de cada producto que ya tiene código.
   *
   * @param maximo corta la lista (la vista previa solo necesita unas pocas)
   */
  async etiquetas(productos: ProductoSinCodigo[], maximo = Infinity): Promise<EtiquetaImpresion[]> {
    await this.preparar();
    const lista: EtiquetaImpresion[] = [];
    for (const p of productos) {
      if (lista.length >= maximo) break;
      if (!p.codigoBarras) continue;
      const etiqueta: EtiquetaImpresion = {
        nombre: p.nombre,
        sku: p.sku,
        codigo: p.codigoBarras,
        precio: p.precio,
        barras: this.barras(p.codigoBarras),
      };
      const copias = Math.max(1, Math.floor(Number(p.copias) || 1));
      for (let i = 0; i < copias && lista.length < maximo; i++) lista.push(etiqueta);
    }
    return lista;
  }

  /**
   * Abre la ventana de impresión con las etiquetas.
   *
   * La ventana se abre antes de cualquier espera: si se abre después, el
   * navegador la toma como emergente y la bloquea.
   */
  async imprimir(productos: ProductoSinCodigo[], settings: EtiquetaSettings): Promise<void> {
    const ventana = window.open('', '_blank', 'width=800,height=600');
    if (!ventana) throw new Error('El navegador bloqueó la ventana de impresión. Permita las ventanas emergentes.');
    try {
      const lista = await this.etiquetas(productos);
      ventana.document.write(this.documento(lista, settings));
      ventana.document.close();
    } catch (e) {
      ventana.close();
      throw e;
    }
  }

  precio(v: number): string {
    return '$' + new Intl.NumberFormat('es-CO').format(v);
  }

  /**
   * Código de barras como SVG: nítido a cualquier tamaño. Los generados por Aura
   * son EAN-13; los que trae el proveedor pueden no serlo y van en CODE128.
   */
  private barras(codigo: string): string | null {
    for (const format of ['EAN13', 'CODE128']) {
      try {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        (window as any).JsBarcode(svg, codigo, { format, width: 2, height: 50, displayValue: false, margin: 0 });
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
      } catch {
        // No cumple este formato: se intenta el siguiente.
      }
    }
    return null;
  }

  private etiquetaHtml(e: EtiquetaImpresion, s: EtiquetaSettings): string {
    return `<div class="label">
      ${s.mostrarNombre ? `<div class="nombre">${this.escapar(this.truncar(e.nombre, s.maxCaracteresNombre))}</div>` : ''}
      ${s.mostrarSku && e.sku ? `<div class="sku">SKU: ${this.escapar(e.sku)}</div>` : ''}
      ${s.mostrarPrecio ? `<div class="precio">${this.precio(e.precio)}</div>` : ''}
      ${e.barras ? `<img class="barras" src="${e.barras}" alt="">` : ''}
      <div class="codigo">${this.escapar(e.codigo)}</div>
    </div>`;
  }

  private documento(lista: EtiquetaImpresion[], s: EtiquetaSettings): string {
    const huecos = '<div class="label label--vacia"></div>'.repeat(s.saltarEtiquetas);
    const alto = !s.ahorrarPapel && s.alinearFinal ? 'align-content: end; min-height: 97vh;' : '';
    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Etiquetas</title>
  <style>
    @page { margin: 0; size: auto; }
    body { margin: 0; font-family: Arial, sans-serif; color: #000; background: #eee; padding: 20px; }
    .hoja {
      display: grid;
      grid-template-columns: repeat(${s.columnas}, minmax(0, 1fr));
      gap: ${s.espaciado}px;
      max-width: 1000px;
      margin: 0 auto;
      background: #fff;
      padding: ${s.marginVertical}px ${s.marginHorizontal}px;
      box-sizing: border-box;
      ${alto}
    }
    .label {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      border: 1px solid #eee;
      padding: 10px;
      box-sizing: border-box;
      text-align: center;
      overflow: hidden;
    }
    .label--vacia { border-color: transparent; }
    .nombre { font-size: ${s.fontSizeTitulo}px; font-weight: bold; width: 100%; overflow-wrap: break-word; }
    .sku { font-size: ${s.fontSizeSku}px; margin-top: 3px; overflow-wrap: anywhere; }
    .precio { font-size: ${s.fontSizeTitulo + 2}px; font-weight: 800; margin-top: 5px; }
    .barras { display: block; width: ${s.anchoEtiqueta}%; height: auto; margin: 5px 0; }
    .codigo { max-width: 100%; overflow-wrap: anywhere; font-size: ${s.fontSizeCodigo}px; font-family: "Courier New", Courier, monospace; }
    @media print {
      body { padding: 0; background: #fff; }
      .hoja { max-width: none; }
      .label { border: none; break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="hoja" id="hoja">${huecos}${lista.map((e) => this.etiquetaHtml(e, s)).join('')}</div>
  <script>
    window.onload = function () {
      if (${s.ahorrarPapel}) {
        var estilo = document.createElement('style');
        estilo.textContent = '@page { size: auto ' + document.getElementById('hoja').offsetHeight + 'px; margin: 0; }';
        document.head.appendChild(estilo);
      }
      setTimeout(function () { window.print(); }, 300);
    };
  </script>
</body>
</html>`;
  }

  truncar(nombre: string, max: number): string {
    return nombre.length > max ? nombre.substring(0, max).trimEnd() + '…' : nombre;
  }

  private escapar(t: string): string {
    return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
}
