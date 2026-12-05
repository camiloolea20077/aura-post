import {
  Component,
  EventEmitter,
  inject,
  Input,
  OnInit,
  Output,
} from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { OverlayPanelModule } from 'primeng/overlaypanel';
import { TooltipModule } from 'primeng/tooltip';
import { DropdownModule } from 'primeng/dropdown';
import { BadgeModule } from 'primeng/badge';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { filter } from 'rxjs/operators';
import { normalize } from '../../shared/utils/commons';
import { IndexDBService } from '../../core/services/index-db.service';
import { StateStore } from '../../core/store/state';
import { MobileMenuComponent } from '../mobile-menu/mobile-menu.component';
import { lastValueFrom } from 'rxjs';
import { NotificacionService } from '../../core/services/notificacion.service';
import { NotificacionModel } from '../../core/models/notificacion.model';
import { AlertService } from '../../shared/pipes/alert.service';
import { AuthService } from '../../core/services/auth.service';
import { EmpresaService } from '../../core/services/empresa.service';
import { EmpresaOpcion } from '../../core/models/auth.model';
import { SelectorEmpresaComponent } from '../../shared/components/selector-empresa/selector-empresa.component';

interface BreadcrumbItem {
  label: string;
  route?: string;
}

interface Sucursal {
  id: number;
  nombre: string;
}

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    ReactiveFormsModule,
    OverlayPanelModule,
    TooltipModule,
    DropdownModule,
    BadgeModule,
    MobileMenuComponent,
    SelectorEmpresaComponent,
  ],
  templateUrl: './topbar.component.html',
  styleUrls: ['./topbar.component.scss'],
})
export class TopbarComponent implements OnInit {
  @Input() sidebarCollapsed = false;
  @Output() toggleSidebar = new EventEmitter<void>();

  public readonly state = inject(StateStore);
  private readonly authService = inject(AuthService);
  private readonly empresaService = inject(EmpresaService);
  public breadcrumbs: BreadcrumbItem[] = [];
  public userName = '';
  public userRole = '';
  public turnoActivo = false;
  public darkMode = false;
  public notifCount = 0;
  public notificaciones: NotificacionModel[] = [];
  private notifTimer: ReturnType<typeof setInterval> | null = null;
  // ── Empresa de trabajo (firma contable) ──
  public empresaId: number | null = null;
  public empresaNombre = '';
  public firmaNombre: string | null = null;
  public puedeCambiarEmpresa = false;
  /** Administrador en su firma contable: ve "Clientes de la firma". */
  public adminDeFirma = false;
  public selectorEmpresaVisible = false;
  public empresasDisponibles: EmpresaOpcion[] = [];
  public cambiandoEmpresaId: number | null = null;
  public currentTime = '';
  public currentDate = '';
  public menuGroups: {
    label: string;
    items: { label: string; icon: string; route?: string }[];
  }[] = [];

  // Form solo para el selector de sucursal (evitamos ngModel)
  public frmTopbar!: FormGroup;
  public sucursales: { label: string; value: number }[] = [];

  private routeLabels: Record<string, string> = {
    dashboard: 'Dashboard',
    pos: 'Punto de Venta',
    catalogo: 'Catálogo',
    productos: 'Productos',
    categorias: 'Categorías',
    marcas: 'Marcas',
    unidades: 'Unidades',
    precios: 'Precios',
    listas: 'Listas de Precio',
    descuentos: 'Descuentos',
    inventario: 'Inventario',
    stock: 'Stock',
    lotes: 'Lotes',
    seriales: 'Seriales',
    kardex: 'Kardex',
    compras: 'Compras',
    ventas: 'Ventas',
    mermas: 'Mermas',
    traslados: 'Traslados',
    terceros: 'Clientes y Proveedores',
    caja: 'Caja',
    cajas: 'Cajas',
    turnos: 'Turnos',
    reportes: 'Reportes',
    contabilidad: 'Contabilidad',
    new: 'Nuevo',
  };

  constructor(
    private readonly router: Router,
    private readonly fb: FormBuilder,
    private readonly indexDBService: IndexDBService,
    private readonly notificacionService: NotificacionService,
    private readonly alertService: AlertService,
    private readonly location: Location,
  ) {}

  async ngOnInit(): Promise<void> {
    this.initForm();
    this.watchRoute();
    this.startClock();
    this.initDarkMode();
    await this.loadUserInfo();
    await this.cargarNotificaciones(true);
    // Cada 5 minutos: lo que vence hoy aparece sin recargar la página.
    // Cada minuto: un cajero puede estar esperando una autorización de crédito.
    this.notifTimer = setInterval(
      () => this.cargarNotificaciones(false),
      60 * 1000,
    );
  }

  private async cargarNotificaciones(alEntrar: boolean): Promise<void> {
    try {
      const res = await lastValueFrom(this.notificacionService.listar());
      this.notificaciones = res?.data ?? [];
    } catch {
      this.notificaciones = [];
    }
    this.notifCount = this.notificaciones.reduce(
      (s, n) => s + (n.cantidad || 0),
      0,
    );
    this.avisarTareasNuevas();

    // Vencidos: se avisa al entrar, una vez por sesión, para que se den de baja ya.
    const vencidos = this.notificaciones.find(
      (n) => n.tipo === 'LOTES_VENCIDOS',
    );
    const clave = 'aviso-vencidos-' + new Date().toDateString();
    if (alEntrar && vencidos && !sessionStorage.getItem(clave)) {
      sessionStorage.setItem(clave, '1');
      this.alertService.showError(
        vencidos.titulo,
        `${vencidos.mensaje} Ábrelos desde la campana de notificaciones.`,
      );
    }
  }

  /**
   * Tarea recién asignada: además de la campana, un aviso una sola vez por
   * tarea (se recuerda en la sesión para no repetirlo en cada consulta).
   */
  private avisarTareasNuevas(): void {
    const clave = 'tareas-avisadas';
    const avisadas = new Set<string>(
      JSON.parse(sessionStorage.getItem(clave) ?? '[]'),
    );
    const nuevas = this.notificaciones.filter(
      (n) => n.tipo === 'TAREA_NUEVA' && !avisadas.has(n.ruta + n.titulo),
    );
    if (!nuevas.length) return;
    nuevas.forEach((n) => avisadas.add(n.ruta + n.titulo));
    sessionStorage.setItem(clave, JSON.stringify([...avisadas]));
    const n = nuevas[0];
    this.alertService.showInfo(
      nuevas.length === 1
        ? n.titulo
        : `Te asignaron ${nuevas.length} tareas nuevas`,
      nuevas.length === 1
        ? n.mensaje
        : 'Míralas en la campana de notificaciones o en Mis tareas.',
    );
  }

  abrirNotificacion(n: NotificacionModel, panel: { hide: () => void }): void {
    panel.hide();
    if (n.tipo === 'TAREA_NUEVA') {
      // La ruta trae ?tareaId=: la lista abre esa tarea directamente.
      this.router.navigateByUrl(n.ruta);
    } else if (n.tipo === 'LOTES_VENCIDOS') {
      // Abre vencimientos con los vencidos ya elegidos: un clic a la merma.
      this.router.navigate([n.ruta], {
        state: { abrirVencimientos: true, elegirVencidos: true },
      });
    } else if (n.tipo === 'LOTES_POR_VENCER') {
      this.router.navigate([n.ruta], { state: { abrirVencimientos: true } });
    } else if (n.tipo === 'PROMESAS_INCUMPLIDAS' || n.tipo === 'PROMESAS_HOY') {
      this.router.navigate([n.ruta], { state: { tab: 'agenda' } });
    } else if (n.tipo === 'FACTURAS_VENCIDAS') {
      this.router.navigate([n.ruta], { state: { tab: 'alertas' } });
    } else if (n.tipo === 'FACTURAS_POR_VENCER') {
      this.router.navigate([n.ruta], { state: { tab: 'agenda' } });
    } else if (
      n.tipo === 'ACUERDOS_INCUMPLIDOS' ||
      n.tipo === 'CUOTAS_POR_VENCER'
    ) {
      this.router.navigate([n.ruta], { state: { tab: 'acuerdos' } });
    } else if (n.tipo === 'SOLICITUDES_CREDITO') {
      this.router.navigate([n.ruta], { state: { tab: 'autorizaciones' } });
    } else {
      this.router.navigate([n.ruta]);
    }
  }

  formatCOP(v: number | null): string {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(v ?? 0);
  }

  private initForm(): void {
    this.frmTopbar = this.fb.group({
      sucursalId: [null],
    });
  }

  private async loadUserInfo(): Promise<void> {
    const auth = await this.indexDBService.loadDataAuthDB();
    if (auth) {
      this.userName = auth.nombreCompleto;
      this.userRole = auth.rol;
      this.empresaId = auth.empresaId ?? null;
      this.empresaNombre = auth.empresaNombre ?? '';
      this.firmaNombre = auth.firmaNombre ?? null;
      this.puedeCambiarEmpresa = !!auth.puedeCambiarEmpresa;
      const esAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(
        (auth.rol || '').toUpperCase(),
      );
      this.adminDeFirma = !!auth.esFirmaContable && esAdmin;
      // Sesión abierta antes de existir el dato: se pregunta una vez y se guarda.
      if (auth.esFirmaContable == null && esAdmin && !auth.firmaNombre)
        void this.refrescarEsFirma();

      // Cargar sucursales desde el array
      this.sucursales = auth.sucursales.map((s: any) => ({
        label: s.nombre,
        value: s.id,
      }));

      // La sede de la sesión (si ya la cambió), si no la default, si no la primera.
      const actual =
        auth.sucursales.find((s: any) => s.id === auth.sucursalActualId) ??
        auth.sucursales.find((s: any) => s.esDefault) ??
        auth.sucursales[0];

      if (actual) {
        this.frmTopbar.patchValue(
          { sucursalId: actual.id },
          { emitEvent: false },
        );
      }
      this.escucharCambioDeSede(actual?.id ?? null);

      // Cargar menú para mobile
      this.loadMenuForMobile();
    }
  }

  /**
   * Cambiar de sede pide un token nuevo con esa sede (PLAN_PERMISOS P9): antes el
   * selector no hacía nada y todo seguía en la sede del login. Se recarga la
   * aplicación para que cada pantalla tome la sede nueva.
   */
  private escucharCambioDeSede(inicial: number | null): void {
    let actual = inicial;
    this.frmTopbar.get('sucursalId')?.valueChanges.subscribe(async (id) => {
      if (!id || id === actual) return;
      try {
        const res = await lastValueFrom(this.authService.cambiarSede(id));
        const auth = await this.indexDBService.loadDataAuthDB();
        if (res?.data?.token && auth) {
          await this.indexDBService.saveAuthData({
            ...auth,
            token: res.data.token,
            sucursalActualId: id,
          });
          actual = id;
          window.location.reload();
        }
      } catch (err: any) {
        this.alertService.showError(
          'No se pudo cambiar de sede',
          err?.error?.message ?? 'Intente de nuevo.',
        );
        this.frmTopbar.patchValue({ sucursalId: actual }, { emitEvent: false });
      }
    });
  }

  private async refrescarEsFirma(): Promise<void> {
    try {
      const res = await lastValueFrom(this.empresaService.getConfig());
      const esFirma = !!res?.data?.esFirmaContable;
      this.adminDeFirma = esFirma;
      const auth = await this.indexDBService.loadDataAuthDB();
      if (auth)
        await this.indexDBService.saveAuthData({
          ...auth,
          esFirmaContable: esFirma,
        });
    } catch {
      /* sin el dato no se muestra la opción */
    }
  }

  /** "Cambiar empresa": su firma y sus clientes (PLAN_FIRMA_CONTABLE F6). */
  async abrirCambioEmpresa(): Promise<void> {
    try {
      const res = await lastValueFrom(this.authService.empresas());
      this.empresasDisponibles = res?.data ?? [];
      this.selectorEmpresaVisible = true;
    } catch (err: any) {
      this.alertService.showError(
        'No se pudo cargar sus empresas',
        err?.error?.message ?? 'Intente de nuevo.',
      );
    }
  }

  /**
   * Cambia de empresa: token nuevo y sesión nueva. Se guarda la respuesta completa
   * (sedes, líneas, logo de la otra empresa) y se recarga para que nada de la
   * empresa anterior quede en memoria.
   */
  async cambiarEmpresa(empresa: EmpresaOpcion): Promise<void> {
    this.cambiandoEmpresaId = empresa.id;
    try {
      const res = await lastValueFrom(
        this.authService.seleccionarEmpresa(empresa.id),
      );
      if (res?.data?.token) {
        await this.indexDBService.saveAuthData({
          ...res.data,
          sucursalActualId: null,
        });
        sessionStorage.clear();
        window.location.href = '/';
      }
    } catch (err: any) {
      this.alertService.showError(
        'No se pudo cambiar de empresa',
        err?.error?.message ?? 'Intente de nuevo.',
      );
      this.cambiandoEmpresaId = null;
    }
  }

  /** El menú ya filtrado por el perfil del usuario (StateStore), aplanado. */
  private loadMenuForMobile(): void {
    this.menuGroups = this.state
      .menuGroups()
      .map((g) => ({
        label: g.label,
        items: [
          ...g.items,
          ...(g.subgroups ?? []).flatMap((sg) => sg.items),
        ].map((i) => ({
          label: i.label,
          icon: i.icon,
          route: i.route,
        })),
      }))
      .filter((g) => g.items.length > 0);
  }

  // ── Teléfono: título de la pantalla y botón atrás ──
  private rutaActual = '/';

  /** El ítem del menú cuya ruta es el prefijo más largo de la URL actual. */
  private get itemActual(): { label: string; route: string } | null {
    let mejor: { label: string; route: string } | null = null;
    for (const g of this.state.menuGroups()) {
      const items = [
        ...g.items,
        ...(g.subgroups ?? []).flatMap((sg) => sg.items),
      ];
      for (const i of items) {
        if (!i.route) continue;
        const coincide =
          this.rutaActual === i.route ||
          this.rutaActual.startsWith(i.route + '/');
        if (coincide && (!mejor || i.route.length > mejor.route.length)) {
          mejor = { label: i.label, route: i.route };
        }
      }
    }
    return mejor;
  }

  get tituloMovil(): string {
    return (
      this.itemActual?.label ??
      this.breadcrumbs.filter((b) => !/^\d+$/.test(b.label)).at(-1)?.label ??
      'AURA'
    );
  }

  /** Atrás solo dentro de una pantalla del menú (detalle, nueva…), no en la pantalla misma. */
  get puedeVolver(): boolean {
    const item = this.itemActual;
    if (item) return this.rutaActual !== item.route;
    return this.rutaActual.split('/').filter(Boolean).length > 1;
  }

  volver(): void {
    if (window.history.length > 1) this.location.back();
    else void this.router.navigate([this.itemActual?.route ?? '/dashboard']);
  }

  private watchRoute(): void {
    this.rutaActual = this.router.url.split(/[?#]/)[0];
    this.buildBreadcrumbs(this.router.url);

    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe((e: any) => {
        this.rutaActual = String(e.urlAfterRedirects ?? e.url).split(/[?#]/)[0];
        this.buildBreadcrumbs(e.url);
        this.state.cerrarMenuMovil();
      });
  }

  private buildBreadcrumbs(url: string): void {
    const segments = url.split('/').filter(Boolean);
    this.breadcrumbs = segments.map((seg, i) => ({
      label: this.routeLabels[seg] ?? this.capitalize(seg),
      route: '/' + segments.slice(0, i + 1).join('/'),
    }));
  }

  private capitalize(s: string): string {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  private startClock(): void {
    const update = () => {
      const now = new Date();
      this.currentTime = now.toLocaleTimeString('es-CO', {
        hour: '2-digit',
        minute: '2-digit',
      });
      this.currentDate = now.toLocaleDateString('es-CO', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      });
    };
    update();
    setInterval(update, 60000);
  }

  private initDarkMode(): void {
    const saved = localStorage.getItem('darkMode') === 'true';
    this.darkMode = saved;
    document.documentElement.classList.toggle('dark-mode', saved);
  }

  /** Abre el manual en el tema de la pantalla actual. */
  abrirAyuda(): void {
    const actual = this.router.url;
    if (actual.startsWith('/ayuda')) return;
    void this.router.navigate(['/ayuda'], {
      queryParams: { desde: actual.split(/[?#]/)[0] },
    });
  }

  toggleDarkMode(): void {
    this.darkMode = !this.darkMode;
    localStorage.setItem('darkMode', String(this.darkMode));
    document.documentElement.classList.toggle('dark-mode', this.darkMode);
  }

  async onLogout(): Promise<void> {
    await this.indexDBService.deleteDataAuthDB();
    this.router.navigate(['/login']);
  }
}
