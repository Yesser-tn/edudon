import { TranslatePipe } from '../../_i18n/t.pipe';
import { tr } from '../../_i18n/i18n.service';
import { LangSwitchComponent } from '../../_i18n/lang-switch.component';
import { apiMessage } from '../../_helpers/api-message';
import { Component, OnInit, OnDestroy, ViewChildren, QueryList, ElementRef, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';

import { environment } from '../../environments/environment';

import { IconComponent } from '../../_shared/icon/icon.component';

@Component({
    selector: 'app-verify-email',
    imports: [FormsModule, IconComponent, TranslatePipe, LangSwitchComponent],
    templateUrl: './verify-email.component.html',
    styleUrl: './verify-email.component.css'
})
export class VerifyEmailComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private http = inject(HttpClient);


  @ViewChildren('digitInput') digitInputs!: QueryList<ElementRef<HTMLInputElement>>;

  email       = signal('');
  digits      = signal(['', '', '', '', '', '']);
  verified    = signal(false);
  loading     = signal(false);
  errorMessage  = signal('');
  resendSuccess = signal(false);
  resendLoading = signal(false);
  countdown   = signal(0);

  private countdownInterval: any;

  code = computed(() => this.digits().join(''));

  ngOnInit() {
    this.email.set(this.route.snapshot.queryParams['email'] || '');
  }

  ngOnDestroy() {
    clearInterval(this.countdownInterval);
  }

  onDigitInput(event: Event, index: number) {
    const input = event.target as HTMLInputElement;
    const val   = input.value.replace(/\D/g, '').slice(-1);
    this.digits.update(d => d.map((x, i) => i === index ? val : x));
    input.value = val;

    if (val && index < 5) {
      const inputs = this.digitInputs.toArray();
      inputs[index + 1].nativeElement.focus();
    }
  }

  onDigitKeydown(event: KeyboardEvent, index: number) {
    if (event.key === 'Backspace' && !this.digits()[index] && index > 0) {
      const inputs = this.digitInputs.toArray();
      inputs[index - 1].nativeElement.focus();
    }
  }

  onPaste(event: ClipboardEvent) {
    event.preventDefault();
    const text = event.clipboardData?.getData('text') || '';
    const nums  = text.replace(/\D/g, '').slice(0, 6).split('');
    this.digits.update(d => d.map((x, i) => nums[i] ?? x));

    setTimeout(() => {
      const inputs = this.digitInputs.toArray();
      const focus  = Math.min(nums.length, 5);
      inputs[focus].nativeElement.focus();
    });
  }

  onVerify() {
    if (this.code().length < 6) return;
    this.errorMessage.set('');
    this.loading.set(true);

    this.http.post(environment.apiUrl + '/auth/verifemail', {
      email: this.email(),
      code:  this.code(),
      token: sessionStorage.getItem('signup')
    }, { responseType: 'text' }).subscribe({
      next: () => {
        this.loading.set(false);
        this.verified.set(true);
        sessionStorage.removeItem('signup');
        setTimeout(() => this.router.navigate(['/login']), 2500);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err.status === 429 ? tr('pw.many') : apiMessage(err, 'pw.badCode'));
      }
    });
  }

  onResend() {
    this.resendLoading.set(true);
    this.resendSuccess.set(false);
    this.errorMessage.set('');

    this.http.post(
      environment.apiUrl + '/auth/send-verification-code',
      JSON.stringify(sessionStorage.getItem('signup') ?? ''),
      { responseType: 'text', headers: { 'Content-Type': 'application/json' } }
    ).subscribe({
      next: () => {
        this.resendLoading.set(false);
        this.resendSuccess.set(true);
        this.startCountdown(60);
      },
      error: (err) => {
        this.resendLoading.set(false);
        this.errorMessage.set(apiMessage(err, 'pw.resendErr'));
      }
    });
  }

  private startCountdown(seconds: number) {
    this.countdown.set(seconds);
    clearInterval(this.countdownInterval);
    this.countdownInterval = setInterval(() => {
      this.countdown.update(v => v - 1);
      if (this.countdown() <= 0) {
        clearInterval(this.countdownInterval);
        this.countdown.set(0);
      }
    }, 1000);
  }
}
