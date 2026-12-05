import { GOUVERNORATS } from '../../_helpers/regions';
import { apiMessage } from '../../_helpers/api-message';
import { Router } from "@angular/router";
import { AuthService } from "../../_services/auth.service";
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { RouterLink } from '@angular/router';

import { TranslatePipe } from '../../_i18n/t.pipe';
import { LangSwitchComponent } from '../../_i18n/lang-switch.component';
import { I18nService } from '../../_i18n/i18n.service';
@Component({
    selector: 'app-register',
    imports: [FormsModule, RouterLink, TranslatePipe, LangSwitchComponent],
    templateUrl: './register.component.html',
    styleUrls: ['./register.component.css']
})
export class RegisterComponent {
  private authService = inject(AuthService);
  private router = inject(Router);
  private i18n = inject(I18nService);


  currentStep = signal(1);
  totalSteps = 2;

  nom = signal('');
  prenom = signal('');
  region = signal('');
  telephone = signal('');
  dateNaissance = signal('');
  email = signal('');
  password = signal('');
  showPassword = signal(false);
  errorMessage = signal('');

  readonly regions = GOUVERNORATS;

  getProgressWidth(): string {
    return `${((this.currentStep() - 1) / (this.totalSteps - 1)) * 100}%`;
  }

  nextStep() {
    if (this.currentStep() === 1) {
      if (
  !this.nom() ||
  !this.prenom() ||
  !this.region() ||
  !this.telephone() ||
  !this.dateNaissance()
) {
        this.errorMessage.set(this.i18n.t('auth.register.fillAll'));
        return;
      }
      if (this.telephone().replace(/\s/g, '').length !== 8) {
        this.errorMessage.set(this.i18n.t('auth.register.phone8'));
        return;
      }
    }
    this.errorMessage.set('');
    this.currentStep.update(v => v + 1);
  }

  prevStep() {
    this.errorMessage.set('');
    this.currentStep.update(v => v - 1);
  }

  // ── Password helpers (used by the criteria pills in the template) ──

  hasUppercase(): boolean {
    return /[A-Z]/.test(this.password());
  }

  hasDigit(): boolean {
    return /[0-9]/.test(this.password());
  }

  hasSymbol(): boolean {
    return /[^A-Za-z0-9]/.test(this.password());
  }

  // ── Strength ──

  getPasswordStrength(): number {
    let strength = 0;
    if (this.password().length >= 8) strength++;
    if (this.hasUppercase())       strength++;
    if (this.hasDigit())           strength++;
    if (this.hasSymbol())          strength++;
    return strength;
  }

  getStrengthLabel(): string {
    if (this.password().length === 0) return '';
    const s = this.getPasswordStrength();
    if (s <= 1) return this.i18n.t('auth.register.strength.weak');
    if (s === 2) return this.i18n.t('auth.register.strength.medium');
    if (s === 3) return this.i18n.t('auth.register.strength.good');
    return this.i18n.t('auth.register.strength.strong');
  }

  getStrengthColor(): string {
    const s = this.getPasswordStrength();
    if (s <= 1) return 'bg-red-500';
    if (s === 2) return 'bg-yellow-500';
    if (s === 3) return 'bg-blue-500';
    return 'bg-green-500';
  }

  getStrengthWidth(): string {
    if (this.password().length === 0) return 'w-0';
    const s = this.getPasswordStrength();
    if (s <= 1) return 'w-1/4';
    if (s === 2) return 'w-2/4';
    if (s === 3) return 'w-3/4';
    return 'w-full';
  }

  onRegister() {
    if (!this.email() || !this.password()) {
      this.errorMessage.set(this.i18n.t('auth.register.fillAll'));
      return;
    }
    this.authService.register({
      nom: this.nom(),
      prenom: this.prenom(),
      email: this.email(),
      password: this.password(),
      region: this.region(),
      telephone: this.telephone(),
      dateNaissance: this.dateNaissance(),
    }).subscribe({
      next: (res: any) => {
        // Only this browser can finish this sign-up.
        sessionStorage.setItem('signup', res.token);
        this.router.navigate(['/verify-email'],
          { queryParams: { email: this.email() } });
      },
      error: (err) => {
        this.errorMessage.set(apiMessage(err, 'auth.register.genericError'));
      }
    });
  }
}