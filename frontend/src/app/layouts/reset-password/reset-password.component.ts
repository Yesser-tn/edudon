import { TranslatePipe } from '../../_i18n/t.pipe';
import { tr } from '../../_i18n/i18n.service';
import { LangSwitchComponent } from '../../_i18n/lang-switch.component';
import { apiMessage } from '../../_helpers/api-message';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { environment } from '../../environments/environment';

import { IconComponent } from '../../_shared/icon/icon.component';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterLink, IconComponent, TranslatePipe, LangSwitchComponent],
  templateUrl: './reset-password.component.html'
})
export class ResetPasswordComponent implements OnInit {

  token        = '';
  newPassword  = '';
  showPassword = false;
  loading      = false;
  success      = false;
  errorMessage = '';

  constructor(
    private http:   HttpClient,
    private route:  ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit() {
    this.token = this.route.snapshot.queryParams['token'] || '';
    if (!this.token) {
      this.errorMessage = tr('pw.badLink');
    }
  }

  getPasswordStrength(): number {
    let strength = 0;
    if (this.newPassword.length >= 8)          strength++;
    if (/[A-Z]/.test(this.newPassword))        strength++;
    if (/[0-9]/.test(this.newPassword))        strength++;
    if (/[^A-Za-z0-9]/.test(this.newPassword)) strength++;
    return strength;
  }

  hasUppercase(): boolean { return /[A-Z]/.test(this.newPassword); }
  hasDigit():     boolean { return /[0-9]/.test(this.newPassword); }
  hasSymbol():    boolean { return /[^A-Za-z0-9]/.test(this.newPassword); }

  getStrengthPercent(): number {
    if (this.newPassword.length === 0) return 0;
    return this.getPasswordStrength() * 25;
  }

  getStrengthLabel(): string {
    const s = this.getPasswordStrength();
    if (this.newPassword.length === 0) return '';
    if (s <= 1) return tr('auth.register.strength.weak');
    if (s === 2) return tr('auth.register.strength.medium');
    if (s === 3) return tr('auth.register.strength.good');
    return tr('auth.register.strength.strong');
  }

  getStrengthColor(): string {
    const s = this.getPasswordStrength();
    if (s <= 1) return 'bg-red-500';
    if (s === 2) return 'bg-yellow-500';
    if (s === 3) return 'bg-blue-500';
    return 'bg-green-500';
  }

  getStrengthWidth(): string {
    const s = this.getPasswordStrength();
    if (this.newPassword.length === 0) return 'w-0';
    if (s <= 1) return 'w-1/4';
    if (s === 2) return 'w-2/4';
    if (s === 3) return 'w-3/4';
    return 'w-full';
  }

  onSubmit() {
    if (this.newPassword.length < 8) return;
    this.loading      = true;
    this.errorMessage = '';

    this.http.post(environment.apiUrl + '/auth/reset-password', {
      token:       this.token,
      newPassword: this.newPassword
    }, { responseType: 'text' }).subscribe({
      next: () => {
        this.loading = false;
        this.success = true;
        setTimeout(() => this.router.navigate(['/login']), 2500);
      },
      error: (err) => {
        this.loading      = false;
        this.errorMessage = apiMessage(err);
      }
    });
  }
}