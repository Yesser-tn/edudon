import { Component, effect, OnInit } from '@angular/core';
import { RouterOutlet, RouterLink, Router, NavigationEnd } from '@angular/router';
import { AuthService } from './_services/auth.service';
import { CommonModule } from '@angular/common';
import { filter } from 'rxjs/operators';
import { isTokenExpired } from './_helpers/jwt';
import { ConfirmDialogComponent } from './_shared/feedback/confirm-dialog.component';
import { HttpClient } from '@angular/common/http';
import { environment } from './environments/environment';
import { LangChooserComponent } from './_i18n/lang-chooser.component';
import { TranslatePipe } from './_i18n/t.pipe';
import { I18nService } from './_i18n/i18n.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, CommonModule, ConfirmDialogComponent, LangChooserComponent, TranslatePipe],
  templateUrl: './app.component.html',
})
export class AppComponent implements OnInit {

  showNavbar = true;

  private authRoutes = [
  '/login', '/register', '/verify-email',
  '/forgot-password', '/reset-password',
  '/admin', '/donateur', '/beneficiaire', '/user'
];  

  // I18nService is created here so the saved language (and RTL) apply from the first screen.
  constructor(private authService: AuthService, private router: Router, public i18n: I18nService,
              private http: HttpClient) {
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

    this.authService.authChange$.subscribe(() => this.saveLanguage());

    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: any) => {
      this.showNavbar = !this.authRoutes.some(route => 
        event.urlAfterRedirects.startsWith(route)
      );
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