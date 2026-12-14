import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputNumberModule } from 'primeng/inputnumber';
import { SliderModule } from 'primeng/slider';

import { EtiquetaImpresion, EtiquetaSettings, ProductoSinCodigo } from '../../../../core/models/etiquetas.model';
import { EtiquetasImpresionService } from '../../../../core/services/etiquetas-impresion.service';
import { AlertService } from '../../../../shared/pipes/alert.service';

/** Largo de la hoja: resume en una opción "ahorrar papel" y "alinear al final". */
type Hoja = 'INICIO' | 'FINAL' | 'AJUSTADA';

/** Ancho útil de la hoja en la vista previa, en px. */
const ANCHO_PREVIA = 320;
/** Ancho que se supone para una etiqueta; con más columnas la hoja se aleja. */
const ANCHO_ETIQUETA = 210;
const MAX_COLUMNAS = 4;
const FILAS_PREVIA = 2;

/**
 * Configurar e imprimir etiquetas, con vista previa de los productos elegidos.
 * Los cambios se guardan al imprimir; cerrar los descarta.
 */
@Component({
  selector: 'app-dialogo-impresion-etiquetas',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    CheckboxModule,
    DialogModule,
    DropdownModule,
    InputNumberModule,
    SliderModule,
  ],
  templateUrl: './dialogo-impresion-etiquetas.component.html',
  styleUrls: ['./dialogo-impresion-etiquetas.component.scss'],
})
export class DialogoImpresionEtiquetasComponent implements OnChanges {
  private readonly impresion = inject(EtiquetasImpresionService);
  private readonly alertService = inject(AlertService);

  @Input() visible = false;
  /** Productos elegidos que ya tienen código de barras. */
  @Input() productos: ProductoSinCodigo[] = [];
  @Output() visibleChange = new EventEmitter<boolean>();

  readonly columnasOpts = [1, 2, 3, 4].map((n) => ({ label: n === 1 ? '1 columna' : `${n} columnas`, value: n }));
  readonly hojaOpts: { label: string; value: Hoja }[] = [
    { label: 'Hoja completa, desde arriba', value: 'INICIO' },
    { label: 'Hoja completa, al final', value: 'FINAL' },
    { label: 'Ajustada (rollo térmico)', value: 'AJUSTADA' },
  ];

  settings: EtiquetaSettings = this.impresion.cargarSettings();
  muestra: EtiquetaImpresion[] = [];
  total = 0;
  sinSku = 0;
  imprimiendo = false;

  ngOnChanges(ch: SimpleChanges): void {
    if (ch['visible'] && this.visible) this.abrir();
  }

  private async abrir(): Promise<void> {
    this.settings = this.impresion.cargarSettings();
    this.total = this.productos.reduce((s, p) => s + Math.max(1, Math.floor(Number(p.copias) || 1)), 0);
    this.sinSku = this.productos.filter((p) => !p.sku).length;
    this.muestra = [];
    try {
      this.muestra = await this.impresion.etiquetas(this.productos, MAX_COLUMNAS * FILAS_PREVIA);
    } catch {
      this.alertService.showError('Sin vista previa', 'No se pudo cargar el generador de códigos. Revise la conexión.');
    }
  }

  get hoja(): Hoja {
    if (this.settings.ahorrarPapel) return 'AJUSTADA';
    return this.settings.alinearFinal ? 'FINAL' : 'INICIO';
  }

  set hoja(h: Hoja) {
    this.settings.ahorrarPapel = h === 'AJUSTADA';
    this.settings.alinearFinal = h === 'FINAL';
  }

  get visibles(): EtiquetaImpresion[] {
    return this.muestra.slice(0, this.settings.columnas * FILAS_PREVIA);
  }

  /** Aleja la hoja para que quepan las columnas sin deformar las letras. */
  get zoom(): number {
    return Math.min(1, ANCHO_PREVIA / (this.settings.columnas * ANCHO_ETIQUETA));
  }

  nombre(e: EtiquetaImpresion): string {
    return this.impresion.truncar(e.nombre, this.settings.maxCaracteresNombre);
  }

  precio(v: number): string {
    return this.impresion.precio(v);
  }

  async imprimir(): Promise<void> {
    this.imprimiendo = true;
    try {
      await this.impresion.imprimir(this.productos, this.settings);
      this.impresion.guardarSettings(this.settings);
      this.cerrar();
    } catch (e: any) {
      this.alertService.showError('No se pudo imprimir', e?.message ?? 'Intente de nuevo.');
    } finally {
      this.imprimiendo = false;
    }
  }

  cerrar(): void {
    this.visible = false;
    this.visibleChange.emit(false);
  }
}
