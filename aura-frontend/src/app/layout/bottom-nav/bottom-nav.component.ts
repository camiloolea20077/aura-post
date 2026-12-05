import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { StateStore } from '../../core/store/state';

interface AccesoInferior {
  codigo: string;
  label: string;
  icon: string;
  route: string;
}

/**
 * Accesos fijos de la barra inferior en el teléfono, en orden de prioridad.
 * Solo se ven los que el perfil tiene en el menú (ya filtrado por permisos).
 */
const ACCESOS: AccesoInferior[] = [
  {
    codigo: 'principal.dashboard',
    label: 'Inicio',
    icon: 'pi pi-home',
    route: '/dashboard',
  },
  {
    codigo: 'principal.punto-de-venta',
    label: 'POS',
    icon: 'pi pi-shopping-cart',
    route: '/pos',
  },
  {
    codigo: 'principal.documentos',
    label: 'Documentos',
    icon: 'pi pi-folder-open',
    route: '/documentos',
  },
  {
    codigo: 'servicio-tecnico.ordenes',
    label: 'Servicio',
    icon: 'pi pi-wrench',
    route: '/servicio-tecnico/ordenes',
  },
];

const MAX_ACCESOS = 4;

/** Barra de navegación inferior (solo teléfono), como en una app. */
@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  templateUrl: './bottom-nav.component.html',
  styleUrls: ['./bottom-nav.component.scss'],
})
export class BottomNavComponent {
  public readonly state = inject(StateStore);

  readonly accesos = computed<AccesoInferior[]>(() => {
    const permitidos = new Set<string>();
    for (const g of this.state.menuGroups()) {
      for (const i of [
        ...g.items,
        ...(g.subgroups ?? []).flatMap((sg) => sg.items),
      ]) {
        if (i.codigo) permitidos.add(i.codigo);
      }
    }
    return ACCESOS.filter((a) => permitidos.has(a.codigo)).slice(
      0,
      MAX_ACCESOS,
    );
  });

  abrirMenu(): void {
    this.state.abrirMenuMovil();
  }
}
