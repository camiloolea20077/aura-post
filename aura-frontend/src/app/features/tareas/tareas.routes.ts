import { Routes } from '@angular/router';

/**
 * Tareas (backend: docs/PLAN_TAREAS.md). "Mis tareas" es para cualquier usuario
 * (ítem libre del menú); "Tareas" exige el submódulo tareas.equipo (permisoGuard).
 */
export const TAREAS_ROUTES: Routes = [
  { path: '', redirectTo: 'mis-tareas', pathMatch: 'full' },
  {
    path: 'mis-tareas',
    data: { modo: 'MIAS' },
    loadComponent: () => import('./lista/tareas-lista.component').then((m) => m.TareasListaComponent),
  },
  {
    path: 'asignadas',
    data: { modo: 'GESTION' },
    loadComponent: () => import('./lista/tareas-lista.component').then((m) => m.TareasListaComponent),
  },
];
