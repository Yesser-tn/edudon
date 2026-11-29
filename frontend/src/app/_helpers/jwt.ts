/** Minimal, dependency-free helpers to read the (already server-signed) JWT payload. */
export interface JwtPayload {
  sub?: string;
  role?: string;
  nom?: string;
  prenom?: string;
  exp?: number;
}

export function decodeToken(token: string | null): JwtPayload | null {
  if (!token) return null;
  try {
    const part = token.split('.')[1];
    const json = decodeURIComponent(
      atob(part.replace(/-/g, '+').replace(/_/g, '/'))
        .split('')
        .map(c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join('')
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** True when the token is missing, unreadable or past its expiry date. */
export function isTokenExpired(token: string | null): boolean {
  const payload = decodeToken(token);
  if (!payload) return true;
  return !!payload.exp && payload.exp * 1000 <= Date.now();
}

/** Home page of each role, e.g. ADMIN → /admin/dashboard. */
export function homeForRole(role: string | undefined): string {
  switch (role) {
    case 'ADMIN': return '/admin/dashboard';
    case 'DONATEUR': return '/donateur/dashboard';
    case 'BENEFICIAIRE': return '/beneficiaire/dashboard';
    default: return '/user/dashboard';
  }
}
