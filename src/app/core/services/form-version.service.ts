import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CreateVersionRequest, UpdateVersionRequest, SubmitVersionRequest, PublishVersionRequest, RollbackVersionRequest } from '../models/api.models';
import { unwrapApiData } from '../utils/api-mapper';

@Injectable({ providedIn: 'root' })
export class FormVersionService {
  private http = inject(HttpClient);
  private base = environment.apiBaseUrl;

  list(formId: string) {
    return this.http.get<any>(`${this.base}/api/v1/forms/${formId}/versions`);
  }

  create(formId: string, body: CreateVersionRequest) {
    return this.http.post<unknown>(`${this.base}/api/v1/forms/${formId}/versions`, body).pipe(
      map(res => unwrapApiData<Record<string, unknown>>(res))
    );
  }

  update(formId: string, version: string, body: UpdateVersionRequest) {
    return this.http.patch<any>(`${this.base}/api/v1/forms/${formId}/versions/${version}`, body);
  }

  submit(formId: string, version: string, body: SubmitVersionRequest) {
    return this.http.post<unknown>(`${this.base}/api/v1/forms/${formId}/versions/${version}/submit`, body).pipe(
      map(res => unwrapApiData<Record<string, unknown>>(res))
    );
  }

  publish(formId: string, version: string, body: PublishVersionRequest) {
    return this.http.post<unknown>(`${this.base}/api/v1/forms/${formId}/versions/${version}/publish`, body).pipe(
      map(res => unwrapApiData<Record<string, unknown>>(res))
    );
  }

  rollback(formId: string, version: string, body: RollbackVersionRequest) {
    return this.http.post<any>(`${this.base}/api/v1/forms/${formId}/versions/${version}/rollback`, body);
  }

  diff(formId: string, fromVersion: string, toVersion: string) {
    const params = new HttpParams().set('from_version', fromVersion).set('to_version', toVersion);
    return this.http.get<any>(`${this.base}/api/v1/forms/${formId}/versions/diff`, { params });
  }
}
