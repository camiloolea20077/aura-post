import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { CheckboxModule } from 'primeng/checkbox';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { TagModule } from 'primeng/tag';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SelectButtonModule } from 'primeng/selectbutton';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { lastValueFrom } from 'rxjs';
import { ProductoSinCodigo } from '../../../../core/models/etiquetas.model';
import { ProductoService } from '../../../../core/services/producto.service';
import { AlertService } from '../../../../shared/pipes/alert.service';
import { DialogoImpresionEtiquetasComponent } from '../dialogo-impresion/dialogo-impresion-etiquetas.component';
import { PuedeDirective } from '../../../../shared/directives/puede.directive';
import { filterTable } from '../../../../shared/utils/filter-post.model';

@Component({
  selector: 'app-etiquetas',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    CheckboxModule,
    ToastModule,
    TooltipModule,
    TagModule,
    ProgressSpinnerModule,
    SelectButtonModule,
    ConfirmDialogModule,
    PuedeDirective,
    DialogoImpresionEtiquetasComponent,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './etiquetas.component.html',
  styleUrls: ['./etiquetas.component.scss'],
})
export class EtiquetasComponent implements OnInit {
  public productos: ProductoSinCodigo[] = [];
  public isLoading = false;
  public busqueda = '';
  public showSettings = false;
  /** Los elegidos que ya tienen código: lo que recibe el diálogo de impresión. */
  public paraImprimir: ProductoSinCodigo[] = [];

  /** El código ya impreso sigue siendo válido: por defecto se ven todos. */
  public filtroEstado: 'todos' | 'con' | 'sin' = 'todos';
  public opcionesEstado = [
    { label: 'Todos', value: 'todos' },
    { label: 'Con código', value: 'con' },
    { label: 'Sin código', value: 'sin' },
  ];

  private static readonly PAGINA = 50;
  public limite = EtiquetasComponent.PAGINA;

  /**
   * Se recalcula sólo al cambiar búsqueda, filtro o catálogo: un getter volvería
   * a filtrar la lista entera en cada ciclo de detección de cambios.
   */
  private visibles: ProductoSinCodigo[] = [];

  public get totalFiltrados(): number {
    return this.visibles.length;
  }

  public get productosFiltrados(): ProductoSinCodigo[] {
    return this.visibles.slice(0, this.limite);
  }

  public get hayMas(): boolean {
    return this.visibles.length > this.limite;
  }

  /** Reinicia el paginado: el filtro nuevo arranca desde la primera página. */
  aplicarFiltros(): void {
    const porEstado = this.productos.filter((p) =>
      this.filtroEstado === 'con'
        ? !!p.codigoBarras
        : this.filtroEstado === 'sin'
        ? !p.codigoBarras
        : true,
    );
    this.visibles = filterTable(porEstado, this.busqueda, 0, porEstado.length);
    this.limite = EtiquetasComponent.PAGINA;
  }

  limpiarBusqueda(): void {
    if (!this.busqueda) return;
    this.busqueda = '';
    this.aplicarFiltros();
  }

  verMas(): void {
    this.limite += EtiquetasComponent.PAGINA;
  }

  public get seleccionados(): ProductoSinCodigo[] {
    return this.productos.filter((p) => p.seleccionado);
  }

  public get totalEtiquetas(): number {
    return this.seleccionados.reduce((a, p) => a + (p.copias || 1), 0);
  }

  public get todosSeleccionados(): boolean {
    return (
      this.productosFiltrados.length > 0 &&
      this.productosFiltrados.every((p) => p.seleccionado)
    );
  }

  constructor(
    private readonly productoService: ProductoService,
    private readonly alertService: AlertService,
    private readonly confirmationService: ConfirmationService,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.cargarProductos();
  }

  async cargarProductos(): Promise<void> {
    this.isLoading = true;
    try {
      const res = await lastValueFrom(this.productoService.list());
      if (res?.data) {
        // El código guardado viaja en la lista: sin él la pantalla no sabría
        // que el producto ya tiene etiqueta y pediría generarla de nuevo.
        this.productos = (res.data as any[]).map((p) => {
          const codigo: string | null = p.codigoBarras ?? null;
          return {
            id: p.id,
            nombre: p.nombre,
            sku: p.sku ?? null,
            precio: p.precio ?? 0,
            categoriaId: p.categoriaId ?? null,
            categoriaNombre: p.categoriaNombre ?? null,
            codigoBarras: codigo,
            seleccionado: false,
            copias: 1,
            codigoGenerado: codigo,
            generando: false,
            guardado: !!codigo,
            recienGenerado: false,
          };
        });
        this.aplicarFiltros();
      }
    } catch {
      this.alertService.showError(
        'Error',
        'No se pudieron cargar los productos.',
      );
    } finally {
      this.isLoading = false;
    }
  }

  toggleTodos(): void {
    const nuevoEstado = !this.todosSeleccionados;
    this.productosFiltrados.forEach((p) => (p.seleccionado = nuevoEstado));
  }

  async generarCodigo(p: ProductoSinCodigo): Promise<void> {
    if (p.codigoBarras) return; // ya tiene: reimprimir no lo cambia

    p.generando = true;
    try {
      // El back genera y guarda; si el producto ya tenía código devuelve ese.
      const res = await lastValueFrom(
        this.productoService.generarCodigoBarras(p.id),
      );
      const codigo: string | null = res?.data?.codigoBarras ?? null;
      if (!codigo) throw new Error('El servidor no devolvió el código');
      p.codigoGenerado = codigo;
      p.codigoBarras = codigo;
      p.guardado = true;
      p.recienGenerado = true;
      this.alertService.showSuccess(
        'Código generado',
        `${p.nombre} → ${codigo}`,
      );
    } catch {
      this.alertService.showError('Error', 'No se pudo guardar el código.');
    } finally {
      p.generando = false;
      this.cdr.detectChanges();
    }
  }

  confirmarQuitarCodigo(p: ProductoSinCodigo): void {
    this.confirmationService.confirm({
      header: 'Eliminar código de barras',
      message: `Se eliminará el código ${p.codigoBarras} de ${p.nombre}. Las etiquetas que ya tenga pegadas con ese código dejarán de leerse en la caja. Después puede generar uno nuevo.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Eliminar código',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.quitarCodigo(p),
    });
  }

  private async quitarCodigo(p: ProductoSinCodigo): Promise<void> {
    p.generando = true;
    try {
      await lastValueFrom(this.productoService.quitarCodigoBarras(p.id));
      // La fila se queda a la vista aunque el filtro sea "Con código": lo normal
      // es generarle el nuevo enseguida.
      p.codigoBarras = null;
      p.codigoGenerado = null;
      p.guardado = false;
      p.recienGenerado = false;
      this.alertService.showSuccess(
        'Código eliminado',
        `${p.nombre} quedó sin código. Use "Generar" para crear uno nuevo.`,
      );
    } catch (err: any) {
      this.alertService.showError(
        'Error',
        err?.error?.message || 'No se pudo eliminar el código.',
      );
    } finally {
      p.generando = false;
      this.cdr.detectChanges();
    }
  }

  async generarTodosSeleccionados(): Promise<void> {
    const pendientes = this.seleccionados.filter((p) => !p.codigoBarras);
    if (!pendientes.length) return;
    for (const p of pendientes) {
      await this.generarCodigo(p);
    }
  }

  abrirConfiguracion(): void {
    this.paraImprimir = this.seleccionados.filter((p) => !!p.codigoBarras);
    if (!this.paraImprimir.length) {
      this.alertService.showWarn(
        'Sin etiquetas',
        'Genera primero los códigos de los productos seleccionados.',
      );
      return;
    }
    this.showSettings = true;
  }
}
