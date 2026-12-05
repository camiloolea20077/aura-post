import { AfterViewInit, Directive, ElementRef, NgZone, OnDestroy, Renderer2, inject } from '@angular/core';

/**
 * Tabla de líneas (productos, cuentas, conceptos…) que en el teléfono se ve
 * como una tarjeta por fila: cada celda muestra el nombre de su columna al lado.
 *
 * Uso: agregar el atributo a la tabla, sin cambiar nada más.
 *   <p-table appTablaTarjetas ...>   ó   <table appTablaTarjetas>
 *
 * El nombre de cada celda sale del encabezado (th) de su columna y se escribe
 * en `data-label`; el CSS móvil de styles.scss (.tabla-tarjetas) hace el resto.
 * En pantallas grandes la tabla no cambia.
 *
 * - La principal (producto, cuenta…) es la primera columna con título: arriba, a lo ancho.
 * - La columna "#" (número de línea) va como insignia en la esquina de la tarjeta.
 * - Una columna sin título antes de la principal (casilla) queda arriba a la izquierda.
 * - Una columna sin título o "Acciones" después queda abajo, alineada a la derecha.
 * - Una celda con `data-label` propio lo conserva (para cambiar el texto).
 */
@Directive({
  selector: '[appTablaTarjetas]',
  standalone: true,
})
export class TablaTarjetasDirective implements AfterViewInit, OnDestroy {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly renderer = inject(Renderer2);
  private readonly zone = inject(NgZone);

  private observer: MutationObserver | null = null;
  private pendiente = 0;

  ngAfterViewInit(): void {
    const el = this.host.nativeElement as HTMLElement;
    this.renderer.addClass(el, 'tabla-tarjetas');

    // Las filas cambian solas (agregar, duplicar, eliminar líneas): se vuelve a
    // rotular cada vez, fuera de Angular para no disparar detección de cambios.
    this.zone.runOutsideAngular(() => {
      this.observer = new MutationObserver(() => this.programar());
      this.observer.observe(el, { childList: true, subtree: true });
      this.programar();
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    if (this.pendiente) cancelAnimationFrame(this.pendiente);
  }

  private programar(): void {
    if (this.pendiente) return;
    this.pendiente = requestAnimationFrame(() => {
      this.pendiente = 0;
      this.rotular();
    });
  }

  private rotular(): void {
    const el = this.host.nativeElement as HTMLElement;
    const filasEncabezado = el.querySelectorAll('thead tr');
    const encabezado = filasEncabezado[filasEncabezado.length - 1];
    if (!encabezado) return;

    const titulos = Array.from(encabezado.children).map((th) =>
      (th.textContent ?? '').replace(/\s+/g, ' ').trim(),
    );
    // La principal es la primera columna con título de verdad (no "#" ni vacía).
    const principal = Math.max(0, titulos.findIndex((t) => !!t && t !== '#'));

    el.querySelectorAll('tbody > tr').forEach((tr) => {
      const celdas = Array.from(tr.children) as HTMLElement[];
      // Filas de mensaje (vacío, cargando) ocupan toda la tabla: no se rotulan.
      if (celdas.length === 1 && celdas[0].hasAttribute('colspan')) return;

      celdas.forEach((td, i) => {
        const titulo = titulos[i] ?? '';
        // Un data-label escrito en el template (sin la marca "auto") se respeta.
        const propio = td.hasAttribute('data-label') && !td.hasAttribute('data-label-auto');
        if (!propio && td.getAttribute('data-label') !== titulo) {
          td.setAttribute('data-label', titulo);
          td.setAttribute('data-label-auto', '');
        }
        const sinTitulo = !titulo || /^acci[oó]n(es)?$/i.test(titulo);
        td.toggleAttribute('data-tt-principal', i === principal);
        td.toggleAttribute('data-tt-indice', titulo === '#');
        td.toggleAttribute('data-tt-check', sinTitulo && i < principal);
        td.toggleAttribute('data-tt-acciones', sinTitulo && i > principal);
      });
    });
  }
}
