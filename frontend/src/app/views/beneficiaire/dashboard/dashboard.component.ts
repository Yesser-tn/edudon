import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { DateFrPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';
import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DemandeService } from '../../../_services/demande.service';

@Component({
    selector: 'app-dashboard',
    imports: [CommonModule, RouterLink, CategoryPipe, TranslatePipe, DateFrPipe],
    templateUrl: './dashboard.component.html'
})
export class DashboardComponent {
  private demandeService = inject(DemandeService);

  private mine = rxResource({ stream: () => this.demandeService.getMesDemandes() });
  demandes = computed<any[]>(() => this.mine.hasValue() ? this.mine.value() : []);
  stats = computed(() => {
    const d = this.demandes();
    const count = (statut: string) => d.filter(x => x.statut === statut).length;
    return { total: d.length, approuvees: count('APPROUVEE'), attente: count('EN_ATTENTE'), rejetees: count('REJETEE') };
  });
  loading = this.mine.isLoading;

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