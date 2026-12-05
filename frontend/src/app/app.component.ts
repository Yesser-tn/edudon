import { Component, DestroyRef, effect, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterOutlet, RouterLink, Router, NavigationEnd } from '@angular/router';
import { AuthService } from './_services/auth.service';

import { filter } from 'rxjs/operators';
import { isTokenExpired } from './_helpers/jwt';
import { ConfirmDialogComponent } from './_shared/feedback/confirm-dialog.component';
import { HttpClient } from '@angular/common/http';
import { environment } from './environments/environment';
import { LangChooserComponent } from './_i18n/lang-chooser.component';
import { TranslatePipe } from './_i18n/t.pipe';
import { I18nService } from './_i18n/i18n.service';
import { PwaPromptsComponent } from './_shared/pwa/pwa-prompts.component';

@Component({
    selector: 'app-root',
    imports: [RouterOutlet, RouterLink, ConfirmDialogComponent, LangChooserComponent, TranslatePipe, PwaPromptsComponent],
    templateUrl: './app.component.html'
})
export class AppComponent implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);
  i18n = inject(I18nService);
  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);


  showNavbar = signal(true);

  private authRoutes = [
  '/login', '/register', '/verify-email',
  '/forgot-password', '/reset-password',
  '/admin', '/donateur', '/beneficiaire', '/user'
];  

  // I18nService is created here so the saved language (and RTL) apply from the first screen.
  constructor() {
    // The account remembers the language, so emails and reminders use it too.
    effect(() => { this.i18n.chosen(); this.saveLanguage(); });
  }

  private saveLanguage(): void {
    const lang = this.i18n.chosen();
    if (!lang || !this.isLoggedIn()) return;
    this.http.put(`${environment.apiUrl}/users/langue`, { langue: lang }).subscribe({ error: () => {} });
  }

  ngOnInit() {
    const token = localStorage.getItem('token');
    if (token && isTokenExpired(token)) {
      localStorage.removeItem('token');
    }

    this.authService.authChange$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.saveLanguage());

    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe((event: any) => {
      this.showNavbar.set(!this.authRoutes.some(route => 
        event.urlAfterRedirects.startsWith(route)
      ));
    });
  }

  isLoggedIn() {
    return this.authService.isLoggedIn();
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}