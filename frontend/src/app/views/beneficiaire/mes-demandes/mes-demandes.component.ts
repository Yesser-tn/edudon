import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DemandeService } from '../../../_services/demande.service';
import { Router } from '@angular/router';
import { DateFrPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';

import { ToastrService } from 'ngx-toastr';
import { ConfirmService } from '../../../_shared/feedback/confirm.service';
@Component({
    selector: 'app-mes-demandes',
    imports: [RouterLink, FormsModule, TranslatePipe, CategoryPipe, DateFrPipe],
    templateUrl: './mes-demandes.component.html'
})
export class MesDemandesComponent {
  private demandeService = inject(DemandeService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toastr = inject(ToastrService);
  private confirm = inject(ConfirmService);


  private mine = rxResource({ stream: () => this.demandeService.getMesDemandes() });
  demandes = computed<any[]>(() => this.mine.hasValue() ? this.mine.value() : []);
  loading = this.mine.isLoading;

  // ── Filter state ──────────────────────────────────────────────────────────
  searchQuery  = signal('');
  activeStatus = signal('');

  filteredDemandes = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const status = this.activeStatus();
    return this.demandes().filter(d => {
      if (status && d.statut !== status) return false;
      if (q) {
        const haystack = [
          d.articleNom, d.donArticleNom,
          d.sousCategorie, d.donSousCategorie,
          d.donCategorie
        ].join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  });

  loadDemandes(): void {
    this.mine.reload();
  }

  // ── Original functions (unchanged) ────────────────────────────────────────

  async cancelDemande(id: number): Promise<void> {
    if (await this.confirm.ask({ title: tr('mine.cancelQ'), message: tr('mine.cancelMsg'), confirmLabel: tr('mine.cancelYes'), cancelLabel: tr('mine.keep'), tone: 'danger' })) {
      this.demandeService.cancelDemande(id).subscribe({
        next: () => { this.loadDemandes(); },
        error: (err) => this.toastr.error(err.error?.message || tr('mine.cancelErr'))
      });
    }
  }

  getStatusClass(statut: string): string {
    switch (statut) {
      case 'EN_ATTENTE': return 'bg-yellow-50 text-yellow-600 border-yellow-100';
      case 'APPROUVEE':  return 'bg-green-50 text-green-600 border-green-100';
      case 'REJETEE':    return 'bg-red-50 text-red-600 border-red-100';
      case 'ANNULEE':    return 'bg-gray-50 text-gray-400 border-gray-100';
      default:           return 'bg-gray-50 text-gray-600';
    }
  }

  getStatusLabel(statut: string): string {
    return tr('st.' + statut);
  }

  openChat(demandeId: number): void {

  this.router.navigate(
    ['../messages', demandeId],
    { relativeTo: this.route }
  );
}
}