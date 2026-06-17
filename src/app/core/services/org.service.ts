import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { OrgCreateRequest, OrgUpdateRequest, CreateApiKeyRequest } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class OrgService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/v1/orgs`;

  list(page = 1, limit = 20) {
    const params = new HttpParams().set('page', page).set('limit', limit);
    return this.http.get<any>(this.base, { params });
  }

  get(orgId: string) {
    return this.http.get<any>(`${this.base}/${orgId}`);
  }

  create(body: OrgCreateRequest) {
    return this.http.post<any>(this.base, body);
  }

  update(orgId: string, body: OrgUpdateRequest) {
    return this.http.patch<any>(`${this.base}/${orgId}`, body);
  }

  createApiKey(orgId: string, body: CreateApiKeyRequest) {
    return this.http.post<any>(`${this.base}/${orgId}/api-keys`, body);
  }

  listApiKeys(orgId: string) {
    return this.http.get<any>(`${this.base}/${orgId}/api-keys`);
  }

  revokeApiKey(orgId: string, keyId: string) {
    return this.http.delete<any>(`${this.base}/${orgId}/api-keys/${keyId}`);
  }
}
