import { DateFrPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../_services/auth.service';

@Component({
  selector: 'app-user-dashboard',
  standalone: true,
  imports: [CommonModule, TranslatePipe, DateFrPipe],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {

  recentActivity: any[] = [];
  loadingActivity = true;

  constructor(private http: HttpClient, private router: Router, private authService: AuthService) {}

  ngOnInit() {
    this.http.get<any[]>('/api/users/recent-activity')
      .subscribe({
        next: (data) => {
          this.recentActivity = data;
          this.loadingActivity = false;
        },
        error: () => {
          this.loadingActivity = false;
        }
      });
  }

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
