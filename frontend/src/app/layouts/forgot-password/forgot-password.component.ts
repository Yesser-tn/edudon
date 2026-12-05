import { TranslatePipe } from '../../_i18n/t.pipe';
import { LangSwitchComponent } from '../../_i18n/lang-switch.component';
import { apiMessage } from '../../_helpers/api-message';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';

import { RouterLink } from '@angular/router';
import { environment } from '../../environments/environment';

@Component({
    selector: 'app-forgot-password',
    imports: [FormsModule, RouterLink, TranslatePipe, LangSwitchComponent],
    templateUrl: './forgot-password.component.html'
})
export class ForgotPasswordComponent {
  private http = inject(HttpClient);


  email = signal('');
  submitted = signal(false);
  errorMessage = signal('');
  loading = signal(false);

  onSubmit() {
    this.loading.set(true);
    this.errorMessage.set('');
    this.http.post(environment.apiUrl + '/auth/request-password-reset',
      { email: this.email() },
      { responseType: 'text' }
    ).subscribe({
      next: () => {
        this.loading.set(false);
        this.submitted.set(true);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(apiMessage(err));
      }
    });
  }
}