import { DateFrPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../_services/auth.service';

@Component({
    selector: 'app-user-dashboard',
    imports: [CommonModule, TranslatePipe, DateFrPipe],
    templateUrl: './dashboard.component.html',
    styleUrl: './dashboard.component.css'
})
export class DashboardComponent {
  private http = inject(HttpClient);
  private router = inject(Router);
  private authService = inject(AuthService);


  private activity = rxResource({ stream: () => this.http.get<any[]>('/api/users/recent-activity') });
  recentActivity = computed<any[]>(() => this.activity.hasValue() ? this.activity.value() : []);
  loadingActivity = this.activity.isLoading;

  devenirDonateur() {
    this.http.post('/api/users/devenir-donateur', {})
      .subscribe({
        next: (res: any) => {
          localStorage.setItem('token', res.token);
          this.authService.notifyAuthChange();
          this.router.navigateByUrl('/donateur/dashboard');
        },
        error: (err) => console.log("ERROR:", err)
      });
  }

  devenirBeneficiaire() {
    this.http.post('/api/users/devenir-beneficiaire', {})
      .subscribe({
        next: (res: any) => {
          localStorage.setItem('token', res.token);
          this.authService.notifyAuthChange();
          this.router.navigateByUrl('/beneficiaire/dashboard');
        },
        error: (err) => console.log("ERROR:", err)
      });
  }
}
