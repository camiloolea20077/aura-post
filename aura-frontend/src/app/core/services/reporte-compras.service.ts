import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ResponseModel } from '../../shared/utils/responde.models';
import { ReporteComprasFiltroDto, ReporteComprasModel } from '../models/reporte-compras.model';

/** Reporte de compras: vive bajo /compras y usa su mismo permiso. */
@Injectable({ providedIn: 'root' })
export class ReporteComprasService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}compras/reporte`;

  /** Compras del rango por documento, proveedor y producto, con sus totales. */
  consultar(filtro: ReporteComprasFiltroDto): Observable<ResponseModel<ReporteComprasModel>> {
    return this.http.post<ResponseModel<ReporteComprasModel>>(`${this.api}/consultar`, filtro);
  }
}
