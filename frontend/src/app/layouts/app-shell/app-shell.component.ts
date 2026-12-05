import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ToastrService } from 'ngx-toastr';

import { NavbarComponent } from '../../_shared/navbar/navbar.component';
import { AuthService } from '../../_services/auth.service';
import { DemandeService } from '../../_services/demande.service';
import { ChatService } from '../../_services/chat.service';
import { decodeToken } from '../../_helpers/jwt';
import { environment } from '../../environments/environment';

export type Space = 'donateur' | 'beneficiaire' | 'user';

interface MenuItem {
  label: string;
  path: string;
  icon: string;          // SVG path data (24x24, stroke)
  badge?: () => number;
  hint?: string;
}

/**
 * One layout for every non-admin space. The menu changes with the space, and the
 * "Je donne / Je reçois" switch at the top makes moving between them a single click.
 */
import { IconComponent } from '../../_shared/icon/icon.component';
import { TranslatePipe } from '../../_i18n/t.pipe';
import { I18nService } from '../../_i18n/i18n.service';

@Component({
    selector: 'app-shell',
    imports: [RouterOutlet, RouterLink, RouterLinkActive, NavbarComponent, IconComponent, TranslatePipe],
    templateUrl: './app-shell.component.html',
    styleUrl: './app-shell.component.css'
})
export class AppShellComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private i18n = inject(I18nService);
  private demandeService = inject(DemandeService);
  private chatService = inject(ChatService);
  private toastr = inject(ToastrService);


  space = signal<Space>('user');
  userName = signal('');
  userInitials = signal('');
  pendingCount = signal(0);
  unreadMessages = signal(0);
  private badgeTimer?: ReturnType<typeof setInterval>;
  sidebarOpen = signal(false);   // mobile only
  switching = signal(false);

  private destroyRef = inject(DestroyRef);

  private readonly icons = {
    home: 'M3 12l2-2 7-7 7 7 2 2M5 10v10a1 1 0 001 1h3m10-11v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
    plus: 'M12 4v16m8-8H4',
    box: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4',
    inbox: 'M20 13V7a2 2 0 00-2-2H6a2 2 0 00-2 2v6m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-4l-2 3h-4l-2-3H4',
    heart: 'M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z',
    chat: 'M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.86 9.86 0 01-4-.8L3 20l1.2-3.2A7.96 7.96 0 013 12c0-4.418 4.03-8 9-8s9 3.582 9 8z',
    search: 'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z',
    list: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4',
    pencil: 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z',
    bell: 'M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0',
    user: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z'
  };

  readonly menus: Record<Space, MenuItem[]> = {
    donateur: [
      { label: 'menu.dashboard', path: 'dashboard', icon: this.icons.home },
      { label: 'menu.publish', path: 'ajouter-don', icon: this.icons.plus },
      { label: 'menu.myDons', path: 'mes-dons', icon: this.icons.box },
      { label: 'menu.received', path: 'demandes-recues', icon: this.icons.inbox, badge: () => this.pendingCount() },
      { label: 'menu.needs', path: 'besoins', icon: this.icons.heart },
      { label: 'menu.messages', path: 'messages', icon: this.icons.chat, badge: () => this.unreadMessages() }
    ],
    beneficiaire: [
      { label: 'menu.dashboard', path: 'dashboard', icon: this.icons.home },
      { label: 'menu.find', path: 'parcourir', icon: this.icons.search },
      { label: 'menu.myRequests', path: 'mes-demandes', icon: this.icons.list },
      { label: 'menu.expressNeed', path: 'creer-demande', icon: this.icons.pencil, hint: 'menu.expressNeedHint' },
      { label: 'menu.messages', path: 'messages', icon: this.icons.chat, badge: () => this.unreadMessages() }
    ],
    user: [
      { label: 'menu.home', path: 'dashboard', icon: this.icons.home }
    ]
  };

  readonly accountMenu: MenuItem[] = [
    { label: 'menu.notifications', path: 'notifications', icon: this.icons.bell },
    { label: 'menu.profile', path: 'profile', icon: this.icons.user }
  ];

  ngOnInit(): void {
    this.space.set((this.route.snapshot.data['space'] as Space) ?? 'user');
    this.showUser();
    this.authService.authChange$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.showUser());

    this.refreshBadges();
    // New messages should show up even if the person stays on one screen.
    this.badgeTimer = setInterval(() => { if (!document.hidden) this.refreshBadges(); }, 30_000);
    this.destroyRef.onDestroy(() => clearInterval(this.badgeTimer));
    // Close the mobile menu and refresh counters after every navigation.
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.sidebarOpen.set(false);
      this.refreshBadges();
    });
  }

  private showUser(): void {
    const payload = decodeToken(localStorage.getItem('token'));
    const nom = payload?.nom ?? '';
    const prenom = payload?.prenom ?? '';
    this.userName.set(`${prenom} ${nom}`.trim());
    this.userInitials.set((prenom.charAt(0) + nom.charAt(0)).toUpperCase());
  }

  items = computed<MenuItem[]>(() => this.menus[this.space()]);

  /** Translation key of the current space's name. */
  spaceLabel = computed(() =>
    this.space() === 'donateur' ? 'menu.donorSpace' : this.space() === 'beneficiaire' ? 'menu.familySpace' : 'menu.welcome');

  link(path: string): string {
    return `/${this.space()}/${path}`;
  }

  /** One click to move between giving and receiving (the role is stored server-side). */
  switchTo(target: 'donateur' | 'beneficiaire'): void {
    if (this.switching()) return;
    if (target === this.space()) return;
    this.switching.set(true);
    const endpoint = target === 'donateur' ? 'devenir-donateur' : 'devenir-beneficiaire';
    this.http.post<{ token: string }>(`${environment.apiUrl}/users/${endpoint}`, {}).subscribe({
      next: (res) => {
        localStorage.setItem('token', res.token);
        this.authService.notifyAuthChange();
        this.switching.set(false);
        // No pop-up: the highlighted switch and the new menu already show where you are.
        this.router.navigateByUrl(`/${target}/dashboard`);
      },
      error: (err) => {
        this.switching.set(false);
        this.toastr.error(err.error?.message || this.i18n.t('menu.switchError'));
      }
    });
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  private refreshBadges(): void {
    if (this.space() === 'donateur' || this.space() === 'beneficiaire') {
      this.chatService.getUnreadTotal().subscribe({
        next: (r) => this.unreadMessages.set(r?.total ?? 0),
        error: () => this.unreadMessages.set(0)
      });
    }
    if (this.space() === 'donateur') {
      this.demandeService.getPendingCount().subscribe({
        next: (c) => this.pendingCount.set(c ?? 0),
        error: () => this.pendingCount.set(0)
      });
    }
  }
}
