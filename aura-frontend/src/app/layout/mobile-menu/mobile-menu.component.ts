import {
  Component,
  ChangeDetectionStrategy,
  EventEmitter,
  Input,
  Output,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { StateStore } from '../../core/store/state';

/**
 * Menú completo en el teléfono: panel que entra por la derecha. Lo abren el
 * avatar del topbar y "Menú" de la barra inferior (StateStore.menuMovilAbierto).
 * El topbar proyecta adentro la sede y los accesos del usuario.
 */
@Component({
  selector: 'app-mobile-menu',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule, ConfirmDialogModule],
  providers: [ConfirmationService],
  templateUrl: './mobile-menu.component.html',
  styleUrls: ['./mobile-menu.component.scss'],
})
export class MobileMenuComponent {
  @Input() userName = '';
  @Input() empresaNombre = '';
  @Output() logout = new EventEmitter<void>();

  public readonly stateStore = inject(StateStore);
  private readonly confirmationService = inject(ConfirmationService);

  public expandedGroups = new Set<string>();

  get open(): boolean {
    return this.stateStore.menuMovilAbierto();
  }

  close(): void {
    this.stateStore.cerrarMenuMovil();
  }

  toggleGroup(label: string): void {
    const next = new Set(this.expandedGroups);
    if (next.has(label)) next.delete(label);
    else next.add(label);
    this.expandedGroups = next;
  }

  isGroupExpanded(label: string): boolean {
    return this.expandedGroups.has(label);
  }

  confirmLogout(): void {
    this.confirmationService.confirm({
      message: '¿Estás seguro de que deseas cerrar sesión?',
      header: 'Cerrar sesión',
      icon: 'pi pi-sign-out',
      acceptLabel: 'Sí, cerrar sesión',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.close();
        this.logout.emit();
      },
    });
  }
}
