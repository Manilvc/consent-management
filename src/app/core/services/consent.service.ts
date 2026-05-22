import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  GrantConsentRequest, WithdrawConsentRequest, DeclineConsentRequest, CheckConsentRequest
} from '../models/api.models';
import { unwrapApiData } from '../utils/api-mapper';

@Injectable({ providedIn: 'root' })
export class ConsentService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/api/v1/consents`;

  list(filters: {
    user_id?: string; form_id?: string; version?: string; status?: string;
    from_date?: string; to_date?: string; page?: number; limit?: number;
  } = {}) {
    let params = new HttpParams()
      .set('page', filters.page ?? 1)
      .set('limit', filters.limit ?? 20);
    if (filters.user_id) params = params.set('user_id', filters.user_id);
    if (filters.form_id) params = params.set('form_id', filters.form_id);
    if (filters.version) params = params.set('version', filters.version);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.from_date) params = params.set('from_date', filters.from_date);
    if (filters.to_date) params = params.set('to_date', filters.to_date);
    return this.http.get<unknown>(this.base, { params });
  }

  get(consentId: string) {
    return this.http.get<unknown>(`${this.base}/${consentId}`).pipe(
      map(res => unwrapApiData<Record<string, unknown>>(res))
    );
  }

  grant(body: GrantConsentRequest) {
    return this.http.post<unknown>(this.base, body).pipe(
      map(res => unwrapApiData<Record<string, unknown>>(res))
    );
  }

  withdraw(consentId: string, body: WithdrawConsentRequest) {
    return this.http.post<unknown>(`${this.base}/${consentId}/withdraw`, body).pipe(
      map(res => unwrapApiData<Record<string, unknown>>(res))
    );
  }

  decline(consentId: string, body: DeclineConsentRequest) {
    return this.http.post<unknown>(`${this.base}/${consentId}/decline`, body).pipe(
      map(res => unwrapApiData<Record<string, unknown>>(res))
    );
  }

  check(body: CheckConsentRequest) {
    return this.http.post<unknown>(`${this.base}/check`, body).pipe(
      map(res => unwrapApiData<Record<string, unknown>>(res))
    );
  }

  getReceipt(consentId: string, format: 'json' | 'pdf' = 'json') {
    const params = new HttpParams().set('format', format);
    return this.http.get<unknown>(`${this.base}/${consentId}/receipt`, { params }).pipe(
      map(res => unwrapApiData<Record<string, unknown>>(res))
    );
  }
}
