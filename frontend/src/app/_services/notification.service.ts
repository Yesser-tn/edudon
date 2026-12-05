import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../environments/environment';
import { AuthService } from './auth.service';
import { decodeToken } from '../_helpers/jwt';
import { tr } from '../_i18n/i18n.service';

export type NotificationType =
  'DEMANDE' | 'ACCEPTEE' | 'REFUSEE' | 'REMISE' | 'MERCI' | 'MATCH' | 'DISPONIBILITE' | 'MODERATION' | 'INFO';

export interface AppNotification {
  id: number;
  message: string;
  read: boolean;
  createdAt: string;
  type: NotificationType;
  lien: string | null;
}

/** Icon, colours and short label for each kind of notification. */
export const NOTIF_META: Record<NotificationType, { icon: string; color: string; bg: string; label: string }> = {
  DEMANDE:       { icon: 'inbox',     color: '#b45309', bg: '#fff7ed', label: 'Nouvelle demande' },
  ACCEPTEE:      { icon: 'handshake', color: '#15803d', bg: '#ecfdf3', label: 'Demande acceptée' },
  REFUSEE:       { icon: 'info',      color: '#64748b', bg: '#f1f5f9', label: 'Demande clôturée' },
  REMISE:        { icon: 'check',     color: '#0f766e', bg: '#ecfeff', label: 'Remise' },
  MERCI:         { icon: 'heart',     color: '#db2777', bg: '#fdf2f8', label: 'Remerciement' },
  MATCH:         { icon: 'search',    color: '#1d4ed8', bg: '#eff6ff', label: 'Article pour vous' },
  DISPONIBILITE: { icon: 'clock',     color: '#a16207', bg: '#fefce8', label: 'À confirmer' },
  MODERATION:    { icon: 'alert',     color: '#b91c1c', bg: '#fef2f2', label: 'Modération' },
  INFO:          { icon: 'bell',      color: '#475569', bg: '#f1f5f9', label: 'Information' }
};

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private authService = inject(AuthService);


  private api = `${environment.apiUrl}/notifications`;

  getNotifications() {
    return this.http.get<AppNotification[]>(this.api);
  }

  getCount() {
    return this.http.get<number>(`${this.api}/count`);
  }

  markAllAsRead() {
    return this.http.put(`${this.api}/mark-all-read`, {});
  }

  markRead(id: number) {
    return this.http.put(`${this.api}/${id}/read`, {});
  }

  deleteNotification(id: number) {
    return this.http.delete(`${this.api}/${id}`);
  }

  meta(n: Pick<AppNotification, 'type'>) {
    const m = NOTIF_META[n.type] ?? NOTIF_META.INFO;
    return { ...m, label: tr('notif.type.' + (NOTIF_META[n.type] ? n.type : 'INFO')) };
  }

  /**
   * Opens what a notification is about. Links point into the donor or beneficiary space;
   * if the member is currently in the other one, switch first (same as the
   * "Je donne / Je reçois" toggle) so the route guard lets them in.
   */
  async open(n: AppNotification): Promise<void> {
    if (!n.read) {
      n.read = true;
      this.markRead(n.id).subscribe({ error: () => {} });
    }
    if (!n.lien) return;
    const target = n.lien.split('/')[1];   // "donateur" | "beneficiaire"
    const role = decodeToken(localStorage.getItem('token'))?.role;
    const needed = target === 'donateur' ? 'DONATEUR' : target === 'beneficiaire' ? 'BENEFICIAIRE' : null;
    if (needed && role !== needed && role !== 'ADMIN') {
      try {
        const res = await firstValueFrom(this.http.post<{ token: string }>(
          `${environment.apiUrl}/users/devenir-${target}`, {}));
        localStorage.setItem('token', res.token);
        this.authService.notifyAuthChange();
      } catch {
        return;   // stay where we are; the error interceptor handles a lost session
      }
    }
    await this.router.navigateByUrl(n.lien);
  }
}
