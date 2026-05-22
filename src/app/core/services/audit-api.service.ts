import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { AuditExportRequest } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class AuditApiService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/api/v1/audit`;

  list(filters: { actor_type?: string; action?: string; form_id?: string; user_id?: string; from_date?: string; to_date?: string; page?: number; limit?: number } = {}) {
    let params = new HttpParams()
      .set('page', filters.page ?? 1)
      .set('limit', filters.limit ?? 100);
    if (filters.actor_type) params = params.set('actor_type', filters.actor_type);
    if (filters.action) params = params.set('action', filters.action);
    if (filters.form_id) params = params.set('form_id', filters.form_id);
    if (filters.user_id) params = params.set('user_id', filters.user_id);
    if (filters.from_date) params = params.set('from_date', filters.from_date);
    if (filters.to_date) params = params.set('to_date', filters.to_date);
    return this.http.get<any>(this.base, { params });
  }

  get(auditId: string) {
    return this.http.get<any>(`${this.base}/${auditId}`);
  }

  startExport(body: AuditExportRequest) {
    return this.http.post<any>(`${this.base}/export`, body);
  }

  getExportStatus(jobId: string) {
    return this.http.get<any>(`${this.base}/export/${jobId}`);
  }
}
