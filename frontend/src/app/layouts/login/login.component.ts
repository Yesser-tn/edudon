import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../_services/auth.service';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

import { TranslatePipe } from '../../_i18n/t.pipe';
import { LangSwitchComponent } from '../../_i18n/lang-switch.component';
import { I18nService } from '../../_i18n/i18n.service';
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterLink, TranslatePipe, LangSwitchComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {

  email: string = '';
  password: string = '';
  errorMessage: string = '';

  constructor(private authService: AuthService, private router: Router, private i18n: I18nService) {}

  onLogin() {
    this.authService.login(this.email, this.password).subscribe({
      next: (response: any) => {
        localStorage.setItem('token', response.token);
        this.authService.notifyAuthChange();
        const payload = JSON.parse(atob(response.token.split('.')[1]));
        const role = payload.role;

        if (role === 'ADMIN') {
          this.router.navigate(['/admin/dashboard']);
        } else if (role === 'DONATEUR') {
          this.router.navigate(['/donateur/dashboard']);
        } else if (role === 'BENEFICIAIRE') {
          this.router.navigate(['/beneficiaire/dashboard']);
        } else {
          this.router.navigate(['/user/dashboard']);
        }
      },
      error: (err) => {
        // The server explains what happened (wrong credentials, too many attempts,
        // blocked or unverified account). Its wording never reveals whether an email exists.
        const serverMessage = typeof err?.error?.message === 'string' ? err.error.message : '';
        this.errorMessage = err?.status === 0
          ? this.i18n.t('auth.login.unreachable')
          : serverMessage || this.i18n.t('auth.login.invalid');
      }
    });
  }
}