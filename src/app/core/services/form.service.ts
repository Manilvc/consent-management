import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CreateFormRequest, UpdateFormRequest, DeactivateFormRequest } from '../models/api.models';
import { unwrapApiData } from '../utils/api-mapper';

@Injectable({ providedIn: 'root' })
export class FormService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/v1/forms`;

  list(filters: { status?: string; owner?: string; q?: string; sort_by?: string; page?: number; limit?: number } = {}) {
    let params = new HttpParams()
      .set('sort_by', filters.sort_by ?? 'created_at')
      .set('page', filters.page ?? 1)
      .set('limit', filters.limit ?? 20);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.owner) params = params.set('owner', filters.owner);
    if (filters.q) params = params.set('q', filters.q);
    return this.http.get<any>(this.base, { params });
  }

  get(formId: string) {
    return this.http.get<any>(`${this.base}/${formId}`);
  }

  create(body: CreateFormRequest) {
    return this.http.post<unknown>(this.base, body).pipe(
      map(res => unwrapApiData<Record<string, unknown>>(res))
    );
  }

  update(formId: string, body: UpdateFormRequest) {
    return this.http.patch<any>(`${this.base}/${formId}`, body);
  }

  delete(formId: string) {
    return this.http.delete<any>(`${this.base}/${formId}`);
  }

  activate(formId: string) {
    return this.http.post<any>(`${this.base}/${formId}/activate`, {});
  }

  deactivate(formId: string, body: DeactivateFormRequest) {
    return this.http.post<any>(`${this.base}/${formId}/deactivate`, body);
  }

  getPublishedByOrg(orgId: string) {
    return this.http.get<any>(`${this.base}/org/${orgId}/published`);
  }

  getLatestPublishedByOrg(orgId: string) {
    return this.http.get<any>(`${this.base}/org/${orgId}/latest-published`);
  }
}
