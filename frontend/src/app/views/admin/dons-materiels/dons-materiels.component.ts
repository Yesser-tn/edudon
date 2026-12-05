import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';

import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';

import { IconComponent } from '../../../_shared/icon/icon.component';
import { MiniaturePipe } from '../../../_shared/miniature.pipe';

@Component({
    selector: 'app-dons-materiels',
    imports: [MiniaturePipe, FormsModule, IconComponent],
    templateUrl: './dons-materiels.component.html',
    styleUrls: ['./dons-materiels.component.css']
})
export class DonsMaterielsComponent {
  private http = inject(HttpClient);


  apiUrl = environment.apiUrl;

  private res = rxResource({ stream: () => this.http.get<any[]>(`${this.apiUrl}/dons`) });
  dons = computed<any[]>(() => this.res.hasValue() ? this.res.value().filter(d => d.type === 'MATERIEL') : []);
  loading = this.res.isLoading;

  selectedDon = signal<any>(null);
  isModalOpen = signal(false);

  // ── Filters ─────────────────────────────────────────────────────
  searchQuery     = signal('');
  statutFilter    = signal('all');
  decisionFilter  = signal('all');
  showSuspectOnly = signal(false);

  // ── Pagination ───────────────────────────────────────────────────
  currentPage = signal(1);
  pageSize    = 10;

  loadDons(): void {
    this.res.reload();
  }

  validerDon(id: number): void {

    this.http.put(
      `${this.apiUrl}/dons/${id}/valider`,
      {}
    ).subscribe({

      next: () => {

        this.loadDons();

        this.closeModal();
      },

      error: (err) => console.error(err)
    });
  }

  rejeterDon(id: number): void {

  this.http.put(
    `${this.apiUrl}/dons/${id}/rejeter`,
    {}
  ).subscribe({

    next: () => {

      this.loadDons();

      this.closeModal();
    },

    error: (err) => console.error(err)
  });
}

  openModal(don: any): void {

    this.selectedDon.set(don);
    this.isModalOpen.set(true);
  }

  closeModal(): void {

    this.selectedDon.set(null);
    this.isModalOpen.set(false);
  }

  getStatutClass(statut: string): string {

    switch (statut) {

      case 'EN_ATTENTE':
        return 'bg-yellow-100 text-yellow-700';

      case 'DISPONIBLE':
        return 'bg-green-100 text-green-700';

      case 'ASSIGNE':
        return 'bg-blue-100 text-blue-700';

      case 'DISTRIBUE':
        return 'bg-gray-200 text-gray-600';

      default:
        return 'bg-gray-100 text-gray-500';
    }
  }

  getCount(statut: string): number {

    return this.dons().filter(
      d => d.statut === statut
    ).length;
  }

  getSuspiciousCount(): number {
  return this.dons().filter(
    d => d.statut === 'EN_ATTENTE'
    ).length;
  }

  // ── New helper functions ─────────────────────────────────────────

  getStatutBadgeClass(statut: string): string {
    switch (statut) {
      case 'EN_ATTENTE':  return 'en-attente';
      case 'DISPONIBLE':  return 'disponible';
      case 'ASSIGNE':     return 'assigne';
      case 'DISTRIBUE':   return 'distribue';
      default:            return 'default';
    }
  }

  getStatutLabel(statut: string): string {
    switch (statut) {
      case 'EN_ATTENTE':  return 'En vérification';
      case 'DISPONIBLE':  return 'Disponible';
      case 'ASSIGNE':     return 'Assigné';
      case 'DISTRIBUE':   return 'Distribué';
      case 'REJETE':     return 'Retiré';
      default:            return statut ?? '—';
    }
  }

  onImgError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.style.display = 'none';
  }

  // ── Filter logic ─────────────────────────────────────────────────

  onFilterChange(): void {
    this.currentPage.set(1);
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.statutFilter.set('all');
    this.decisionFilter.set('all');
    this.showSuspectOnly.set(false);
    this.currentPage.set(1);
  }

  toggleSuspectOnly(): void {
    this.showSuspectOnly.update(v => !v);
    this.currentPage.set(1);
  }

  private filteredDons = computed(() => {
    let result = this.dons();
    if (this.showSuspectOnly()) {
      result = result.filter(d => d.statut === 'EN_ATTENTE');
    }
    const q = this.searchQuery().trim().toLowerCase();
    if (q) {
      result = result.filter(d =>
        (d.nom ?? '').toLowerCase().includes(q) ||
        (d.categorie ?? '').toLowerCase().includes(q)
      );
    }
    const statut = this.statutFilter();
    if (statut !== 'all') {
      result = result.filter(d => d.statut === statut);
    }
    const decision = this.decisionFilter();
    if (decision === 'EN_ATTENTE') {
      result = result.filter(d => d.statut === 'EN_ATTENTE');
    } else if (decision === 'OK') {
      result = result.filter(d => d.statut !== 'EN_ATTENTE');
    }
    return result;
  });

  getFilteredDons(): any[] {
    return this.filteredDons();
  }

  // ── Pagination ───────────────────────────────────────────────────

  getPaginatedDons(): any[] {
    const filtered = this.getFilteredDons();
    const start    = (this.currentPage() - 1) * this.pageSize;
    return filtered.slice(start, start + this.pageSize);
  }

  getTotalPages(): number {
    return Math.ceil(this.getFilteredDons().length / this.pageSize);
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.getTotalPages()) return;
    this.currentPage.set(page);
  }

  getPageNumbers(): number[] {
    const total   = this.getTotalPages();
    const current = this.currentPage();
    const delta   = 2;
    const pages: number[] = [];
    const start = Math.max(1, current - delta);
    const end   = Math.min(total, current + delta);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }
}