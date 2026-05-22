import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { map, tap, catchError, EMPTY } from 'rxjs';
import { environment } from '../../../environments/environment';
import { TokenRequest, TokenResponse, RefreshRequest, RevokeRequest, IntrospectRequest, RegisterRequest, BootstrapRequest } from '../models/api.models';
import { unwrapApiData } from '../utils/api-mapper';
import { getUserUuidFromToken, parseJwtClaims, type JwtClaims } from '../utils/jwt.util';

export type AuthUser = JwtClaims & { userUuid: string; orgId: string | null };

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private base = environment.apiBaseUrl;

  private readonly ACCESS_KEY = 'dpdp_access_token';
  private readonly REFRESH_KEY = 'dpdp_refresh_token';

  readonly accessToken = signal<string | null>(localStorage.getItem(this.ACCESS_KEY));
  readonly isAuthenticated = computed(() => !!this.accessToken());
  readonly currentUser = computed<AuthUser | null>(() => {
    const claims = parseJwtClaims(this.accessToken());
    if (!claims) return null;
    return { ...claims, userUuid: claims.sub, orgId: claims.org_id };
  });

  /** User UUID from JWT `sub` — path param for GET /api/v1/users/{user_uuid}. */
  getUserUuid(): string | null {
    return getUserUuidFromToken(this.accessToken());
  }

  login(username: string, password: string) {
    const body: TokenRequest = { grant_type: 'password', username, password };
    return this.http.post<unknown>(`${this.base}/api/v1/auth/token`, body).pipe(
      map(res => unwrapApiData<TokenResponse>(res)),
      tap(res => this.storeTokens(res))
    );
  }

  register(body: RegisterRequest) {
    return this.http.post(`${this.base}/api/v1/auth/register`, body);
  }

  bootstrap(body: BootstrapRequest) {
    return this.http.post(`${this.base}/api/v1/auth/bootstrap`, body);
  }

  refresh() {
    const refresh_token = localStorage.getItem(this.REFRESH_KEY);
    if (!refresh_token) return EMPTY;
    const body: RefreshRequest = { refresh_token };
    return this.http.post<unknown>(`${this.base}/api/v1/auth/refresh`, body).pipe(
      map(res => unwrapApiData<TokenResponse>(res)),
      tap(res => this.storeTokens(res)),
      catchError(() => { this.logout(); return EMPTY; })
    );
  }

  revoke() {
    const token = localStorage.getItem(this.ACCESS_KEY);
    if (!token) return EMPTY;
    const body: RevokeRequest = { token };
    return this.http.post(`${this.base}/api/v1/auth/revoke`, body);
  }

  introspect(token: string) {
    const body: IntrospectRequest = { token };
    return this.http.post(`${this.base}/api/v1/auth/introspect`, body);
  }

  listRoles() {
    return this.http.get(`${this.base}/api/v1/auth/roles`);
  }

  logout() {
    localStorage.removeItem(this.ACCESS_KEY);
    localStorage.removeItem(this.REFRESH_KEY);
    this.accessToken.set(null);
    this.router.navigate(['/login']);
  }

  private storeTokens(res: TokenResponse) {
    if (!res?.access_token) return;
    localStorage.setItem(this.ACCESS_KEY, res.access_token);
    localStorage.setItem(this.REFRESH_KEY, res.refresh_token);
    this.accessToken.set(res.access_token);
  }
}
