import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';

@Component({
    selector: 'app-dashboard',
    imports: [CommonModule, RouterLink, DatePipe],
    templateUrl: './dashboard.component.html',
    styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent {
  private http = inject(HttpClient);


  private apiUrl = environment.apiUrl;

  private usersRes = rxResource({ stream: () => this.http.get<any[]>(`${this.apiUrl}/users`) });
  private donsRes  = rxResource({ stream: () => this.http.get<any[]>(`${this.apiUrl}/dons`) });
  private users = computed<any[]>(() => this.usersRes.hasValue() ? this.usersRes.value() : []);
  private dons  = computed<any[]>(() => this.donsRes.hasValue() ? this.donsRes.value() : []);

  totalUsers         = computed(() => this.users().length);
  totalDonateurs     = computed(() => this.users().filter(u => u.role === 'DONATEUR').length);
  totalBeneficiaires = computed(() => this.users().filter(u => u.role === 'BENEFICIAIRE').length);
  totalBlocked       = computed(() => this.users().filter(u => !u.actif).length);
  totalDons          = computed(() => this.dons().length);
  donsEnAttente      = computed(() => this.dons().filter(d => d.statut === 'EN_ATTENTE').length);
  donsAttribues      = computed(() => this.dons().filter(d => d.statut === 'ASSIGNE' || d.statut === 'DISTRIBUE').length);
  recentDons = computed(() => [...this.dons()]
    .sort((a, b) => new Date(b.dateDon).getTime() - new Date(a.dateDon).getTime())
    .slice(0, 5));

  /** True until both lists have answered (or failed). */
  loading = computed(() => this.usersRes.isLoading() || this.donsRes.isLoading());
  today   = new Date();

  loadStats() {
    this.usersRes.reload();
    this.donsRes.reload();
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