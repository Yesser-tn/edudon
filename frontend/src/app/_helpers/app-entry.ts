import { inject } from '@angular/core';
import { RedirectFunction, Router } from '@angular/router';
import { decodeToken, homeForRole, isTokenExpired } from './jwt';

/**
 * Where the installed app opens (manifest start_url and its shortcuts):
 * straight into the member's own space instead of the public welcome page.
 *   /app                    → the member's dashboard (or the login page)
 *   /app?go=messages        → their conversations
 *   /app?go=notifications   → their notifications
 */
export const appEntry: RedirectFunction = ({ queryParams }) => {
  const router = inject(Router);
  const token = localStorage.getItem('token');
  if (!token || isTokenExpired(token)) return router.createUrlTree(['/login']);

  const home = homeForRole(decodeToken(token)?.role);
  const space = home.split('/')[1];
  switch (queryParams['go']) {
    case 'messages':
      // Only donors and beneficiaries have conversations.
      return router.parseUrl(space === 'donateur' || space === 'beneficiaire' ? `/${space}/messages` : home);
    case 'notifications':
      return router.parseUrl(`/${space}/notifications`);
    default:
      return router.parseUrl(home);
  }
};
