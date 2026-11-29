import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { decodeToken, homeForRole, isTokenExpired } from '../_helpers/jwt';

/** Which role may open each top-level space ('user' is open to every logged-in user). */
const SPACE_ROLES: Record<string, string> = {
  admin: 'ADMIN',
  donateur: 'DONATEUR',
  beneficiaire: 'BENEFICIAIRE'
};

export const authGuard: CanActivateFn = (_route, state) => {
  const router = inject(Router);
  const token = localStorage.getItem('token');

  if (!token || isTokenExpired(token)) {
    localStorage.removeItem('token');
    return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  }

  const role = decodeToken(token)?.role;
  const space = state.url.split('/')[1]?.split('?')[0];
  const required = SPACE_ROLES[space];

  if (required && role !== required) {
    return router.parseUrl(homeForRole(role));
  }
  return true;
};
