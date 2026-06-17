import { HttpInterceptorFn, HttpRequest, HttpHandlerFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError, BehaviorSubject, switchMap, filter, take, catchError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { TokenResponse } from '../models/api.models';

let isRefreshing = false;
const refreshSubject = new BehaviorSubject<string | null>(null);

export const authInterceptor: HttpInterceptorFn = (req: HttpRequest<unknown>, next: HttpHandlerFn) => {
  const auth = inject(AuthService);
  const token = auth.accessToken();
  const isAuthEndpoint = req.url.includes('/auth/token') || req.url.includes('/auth/refresh') || req.url.includes('/auth/register') || req.url.includes('/auth/bootstrap') || req.url.includes('/v1/public/');

  const authReq = token && !isAuthEndpoint ? addToken(req, token) : req;

  return next(authReq).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || isAuthEndpoint) {
        return throwError(() => err);
      }

      if (!isRefreshing) {
        isRefreshing = true;
        refreshSubject.next(null);
        return auth.refresh().pipe(
          switchMap((res: TokenResponse | never) => {
            isRefreshing = false;
            const newToken = res.access_token;
            refreshSubject.next(newToken);
            return next(addToken(req, newToken));
          }),
          catchError(e => {
            isRefreshing = false;
            auth.logout();
            return throwError(() => e);
          })
        );
      }

      return refreshSubject.pipe(
        filter((t): t is string => t !== null),
        take(1),
        switchMap(t => next(addToken(req, t)))
      );
    })
  );
};

function addToken(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}
