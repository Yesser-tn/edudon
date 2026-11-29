import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { DateFrPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DemandeService } from '../../../_services/demande.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, CategoryPipe, TranslatePipe, DateFrPipe],
  templateUrl: './dashboard.component.html'
})
export class DashboardComponent implements OnInit {
  showModal = false;
  demandes: any[] = [];
  stats = {
    total: 0,
    approuvees: 0,
    attente: 0,
    rejetees: 0
  };
  loading = true;

  constructor(
    private demandeService: DemandeService
  ) {}

  ngOnInit() {
    this.loadStats();
  }

  loadStats() {
    this.loading = true;
    this.demandeService.getMesDemandes().subscribe({
      next: (data) => {
        this.demandes = data;
        this.stats.total = data.length;
        this.stats.approuvees = data.filter(d => d.statut === 'APPROUVEE').length;
        this.stats.attente = data.filter(d => d.statut === 'EN_ATTENTE').length;
        this.stats.rejetees = data.filter(d => d.statut === 'REJETEE').length;
        this.loading = false;
      },
      error: () => this.loading = false
    });
  }



  getStatusClass(statut: string): string {
    switch (statut) {
      case 'EN_ATTENTE': return 'bg-yellow-50 text-yellow-600 border-yellow-100';
      case 'APPROUVEE': return 'bg-green-50 text-green-600 border-green-100';
      case 'REJETEE': return 'bg-red-50 text-red-600 border-red-100';
      case 'ANNULEE': return 'bg-gray-50 text-gray-400 border-gray-100';
      default: return 'bg-gray-50 text-gray-600';
    }
  }

  getStatusLabel(statut: string): string {
    return tr('st.' + statut);
  }
}