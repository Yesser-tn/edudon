import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DemandeService } from '../../../_services/demande.service';

import { ToastrService } from 'ngx-toastr';
import { ConfirmService } from '../../../_shared/feedback/confirm.service';
@Component({
  selector: 'app-admin-demandes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-demandes.component.html',
  styleUrl: './admin-demandes.component.css'
})
export class AdminDemandesComponent implements OnInit {

  demandes: any[] = [];
  filteredDemandes: any[] = [];

  loading = true;

  // ── Filters ─────────────────────────────────────────────────────
  searchTerm   = '';
  filterStatut = '';
  filterType   = '';

  // ── Pagination ───────────────────────────────────────────────────
  currentPage = 1;
  pageSize    = 10;

  // ── Confirm modal ────────────────────────────────────────────────
  confirmModal: { open: boolean; demande: any } = { open: false, demande: null };

  constructor(private demandeService: DemandeService, private toastr: ToastrService, private confirm: ConfirmService) {}

  ngOnInit(): void {
    this.loadDemandes();
  }

  // ── Original functions (unchanged) ──────────────────────────────

  loadDemandes(): void {
    this.loading = true;
    this.demandeService.getAllDemandes().subscribe({
      next: (data) => {
        this.demandes = data;
        this.applyFilters();
        this.loading = false;
      },
      error: () => this.loading = false
    });
  }

  async archiveDemande(id: number): Promise<void> {
    if (await this.confirm.ask({ title: 'Archiver cette demande ?', message: "Elle n'apparaîtra plus dans les listes.", confirmLabel: 'Archiver', tone: 'danger' })) {
      this.demandeService.archiveDemande(id).subscribe({
        next: () => {
          this.toastr.success('Demande archivée');
          this.loadDemandes();
        },
        error: (err) => this.toastr.error(err.error?.message || 'Erreur')
      });
    }
  }

  getStatusClass(statut: string): string {
    switch (statut) {
      case 'EN_ATTENTE': return 'bg-yellow-50 text-yellow-600 border-yellow-100';
      case 'APPROUVEE':  return 'bg-green-50 text-green-600 border-green-100';
      case 'REJETEE':    return 'bg-red-50 text-red-600 border-red-100';
      case 'ANNULEE':    return 'bg-gray-50 text-gray-400 border-gray-100';
      default:           return 'bg-gray-50 text-gray-400';
    }
  }

  // ── New helper functions ─────────────────────────────────────────

  applyFilters(): void {
    let result = [...this.demandes];

    if (this.searchTerm.trim()) {
      const q = this.searchTerm.toLowerCase();
      result = result.filter(d =>
        (d.articleNom      ?? '').toLowerCase().includes(q) ||
        (d.donArticleNom   ?? '').toLowerCase().includes(q) ||
        (d.sousCategorie   ?? '').toLowerCase().includes(q) ||
        (d.justification   ?? '').toLowerCase().includes(q) ||
        (d.beneficiaireNom ?? '').toLowerCase().includes(q) ||
        (d.beneficiairePrenom ?? '').toLowerCase().includes(q)
      );
    }

    if (this.filterStatut) {
      result = result.filter(d => d.statut === this.filterStatut);
    }

    if (this.filterType) {
      result = result.filter(d => d.type === this.filterType);
    }

    this.filteredDemandes = result;
    this.currentPage = 1;
  }

  clearFilters(): void {
    this.searchTerm   = '';
    this.filterStatut = '';
    this.filterType   = '';
    this.applyFilters();
  }

  getCountByStatut(statut: string): number {
    return this.demandes.filter(d => d.statut === statut).length;
  }

  getCountByType(type: string): number {
    return this.demandes.filter(d => d.type === type).length;
  }

  getStatusKey(statut: string): string {
    switch (statut) {
      case 'EN_ATTENTE': return 'en-attente';
      case 'APPROUVEE':  return 'approuvee';
      case 'REJETEE':    return 'rejetee';
      case 'ANNULEE':    return 'annulee';
      default:           return 'default';
    }
  }

  getStatusLabel(statut: string): string {
    switch (statut) {
      case 'EN_ATTENTE': return 'En attente';
      case 'APPROUVEE':  return 'Approuvée';
      case 'REJETEE':    return 'Rejetée';
      case 'ANNULEE':    return 'Annulée';
      default:           return statut ?? '—';
    }
  }

  // ── Confirm modal ────────────────────────────────────────────────

  confirmArchive(demande: any): void {
    this.confirmModal = { open: true, demande };
  }

  closeConfirm(): void {
    this.confirmModal = { open: false, demande: null };
  }

  executeArchive(): void {
    if (!this.confirmModal.demande) return;
    const id = this.confirmModal.demande.id;
    this.closeConfirm();
    this.demandeService.archiveDemande(id).subscribe({
      next: () => this.loadDemandes(),
      error: (err) => this.toastr.error(err.error?.message || 'Erreur lors de l\'archivage')
    });
  }

  // ── Pagination ───────────────────────────────────────────────────

  getPaginatedDemandes(): any[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredDemandes.slice(start, start + this.pageSize);
  }

  getTotalPages(): number {
    return Math.ceil(this.filteredDemandes.length / this.pageSize);
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.getTotalPages()) return;
    this.currentPage = page;
  }

  getPageNumbers(): number[] {
    const total   = this.getTotalPages();
    const current = this.currentPage;
    const pages: number[] = [];
    const start = Math.max(1, current - 2);
    const end   = Math.min(total, current + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }
}
