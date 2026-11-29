import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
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
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, TranslatePipe, CategoryPipe, DateFrPipe],
  templateUrl: './mes-demandes.component.html'
})
export class MesDemandesComponent implements OnInit {

  demandes: any[] = [];
  filteredDemandes: any[] = [];
  loading = true;

  // ── Filter state (used by the pro HTML) ───────────────────────────────────
  searchQuery  = '';
  activeStatus = '';

  constructor(
    private demandeService: DemandeService,
    private route: ActivatedRoute,
    private router: Router,
    private toastr: ToastrService,
    private confirm: ConfirmService
  ) {}

  ngOnInit(): void {
    this.loadDemandes();
  }

  loadDemandes(): void {
    this.loading = true;
    this.demandeService.getMesDemandes().subscribe({
      next: (data) => {
        this.demandes = data;
        this.applyFilters();
        this.loading = false;
      },
      error: () => this.loading = false
    });
  }

  applyFilters(): void {
    const q = this.searchQuery.toLowerCase().trim();
    this.filteredDemandes = this.demandes.filter(d => {
      if (this.activeStatus && d.statut !== this.activeStatus) return false;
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