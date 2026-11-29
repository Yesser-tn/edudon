import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, DatePipe],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit {

  totalUsers        = 0;
  totalDonateurs    = 0;
  totalBeneficiaires = 0;
  totalBlocked      = 0;
  totalDons         = 0;
  donsEnAttente     = 0;
  donsAttribues     = 0;
  recentDons: any[] = [];

  loading = true;
  today   = new Date();

  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.loadStats();
  }


  loadStats() {
    this.loading = true;

    this.http.get<any[]>(`${this.apiUrl}/users`).subscribe({
      next: (users) => {
        this.totalUsers        = users.length;
        this.totalDonateurs    = users.filter(u => u.role === 'DONATEUR').length;
        this.totalBeneficiaires = users.filter(u => u.role === 'BENEFICIAIRE').length;
        this.totalBlocked      = users.filter(u => !u.actif).length;
        this.usersLoaded = true;
        this.checkLoadingDone();
      },
      error: () => { this.usersLoaded = true; this.checkLoadingDone(); }
    });

    this.http.get<any[]>(`${this.apiUrl}/dons`).subscribe({
      next: (dons) => {
        this.totalDons     = dons.length;
        this.donsEnAttente = dons.filter(d => d.statut === 'EN_ATTENTE').length;
        this.donsAttribues = dons.filter(d => d.statut === 'ASSIGNE' || d.statut === 'DISTRIBUE').length;
        this.recentDons = [...dons]
          .sort((a, b) => new Date(b.dateDon).getTime() - new Date(a.dateDon).getTime())
          .slice(0, 5);
        this.donsLoaded = true;
        this.checkLoadingDone();
      },
      error: () => { this.donsLoaded = true; this.checkLoadingDone(); }
    });
  }


  private usersLoaded = false;
  private donsLoaded  = false;

  private checkLoadingDone(): void {
    this.loading = !(this.usersLoaded && this.donsLoaded);
  }

  getStatusKey(statut: string): string {
    switch (statut) {
      case 'EN_ATTENTE':  return 'en-attente';
      case 'DISPONIBLE':  return 'disponible';
      case 'ASSIGNE':     return 'assigne';
      case 'DISTRIBUE':   return 'distribue';
      default:            return 'disponible';
    }
  }

  getStatusLabel(statut: string): string {
    switch (statut) {
      case 'EN_ATTENTE':  return 'En vérification';
      case 'DISPONIBLE':  return 'Disponible';
      case 'ASSIGNE':     return 'Assigné';
      case 'DISTRIBUE':   return 'Distribué';
      case 'REJETE':     return 'Retiré';
      default:            return statut ?? '—';
    }
  }


  getDonutCirc(): number {
    return +(2 * Math.PI * 40).toFixed(2);   // circumference for r=40
  }

  getDonutDash(value: number, total: number): number {
    if (!total) return 0;
    return +((value / total) * this.getDonutCirc()).toFixed(2);
  }

  getDonutOffset(preceding: number, total: number): number {
    if (!total) return 0;
    const circ = this.getDonutCirc();
    return +(-((preceding / total) * circ)).toFixed(2);
  }
}