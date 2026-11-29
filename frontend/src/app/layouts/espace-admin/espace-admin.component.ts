import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { NavigationEnd, RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { AuthService } from '../../_services/auth.service';
import { NavbarComponent } from '../../_shared/navbar/navbar.component';
import { IconComponent } from '../../_shared/icon/icon.component';
import { I18nService } from '../../_i18n/i18n.service';
import { environment } from '../../environments/environment';

@Component({
  selector: 'app-espace-admin',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, NavbarComponent, IconComponent],
  templateUrl: './espace-admin.component.html'
})
export class EspaceAdminComponent implements OnInit, OnDestroy {

  /** Dons with open reports, shown as a badge next to "Signalements". */
  reportCount = 0;
  private sub?: Subscription;

  constructor(private router: Router, private authService: AuthService, private http: HttpClient,
              private i18n: I18nService) {
    this.i18n.forceFrench(true);
  }

  ngOnInit(): void {
    this.refreshCount();
    this.sub = this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => this.refreshCount());
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    this.i18n.forceFrench(false);
  }

  private refreshCount(): void {
    this.http.get<number>(`${environment.apiUrl}/signalements/count`).subscribe({
      next: (c) => this.reportCount = c ?? 0,
      error: () => this.reportCount = 0
    });
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
