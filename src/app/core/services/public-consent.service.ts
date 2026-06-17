import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { PublicGrantConsentRequest, PublicReconsentRequest, PublicWithdrawConsentRequest } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class PublicConsentService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/v1/public/consents`;

  private apiKeyHeaders(apiKey?: string): { headers?: HttpHeaders } {
    return apiKey ? { headers: new HttpHeaders({ 'X-API-Key': apiKey }) } : {};
  }

  accept(body: PublicGrantConsentRequest, apiKey?: string) {
    return this.http.post<any>(`${this.base}/accept`, body, this.apiKeyHeaders(apiKey));
  }

  reconsent(body: PublicReconsentRequest, apiKey?: string) {
    return this.http.post<any>(`${this.base}/reconsent`, body, this.apiKeyHeaders(apiKey));
  }

  checkStatus(externalUserId: string, formId: string, apiKey?: string) {
    const params = new HttpParams()
      .set('external_user_id', externalUserId)
      .set('form_id', formId);
    return this.http.get<any>(`${this.base}/status`, { params, ...this.apiKeyHeaders(apiKey) });
  }

  withdraw(consentId: string, externalUserId: string, body: PublicWithdrawConsentRequest, apiKey?: string) {
    const params = new HttpParams().set('external_user_id', externalUserId);
    return this.http.post<any>(`${this.base}/${consentId}/withdraw`, body, { params, ...this.apiKeyHeaders(apiKey) });
  }
}
