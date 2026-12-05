import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ResponseModel } from '../../shared/utils/responde.models';
import {
  FiltroTareas,
  GuardarTarea,
  ModoTarea,
  PaginaTareas,
  ResumenTareas,
  TareaDetalle,
  UsuarioAsignable,
} from '../models/tarea.model';

/**
 * Tareas. Dos APIs: /api/mis-tareas (el asignado, sin permiso: solo las suyas) y
 * /api/tareas (quien asigna, submódulo tareas.equipo). La empresa y el usuario
 * salen del token en el backend.
 */
@Injectable({ providedIn: 'root' })
export class TareaService {
  private readonly mias = `${environment.apiUrl}mis-tareas`;
  private readonly gestion = `${environment.apiUrl}tareas`;

  constructor(private readonly http: HttpClient) {}

  // ── El asignado ──

  /** Página de las tareas asignadas al usuario. */
  listarMias(page: number, rows: number, search: string, filtro: FiltroTareas): Observable<ResponseModel<PaginaTareas>> {
    return this.http.post<ResponseModel<PaginaTareas>>(`${this.mias}/page`, this.cuerpo(page, rows, search, filtro));
  }

  /** Conteos del usuario (las suyas y las que le toca revisar). */
  resumen(): Observable<ResponseModel<ResumenTareas>> {
    return this.http.get<ResponseModel<ResumenTareas>>(`${this.mias}/resumen`);
  }

  iniciar(id: number): Observable<ResponseModel<TareaDetalle>> {
    return this.http.post<ResponseModel<TareaDetalle>>(`${this.mias}/${id}/iniciar`, {});
  }

  terminar(id: number, nota: string | null): Observable<ResponseModel<TareaDetalle>> {
    return this.http.post<ResponseModel<TareaDetalle>>(`${this.mias}/${id}/terminar`, { nota });
  }

  // ── Quien asigna ──

  /** Página de la gestión: las que asignó el usuario o todas las de la empresa. */
  listar(
    vista: 'ASIGNADAS' | 'TODAS',
    page: number,
    rows: number,
    search: string,
    filtro: FiltroTareas,
  ): Observable<ResponseModel<PaginaTareas>> {
    return this.http.post<ResponseModel<PaginaTareas>>(
      `${this.gestion}/page`,
      this.cuerpo(page, rows, search, filtro),
      { params: { vista } },
    );
  }

  usuarios(): Observable<ResponseModel<UsuarioAsignable[]>> {
    return this.http.get<ResponseModel<UsuarioAsignable[]>>(`${this.gestion}/usuarios`);
  }

  crear(dto: GuardarTarea): Observable<ResponseModel<TareaDetalle>> {
    return this.http.post<ResponseModel<TareaDetalle>>(this.gestion, dto);
  }

  actualizar(id: number, dto: GuardarTarea): Observable<ResponseModel<TareaDetalle>> {
    return this.http.put<ResponseModel<TareaDetalle>>(`${this.gestion}/${id}`, dto);
  }

  aprobar(id: number, nota: string | null): Observable<ResponseModel<TareaDetalle>> {
    return this.http.post<ResponseModel<TareaDetalle>>(`${this.gestion}/${id}/aprobar`, { nota });
  }

  devolver(id: number, nota: string): Observable<ResponseModel<TareaDetalle>> {
    return this.http.post<ResponseModel<TareaDetalle>>(`${this.gestion}/${id}/rechazar`, { nota });
  }

  cancelar(id: number, nota: string): Observable<ResponseModel<TareaDetalle>> {
    return this.http.post<ResponseModel<TareaDetalle>>(`${this.gestion}/${id}/cancelar`, { nota });
  }

  /** Reabre una tarea hecha o cancelada: vuelve a pendiente y su progreso arranca de cero. */
  reabrir(id: number, nota: string): Observable<ResponseModel<TareaDetalle>> {
    return this.http.post<ResponseModel<TareaDetalle>>(`${this.gestion}/${id}/reabrir`, { nota });
  }

  // ── Los dos lados ──

  obtener(id: number, modo: ModoTarea): Observable<ResponseModel<TareaDetalle>> {
    return this.http.get<ResponseModel<TareaDetalle>>(`${this.base(modo)}/${id}`);
  }

  comentar(id: number, nota: string, modo: ModoTarea): Observable<ResponseModel<TareaDetalle>> {
    return this.http.post<ResponseModel<TareaDetalle>>(`${this.base(modo)}/${id}/notas`, { nota });
  }

  private base(modo: ModoTarea): string {
    return modo === 'GESTION' ? this.gestion : this.mias;
  }

  private cuerpo(page: number, rows: number, search: string, filtro: FiltroTareas) {
    // TODAS es solo del select (un null no se ve elegido): al API va sin estado.
    const params = { ...filtro, estado: filtro.estado === 'TODAS' ? null : filtro.estado };
    return { page, rows, search: search?.trim() || null, params };
  }
}
