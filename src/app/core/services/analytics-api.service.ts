import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AnalyticsApiService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/api/v1/analytics`;

  getConsentTrend(days = 30, formId?: string) {
    let params = new HttpParams().set('days', days);
    if (formId) params = params.set('form_id', formId);
    return this.http.get<any>(`${this.base}/consent-trend`, { params });
  }

  getSummary(orgId?: string, fromDate?: string, toDate?: string) {
    let params = new HttpParams();
    if (orgId) params = params.set('org_id', orgId);
    if (fromDate) params = params.set('from_date', fromDate);
    if (toDate) params = params.set('to_date', toDate);
    return this.http.get<any>(`${this.base}/summary`, { params });
  }

  getFormsByStatus(orgId?: string) {
    let params = new HttpParams();
    if (orgId) params = params.set('org_id', orgId);
    return this.http.get<any>(`${this.base}/forms-by-status`, { params });
  }

  getTopForms(limit = 5, orgId?: string) {
    let params = new HttpParams().set('limit', limit);
    if (orgId) params = params.set('org_id', orgId);
    return this.http.get<any>(`${this.base}/top-forms`, { params });
  }
}
