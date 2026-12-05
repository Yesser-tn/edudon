import { Component, OnDestroy, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { HttpClient } from '@angular/common/http';
import { NavigationEnd, RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../_services/auth.service';
import { NavbarComponent } from '../../_shared/navbar/navbar.component';
import { IconComponent } from '../../_shared/icon/icon.component';
import { I18nService } from '../../_i18n/i18n.service';
import { environment } from '../../environments/environment';

@Component({
    selector: 'app-espace-admin',
    imports: [RouterOutlet, RouterLink, RouterLinkActive, NavbarComponent, IconComponent],
    templateUrl: './espace-admin.component.html'
})
export class EspaceAdminComponent implements OnDestroy {
  private router = inject(Router);
  private authService = inject(AuthService);
  private http = inject(HttpClient);
  private i18n = inject(I18nService);


  /** Dons with open reports, shown as a badge next to "Signalements". */
  reportCount = signal(0);

  constructor() {
    this.i18n.forceFrench(true);
    this.refreshCount();
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.refreshCount());
  }

  ngOnDestroy(): void {
    this.i18n.forceFrench(false);
  }

  private refreshCount(): void {
    this.http.get<number>(`${environment.apiUrl}/signalements/count`).subscribe({
      next: (c) => this.reportCount.set(c ?? 0),
      error: () => this.reportCount.set(0)
    });
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
