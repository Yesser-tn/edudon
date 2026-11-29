import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { currentLang } from '../_i18n/i18n.service';
import { catchError, throwError } from 'rxjs';

/**
 * Adds the JWT to API calls and, when the server says the session is no longer
 * valid (401), clears it and sends the user back to the login page.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const isAuthCall = req.url.includes('/auth/');
  const token = localStorage.getItem('token');

  // The server words its messages and notifications in the language on screen.
  const language = { 'Accept-Language': currentLang() };
  const request = req.clone({
    setHeaders: token && !isAuthCall ? { ...language, Authorization: `Bearer ${token}` } : language
  });

  return next(request).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && !isAuthCall && localStorage.getItem('token')) {
        localStorage.removeItem('token');
        router.navigate(['/login'], { queryParams: { expired: 1 } });
      }
      return throwError(() => err);
    })
  );
};
