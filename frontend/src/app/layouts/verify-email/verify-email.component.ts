import { TranslatePipe } from '../../_i18n/t.pipe';
import { tr } from '../../_i18n/i18n.service';
import { LangSwitchComponent } from '../../_i18n/lang-switch.component';
import { apiMessage } from '../../_helpers/api-message';
import { Component, OnInit, OnDestroy, ViewChildren, QueryList, ElementRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { environment } from '../../environments/environment';

import { IconComponent } from '../../_shared/icon/icon.component';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [FormsModule, CommonModule, IconComponent, TranslatePipe, LangSwitchComponent],
  templateUrl: './verify-email.component.html',
  styleUrl: './verify-email.component.css'
})
export class VerifyEmailComponent implements OnInit, OnDestroy {

  @ViewChildren('digitInput') digitInputs!: QueryList<ElementRef<HTMLInputElement>>;

  email       = '';
  digits      = ['', '', '', '', '', ''];
  verified    = false;
  loading     = false;
  errorMessage  = '';
  resendSuccess = false;
  resendLoading = false;
  countdown   = 0;

  private countdownInterval: any;

  get code(): string {
    return this.digits.join('');
  }

  constructor(
    private route:  ActivatedRoute,
    private router: Router,
    private http:   HttpClient
  ) {}

  ngOnInit() {
    this.email = this.route.snapshot.queryParams['email'] || '';
  }

  ngOnDestroy() {
    clearInterval(this.countdownInterval);
  }

  onDigitInput(event: Event, index: number) {
    const input = event.target as HTMLInputElement;
    const val   = input.value.replace(/\D/g, '').slice(-1);
    this.digits[index] = val;
    input.value = val;

    if (val && index < 5) {
      const inputs = this.digitInputs.toArray();
      inputs[index + 1].nativeElement.focus();
    }
  }

  onDigitKeydown(event: KeyboardEvent, index: number) {
    if (event.key === 'Backspace' && !this.digits[index] && index > 0) {
      const inputs = this.digitInputs.toArray();
      inputs[index - 1].nativeElement.focus();
    }
  }

  onPaste(event: ClipboardEvent) {
    event.preventDefault();
    const text = event.clipboardData?.getData('text') || '';
    const nums  = text.replace(/\D/g, '').slice(0, 6).split('');
    nums.forEach((n, i) => { this.digits[i] = n; });

    setTimeout(() => {
      const inputs = this.digitInputs.toArray();
      const focus  = Math.min(nums.length, 5);
      inputs[focus].nativeElement.focus();
    });
  }

  onVerify() {
    if (this.code.length < 6) return;
    this.errorMessage = '';
    this.loading = true;

    this.http.post(environment.apiUrl + '/auth/verifemail', {
      email: this.email,
      code:  this.code,
      token: sessionStorage.getItem('signup')
    }, { responseType: 'text' }).subscribe({
      next: () => {
        this.loading  = false;
        this.verified = true;
        sessionStorage.removeItem('signup');
        setTimeout(() => this.router.navigate(['/login']), 2500);
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.status === 429 ? tr('pw.many') : apiMessage(err, 'pw.badCode');
      }
    });
  }

  onResend() {
    this.resendLoading  = true;
    this.resendSuccess  = false;
    this.errorMessage   = '';

    this.http.post(
      environment.apiUrl + '/auth/send-verification-code',
      JSON.stringify(sessionStorage.getItem('signup') ?? ''),
      { responseType: 'text', headers: { 'Content-Type': 'application/json' } }
    ).subscribe({
      next: () => {
        this.resendLoading = false;
        this.resendSuccess = true;
        this.startCountdown(60);
      },
      error: (err) => {
        this.resendLoading = false;
        this.errorMessage  = apiMessage(err, 'pw.resendErr');
      }
    });
  }

  private startCountdown(seconds: number) {
    this.countdown = seconds;
    clearInterval(this.countdownInterval);
    this.countdownInterval = setInterval(() => {
      this.countdown--;
      if (this.countdown <= 0) {
        clearInterval(this.countdownInterval);
        this.countdown = 0;
      }
    }, 1000);
  }
}
