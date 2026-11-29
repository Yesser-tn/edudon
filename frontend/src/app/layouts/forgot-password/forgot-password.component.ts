import { TranslatePipe } from '../../_i18n/t.pipe';
import { LangSwitchComponent } from '../../_i18n/lang-switch.component';
import { apiMessage } from '../../_helpers/api-message';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { environment } from '../../environments/environment';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterLink, TranslatePipe, LangSwitchComponent],
  templateUrl: './forgot-password.component.html'
})
export class ForgotPasswordComponent {

  email = '';
  submitted = false;
  errorMessage = '';
  loading = false;

  constructor(private http: HttpClient) {}

  onSubmit() {
    this.loading = true;
    this.errorMessage = '';
    this.http.post(environment.apiUrl + '/auth/request-password-reset',
      { email: this.email },
      { responseType: 'text' }
    ).subscribe({
      next: () => {
        this.loading = false;
        this.submitted = true;
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = apiMessage(err);
      }
    });
  }
}