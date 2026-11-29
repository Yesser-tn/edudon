import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';

import { IconComponent } from '../../../_shared/icon/icon.component';

@Component({
  selector: 'app-dons-materiels',
  standalone: true,
  imports: [CommonModule, FormsModule, IconComponent],
  templateUrl: './dons-materiels.component.html',
  styleUrls: ['./dons-materiels.component.css']
})
export class DonsMaterielsComponent implements OnInit {

  dons: any[] = [];

  loading = false;

  selectedDon: any = null;

  isModalOpen = false;

  apiUrl = environment.apiUrl;

  // ── Filters ─────────────────────────────────────────────────────
  searchQuery     = '';
  statutFilter    = 'all';
  decisionFilter  = 'all';
  showSuspectOnly = false;

  // ── Pagination ───────────────────────────────────────────────────
  currentPage = 1;
  pageSize    = 10;

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    this.loadDons();
  }

  // ── Original functions (unchanged) ──────────────────────────────

  loadDons(): void {

    this.loading = true;

    this.http.get<any[]>(`${this.apiUrl}/dons`).subscribe({

      next: (data) => {

        this.dons = data.filter(
          d => d.type === 'MATERIEL'
        );

        this.loading = false;
      },

      error: (err) => {

        console.error(err);

        this.loading = false;
      }
    });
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

    this.selectedDon = don;

    this.isModalOpen = true;
  }

  closeModal(): void {

    this.selectedDon = null;

    this.isModalOpen = false;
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

    return this.dons.filter(
      d => d.statut === statut
    ).length;
  }

  getSuspiciousCount(): number {
  return this.dons.filter(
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
    this.currentPage = 1;
  }

  clearFilters(): void {
    this.searchQuery     = '';
    this.statutFilter    = 'all';
    this.decisionFilter  = 'all';
    this.showSuspectOnly = false;
    this.currentPage     = 1;
  }

  toggleSuspectOnly(): void {
    this.showSuspectOnly = !this.showSuspectOnly;
    this.currentPage = 1;
  }

  getFilteredDons(): any[] {

    let result = [...this.dons];

    if (this.showSuspectOnly) {
      result = result.filter(d => d.statut === 'EN_ATTENTE');
    }

    if (this.searchQuery.trim()) {
      const q = this.searchQuery.toLowerCase();
      result = result.filter(d =>
        (d.nom ?? '').toLowerCase().includes(q) ||
        (d.categorie ?? '').toLowerCase().includes(q)
      );
    }

    if (this.statutFilter !== 'all') {
      result = result.filter(d => d.statut === this.statutFilter);
    }

    if (this.decisionFilter !== 'all') {
     if (this.decisionFilter === 'EN_ATTENTE') {
      result = result.filter(d => d.statut === 'EN_ATTENTE');
    } else if (this.decisionFilter === 'OK') {
      result = result.filter(d => d.statut !== 'EN_ATTENTE');
}
    }

    return result;
  }

  // ── Pagination ───────────────────────────────────────────────────

  getPaginatedDons(): any[] {
    const filtered = this.getFilteredDons();
    const start    = (this.currentPage - 1) * this.pageSize;
    return filtered.slice(start, start + this.pageSize);
  }

  getTotalPages(): number {
    return Math.ceil(this.getFilteredDons().length / this.pageSize);
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.getTotalPages()) return;
    this.currentPage = page;
  }

  getPageNumbers(): number[] {
    const total   = this.getTotalPages();
    const current = this.currentPage;
    const delta   = 2;
    const pages: number[] = [];
    const start = Math.max(1, current - delta);
    const end   = Math.min(total, current + delta);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }
}