import { HttpErrorResponse } from '@angular/common/http';
import { tr } from '../_i18n/i18n.service';

/** What to tell the member after a failed call: the server's message, or a general one. */
export function apiMessage(err: HttpErrorResponse, fallback = 'err.generic'): string {
  if (err.status === 0) return tr('err.server');
  let body = err.error;
  if (typeof body === 'string') {     // calls made with responseType: 'text'
    try { body = JSON.parse(body); } catch { body = null; }
  }
  return body?.message || tr(fallback);
}
