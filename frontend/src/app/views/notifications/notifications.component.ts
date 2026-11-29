import { Component, effect, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AppNotification, NotificationService } from '../../_services/notification.service';
import { IconComponent } from '../../_shared/icon/icon.component';
import { timeAgo } from '../../_helpers/time-ago';
import { TranslatePipe } from '../../_i18n/t.pipe';
import { I18nService } from '../../_i18n/i18n.service';

interface Group { label: string; items: AppNotification[]; }

/** Notification centre: filters, day groups, open / mark read / delete. */
@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, IconComponent, TranslatePipe],
  templateUrl: './notifications.component.html',
  styleUrl: './notifications.component.css'
})
export class NotificationsComponent {
  notifications: AppNotification[] = [];
  filter: 'all' | 'unread' = 'all';
  loading = true;

  constructor(private notificationService: NotificationService, public i18n: I18nService) {
    // The server words notifications: ask again when the language changes.
    effect(() => { this.i18n.lang(); untracked(() => this.load()); });
  }

  private load(): void {
    this.notificationService.getNotifications().subscribe({
      next: n => { this.notifications = n; this.loading = false; },
      error: () => this.loading = false
    });
  }

  get unreadCount(): number {
    return this.notifications.filter(n => !n.read).length;
  }

  /** Today, yesterday, this week, earlier: newest first. */
  get groups(): Group[] {
    const list = this.filter === 'unread' ? this.notifications.filter(n => !n.read) : this.notifications;
    const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
    const day = 86_400_000;
    const buckets: Group[] = [
      { label: 'time.today', items: [] }, { label: 'time.yesterdayCap', items: [] },
      { label: 'time.thisWeek', items: [] }, { label: 'time.older', items: [] }
    ];
    for (const n of list) {
      const t = new Date(n.createdAt).getTime();
      const i = t >= startOfToday.getTime() ? 0 : t >= startOfToday.getTime() - day ? 1
        : t >= startOfToday.getTime() - 6 * day ? 2 : 3;
      buckets[i].items.push(n);
    }
    return buckets.filter(g => g.items.length > 0);
  }

  meta(n: AppNotification) {
    return this.notificationService.meta(n);
  }

  ago(date: string): string {
    return timeAgo(date);
  }

  open(n: AppNotification): void {
    this.notificationService.open(n);
  }

  markRead(n: AppNotification, event: Event): void {
    event.stopPropagation();
    if (n.read) return;
    n.read = true;
    this.notificationService.markRead(n.id).subscribe({ error: () => n.read = false });
  }

  markAllRead(): void {
    this.notificationService.markAllAsRead().subscribe(() => {
      this.notifications = this.notifications.map(n => ({ ...n, read: true }));
    });
  }

  delete(n: AppNotification, event: Event): void {
    event.stopPropagation();
    const before = this.notifications;
    this.notifications = this.notifications.filter(x => x.id !== n.id);
    this.notificationService.deleteNotification(n.id).subscribe({ error: () => this.notifications = before });
  }

  trackById(_: number, n: AppNotification): number {
    return n.id;
  }
}
