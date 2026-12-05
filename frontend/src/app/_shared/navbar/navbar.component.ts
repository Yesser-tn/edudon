import { Component, OnInit, OnDestroy, HostListener, effect, untracked, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { Router } from '@angular/router';
import { AppNotification, NotificationService } from '../../_services/notification.service';
import { IconComponent } from '../icon/icon.component';
import { TranslatePipe } from '../../_i18n/t.pipe';
import { I18nService } from '../../_i18n/i18n.service';
import { LangSwitchComponent } from '../../_i18n/lang-switch.component';
import { timeAgo } from '../../_helpers/time-ago';
import { AuthService } from '../../_services/auth.service';
import { decodeToken } from '../../_helpers/jwt';
import { PwaService } from '../../_services/pwa.service';

@Component({
    selector: 'app-navbar',
    imports: [IconComponent, TranslatePipe, LangSwitchComponent],
    templateUrl: './navbar.component.html',
    styleUrl: './navbar.component.css'
})
export class NavbarComponent implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private notificationService = inject(NotificationService);
  private router = inject(Router);
  i18n = inject(I18nService);
  pwa = inject(PwaService);


  userName = signal('');
  userInitials = signal('');
  userRole = signal('');
  notificationCount = signal(0);
  notifications = signal<AppNotification[]>([]);
  /** Short bell animation when a new notification arrives. */
  ringing = signal(false);
  private lastCount: number | null = null;
  showDropdown = signal(false);
  showUserMenu = signal(false);

  /** Shows the hamburger button (mobile) and tells the layout to open its sidebar. */
  readonly showLang = input(true);
  readonly showMenuButton = input(false);
  /** Current space, so links (profile, notifications) stay inside it. Admin passes nothing. */
  readonly space = input<'admin' | 'donateur' | 'beneficiaire' | 'user' | null>(null);
  readonly menuToggle = output<void>();

  private refreshInterval: any;

  constructor() {
    effect(() => { this.i18n.lang(); untracked(() => this.loadNotifications()); });
    this.authService.authChange$.pipe(takeUntilDestroyed()).subscribe(() => this.loadUser());
  }

  ngOnInit(): void {
    this.loadUser();
    this.refreshInterval = setInterval(() => { if (!document.hidden) this.loadNotifications(); }, 15000);
  }

  ngOnDestroy(): void {
    if (this.refreshInterval) clearInterval(this.refreshInterval);
  }

  loadUser(): void {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const payload: any = decodeToken(token) ?? {};
      const nom    = payload.nom    || '';
      const prenom = payload.prenom || '';
      this.userName.set(`${prenom} ${nom}`.trim());
      this.userInitials.set(`${prenom.charAt(0)}${nom.charAt(0)}`.toUpperCase());

      const role = payload.role || payload.roles?.[0] || payload.authorities?.[0] || '';
      if      (role.includes('ADMIN'))        this.userRole.set('nav.roleAdmin');
      else if (role.includes('DONATEUR'))     this.userRole.set('nav.roleDonor');
      else if (role.includes('BENEFICIAIRE')) this.userRole.set('nav.roleFamily');
      else                                    this.userRole.set('nav.roleUser');
    } catch {
      this.userName.set('Utilisateur');
      this.userInitials.set('U');
    }
  }

  loadNotifications(): void {
    this.notificationService.getCount().subscribe(c => {
      if (this.lastCount !== null && c > this.lastCount) this.ring();
      this.lastCount = c;
      this.notificationCount.set(c);
    });
    this.notificationService.getNotifications().subscribe(n => this.notifications.set(n.slice(0, 6)));
  }

  private ring(): void {
    this.ringing.set(true);
    setTimeout(() => this.ringing.set(false), 1200);
  }

  /** Opening the list no longer marks everything as read: only what you open, or "Tout marquer". */
  toggleDropdown(): void {
    this.showUserMenu.set(false);
    this.showDropdown.update(v => !v);
    if (this.showDropdown()) this.loadNotifications();
  }

  markAllRead(): void {
    this.notificationService.markAllAsRead().subscribe(() => {
      this.notificationCount.set(0);
      this.lastCount = 0;
      this.notifications.update(list => list.map(n => ({ ...n, read: true })));
    });
  }

  meta(n: AppNotification) {
    return this.notificationService.meta(n);
  }

  ago(date: string): string {
    return timeAgo(date);
  }

  open(n: AppNotification): void {
    if (!n.read) {
      this.notificationCount.update(c => Math.max(0, c - 1));
      this.lastCount = this.notificationCount();
      this.notifications.update(list => list.map(x => x.id === n.id ? { ...x, read: true } : x));
    }
    this.showDropdown.set(false);
    this.notificationService.open(n);
  }

  @HostListener('document:click', ['$event'])
  onClickOutside(event: any): void {
    if (!event.target.closest('.nav-notif-wrap')) {
      this.showDropdown.set(false);
    }
    if (!event.target.closest('.nav-user-wrap')) {
      this.showUserMenu.set(false);
    }
  }

  toggleUserMenu(): void {
    this.showDropdown.set(false);
    this.showUserMenu.update(v => !v);
  }

  /** Base URL of the current space, e.g. "/donateur". */
  private get base(): string {
    const fromUrl = this.router.url.split('/')[1]?.split('?')[0];
    const s = this.space() ?? (['admin', 'donateur', 'beneficiaire', 'user'].includes(fromUrl) ? fromUrl : 'user');
    return '/' + s;
  }

  goToNotifications(): void {
    this.router.navigateByUrl(`${this.base}/notifications`);
    this.showDropdown.set(false);
  }

  goToProfile(): void {
    this.showUserMenu.set(false);
    this.router.navigateByUrl(`${this.base}/profile`);
  }

  logout(): void {
    this.authService.logout();
    window.location.href = '/login';
  }
}
