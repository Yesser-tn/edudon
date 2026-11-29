import { Component, OnInit, OnDestroy, HostListener, Input, Output, EventEmitter, effect, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AppNotification, NotificationService } from '../../_services/notification.service';
import { IconComponent } from '../icon/icon.component';
import { TranslatePipe } from '../../_i18n/t.pipe';
import { I18nService } from '../../_i18n/i18n.service';
import { LangSwitchComponent } from '../../_i18n/lang-switch.component';
import { timeAgo } from '../../_helpers/time-ago';
import { AuthService } from '../../_services/auth.service';
import { decodeToken } from '../../_helpers/jwt';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, IconComponent, TranslatePipe, LangSwitchComponent],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css'
})
export class NavbarComponent implements OnInit, OnDestroy {

  userName = '';
  userInitials = '';
  userRole = '';
  notificationCount = 0;
  notifications: AppNotification[] = [];
  /** Short bell animation when a new notification arrives. */
  ringing = false;
  private lastCount: number | null = null;
  showDropdown = false;
  showUserMenu = false;

  /** Shows the hamburger button (mobile) and tells the layout to open its sidebar. */
  @Input() showLang = true;
  @Input() showMenuButton = false;
  /** Current space, so links (profile, notifications) stay inside it. Admin passes nothing. */
  @Input() space: 'admin' | 'donateur' | 'beneficiaire' | 'user' | null = null;
  @Output() menuToggle = new EventEmitter<void>();

  private refreshInterval: any;
  private userSub?: { unsubscribe(): void };

  constructor(
    private authService: AuthService,
    private notificationService: NotificationService,
    private router: Router,
    public i18n: I18nService
  ) {
    effect(() => { this.i18n.lang(); untracked(() => this.loadNotifications()); });
 }

  ngOnInit(): void {
    this.loadUser();
    this.userSub = this.authService.authChange$.subscribe(() => this.loadUser());
    this.refreshInterval = setInterval(() => { if (!document.hidden) this.loadNotifications(); }, 15000);
  }

  ngOnDestroy(): void {
    this.userSub?.unsubscribe();
    if (this.refreshInterval) clearInterval(this.refreshInterval);
  }

  loadUser(): void {
    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const payload: any = decodeToken(token) ?? {};
      const nom    = payload.nom    || '';
      const prenom = payload.prenom || '';
      this.userName     = `${prenom} ${nom}`.trim();
      this.userInitials = `${prenom.charAt(0)}${nom.charAt(0)}`.toUpperCase();

      const role = payload.role || payload.roles?.[0] || payload.authorities?.[0] || '';
      if      (role.includes('ADMIN'))        this.userRole = 'nav.roleAdmin';
      else if (role.includes('DONATEUR'))     this.userRole = 'nav.roleDonor';
      else if (role.includes('BENEFICIAIRE')) this.userRole = 'nav.roleFamily';
      else                                    this.userRole = 'nav.roleUser';
    } catch {
      this.userName     = 'Utilisateur';
      this.userInitials = 'U';
    }
  }

  loadNotifications(): void {
    this.notificationService.getCount().subscribe(c => {
      if (this.lastCount !== null && c > this.lastCount) this.ring();
      this.lastCount = c;
      this.notificationCount = c;
    });
    this.notificationService.getNotifications().subscribe(n => this.notifications = n.slice(0, 6));
  }

  private ring(): void {
    this.ringing = true;
    setTimeout(() => this.ringing = false, 1200);
  }

  /** Opening the list no longer marks everything as read: only what you open, or "Tout marquer". */
  toggleDropdown(): void {
    this.showUserMenu = false;
    this.showDropdown = !this.showDropdown;
    if (this.showDropdown) this.loadNotifications();
  }

  markAllRead(): void {
    this.notificationService.markAllAsRead().subscribe(() => {
      this.notificationCount = 0;
      this.lastCount = 0;
      this.notifications = this.notifications.map(n => ({ ...n, read: true }));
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
      this.notificationCount = Math.max(0, this.notificationCount - 1);
      this.lastCount = this.notificationCount;
    }
    this.showDropdown = false;
    this.notificationService.open(n);
  }

  @HostListener('document:click', ['$event'])
  onClickOutside(event: any): void {
    if (!event.target.closest('.nav-notif-wrap')) {
      this.showDropdown = false;
    }
    if (!event.target.closest('.nav-user-wrap')) {
      this.showUserMenu = false;
    }
  }

  toggleUserMenu(): void {
    this.showDropdown = false;
    this.showUserMenu = !this.showUserMenu;
  }

  /** Base URL of the current space, e.g. "/donateur". */
  private get base(): string {
    const fromUrl = this.router.url.split('/')[1]?.split('?')[0];
    const s = this.space ?? (['admin', 'donateur', 'beneficiaire', 'user'].includes(fromUrl) ? fromUrl : 'user');
    return '/' + s;
  }

  goToNotifications(): void {
    this.router.navigateByUrl(`${this.base}/notifications`);
    this.showDropdown = false;
  }

  goToProfile(): void {
    this.showUserMenu = false;
    this.router.navigateByUrl(`${this.base}/profile`);
  }

  logout(): void {
    this.authService.logout();
    window.location.href = '/login';
  }
}
