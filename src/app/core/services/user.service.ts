import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { DpdpUserCreateRequest, ErasureRequest, PortabilityRequest, NomineeCreateRequest } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class UserService {
  private http = inject(HttpClient);
  private base = `${environment.apiBaseUrl}/api/v1/users`;

  list(orgId?: string, page = 1, limit = 20) {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (orgId) params = params.set('org_id', orgId);
    return this.http.get<any>(this.base, { params });
  }

  get(userId: string) {
    return this.http.get<any>(`${this.base}/${userId}`);
  }

  create(body: DpdpUserCreateRequest) {
    return this.http.post<any>(this.base, body);
  }

  getConsents(userId: string, status?: string) {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    return this.http.get<any>(`${this.base}/${userId}/consents`, { params });
  }

  getRights(userId: string) {
    return this.http.get<any>(`${this.base}/${userId}/rights`);
  }

  requestErasure(userId: string, body: ErasureRequest) {
    return this.http.post<any>(`${this.base}/${userId}/rights/erasure`, body);
  }

  requestPortability(userId: string, body: PortabilityRequest) {
    return this.http.post<any>(`${this.base}/${userId}/rights/portability`, body);
  }

  registerNominee(userId: string, body: NomineeCreateRequest) {
    return this.http.post<any>(`${this.base}/${userId}/nominee`, body);
  }
}
