import { Component, computed, effect, untracked, inject, signal } from '@angular/core';

import { AppNotification, NotificationService } from '../../_services/notification.service';
import { IconComponent } from '../../_shared/icon/icon.component';
import { timeAgo } from '../../_helpers/time-ago';
import { TranslatePipe } from '../../_i18n/t.pipe';
import { I18nService } from '../../_i18n/i18n.service';

interface Group { label: string; items: AppNotification[]; }

/** Notification centre: filters, day groups, open / mark read / delete. */
@Component({
    selector: 'app-notifications',
    imports: [IconComponent, TranslatePipe],
    templateUrl: './notifications.component.html',
    styleUrl: './notifications.component.css'
})
export class NotificationsComponent {
  private notificationService = inject(NotificationService);
  i18n = inject(I18nService);

  notifications = signal<AppNotification[]>([]);
  filter = signal<'all' | 'unread'>('all');
  loading = signal(true);

  constructor() {
    // The server words notifications: ask again when the language changes.
    effect(() => { this.i18n.lang(); untracked(() => this.load()); });
  }

  private load(): void {
    this.notificationService.getNotifications().subscribe({
      next: n => { this.notifications.set(n); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  unreadCount = computed(() => this.notifications().filter(n => !n.read).length);

  /** Today, yesterday, this week, earlier: newest first. */
  groups = computed<Group[]>(() => {
    const list = this.filter() === 'unread' ? this.notifications().filter(n => !n.read) : this.notifications();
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
  });

  meta(n: AppNotification) {
    return this.notificationService.meta(n);
  }

  ago(date: string): string {
    return timeAgo(date);
  }

  open(n: AppNotification): void {
    if (!n.read) this.setRead(n.id, true);
    this.notificationService.open(n);
  }

  markRead(n: AppNotification, event: Event): void {
    event.stopPropagation();
    if (n.read) return;
    this.setRead(n.id, true);
    this.notificationService.markRead(n.id).subscribe({ error: () => this.setRead(n.id, false) });
  }

  markAllRead(): void {
    this.notificationService.markAllAsRead().subscribe(() => {
      this.notifications.update(list => list.map(n => ({ ...n, read: true })));
    });
  }

  delete(n: AppNotification, event: Event): void {
    event.stopPropagation();
    const before = this.notifications();
    this.notifications.set(this.notifications().filter(x => x.id !== n.id));
    this.notificationService.deleteNotification(n.id).subscribe({ error: () => this.notifications.set(before) });
  }

  private setRead(id: number, read: boolean): void {
    this.notifications.update(list => list.map(n => n.id === id ? { ...n, read } : n));
  }

  trackById(_: number, n: AppNotification): number {
    return n.id;
  }
}
