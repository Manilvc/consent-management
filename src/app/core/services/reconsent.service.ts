import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { ReconsentNotifyRequest, BulkRevokeRequest } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ReconsentService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/api/v1/reconsent`;

  getPending(formId?: string, page = 1, limit = 20) {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (formId) params = params.set('form_id', formId);
    return this.http.get<any>(`${this.base}/pending`, { params });
  }

  notify(body: ReconsentNotifyRequest) {
    return this.http.post<any>(`${this.base}/notify`, body);
  }

  bulkRevoke(body: BulkRevokeRequest) {
    return this.http.post<any>(`${this.base}/bulk-revoke`, body);
  }

  getJobStatus(jobId: string) {
    return this.http.get<any>(`${this.base}/jobs/${jobId}`);
  }
}
