import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { ConfirmService } from '../../../_shared/feedback/confirm.service';
import { ToastrService } from 'ngx-toastr';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './users.component.html',
  styleUrls: ['./users.component.css']
})
export class UsersComponent implements OnInit {

  users: any[] = [];
  filteredUsers: any[] = [];

  searchTerm     = '';
  selectedRole   = '';
  selectedStatus = '';

  loading = true;

  // ── Pagination ───────────────────────────────────────────────────
  currentPage = 1;
  pageSize    = 10;

  // ── Confirm modal state ──────────────────────────────────────────
  confirmModal: {
    open: boolean;
    type: 'toggle' | 'delete' | null;
    user: any;
  } = { open: false, type: null, user: null };

  constructor(private http: HttpClient, private confirm: ConfirmService, private toastr: ToastrService) {}

  ngOnInit() {
    this.loadUsers();
  }

  // ── Original functions (unchanged) ──────────────────────────────

  loadUsers() {
    this.loading = true;
    this.http.get<any[]>(environment.apiUrl + '/users').subscribe({
      next: (data) => {
        this.users = data.filter(u => u.role !== 'ADMIN');
        this.applyFilters();
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  applyFilters() {
    this.filteredUsers = this.users.filter(user => {
      const matchesSearch = !this.searchTerm ||
        user.nom.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        user.prenom.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(this.searchTerm.toLowerCase());
      const matchesRole   = !this.selectedRole   || user.role === this.selectedRole;
      const matchesStatus = !this.selectedStatus ||
        (this.selectedStatus === 'ACTIF'   && user.actif) ||
        (this.selectedStatus === 'BLOQUE'  && !user.actif);
      return matchesSearch && matchesRole && matchesStatus;
    });
    this.currentPage = 1;
  }

  toggleActif(user: any) {
    this.http.put<any>(`${environment.apiUrl}/users/${user.id}/toggle-actif`, {})
      .subscribe({
        next: (updatedUser) => {
          const index = this.users.findIndex(u => u.id === user.id);
          if (index !== -1) {
            this.users[index].actif = updatedUser.actif;
          }
          this.applyFilters();
        },
        error: (err) => {
          console.log('Toggle failed:', err);
        }
      });
  }

  async archiveUser(id: number) {
    const ok = await this.confirm.ask({
      title: 'Archiver ce compte ?', message: 'La personne ne pourra plus se connecter. Ses dons et demandes sont conservés.',
      confirmLabel: 'Archiver', tone: 'danger'
    });
    if (!ok) return;
    this.http.put(`${environment.apiUrl}/users/${id}/archive`, {},
      { responseType: 'text' as 'json' }
    ).subscribe({
      next: () => {
        this.users = this.users.filter(u => u.id !== id);
        this.applyFilters();
        this.toastr.success('Compte archivé');
      },
      error: (err) => this.toastr.error(err.error?.message || 'Réessayez dans un instant.', "L'archivage a échoué")
    });
  }

  async deleteUser(id: number) {
    const ok = await this.confirm.ask({
      title: 'Supprimer ce compte ?', message: 'Cette action est définitive.',
      confirmLabel: 'Supprimer', tone: 'danger'
    });
    if (!ok) return;
    this.http.delete(`${environment.apiUrl}/users/${id}`, { responseType: 'text' as 'json' })
      .subscribe({
        next: () => {
          this.users = this.users.filter(u => u.id !== id);
          this.applyFilters();
          this.toastr.success('Compte supprimé');
        },
        error: (err) => this.toastr.error(err.error?.message || 'Réessayez dans un instant.', 'La suppression a échoué')
      });
  }

  getRoleBadgeClass(role: string): string {
    switch (role) {
      case 'ADMIN':        return 'bg-purple-100 text-purple-800';
      case 'DONATEUR':     return 'bg-green-100 text-green-800';
      case 'BENEFICIAIRE': return 'bg-blue-100 text-blue-800';
      default:             return 'bg-gray-100 text-gray-800';
    }
  }

  // ── New helper functions ─────────────────────────────────────────

  clearFilters(): void {
    this.searchTerm     = '';
    this.selectedRole   = '';
    this.selectedStatus = '';
    this.applyFilters();
  }

  getCountByStatus(actif: boolean): number {
    return this.users.filter(u => u.actif === actif).length;
  }

  getCountByRole(role: string): number {
    return this.users.filter(u => u.role === role).length;
  }

  getRoleBadgeKey(role: string): string {
    switch (role) {
      case 'ADMIN':        return 'admin';
      case 'DONATEUR':     return 'donateur';
      case 'BENEFICIAIRE': return 'beneficiaire';
      default:             return 'user';
    }
  }

  getRoleLabel(role: string): string {
    switch (role) {
      case 'ADMIN':        return 'Admin';
      case 'DONATEUR':     return 'Donateur';
      case 'BENEFICIAIRE': return 'Bénéficiaire';
      default:             return role ?? '—';
    }
  }

  // ── Confirm modal ────────────────────────────────────────────────

  confirmToggle(user: any): void {
    this.confirmModal = { open: true, type: 'toggle', user };
  }

  confirmDelete(user: any): void {
    this.confirmModal = { open: true, type: 'delete', user };
  }

  closeConfirm(): void {
    this.confirmModal = { open: false, type: null, user: null };
  }

  executeToggle(): void {
    if (!this.confirmModal.user) return;
    this.toggleActif(this.confirmModal.user);
    this.closeConfirm();
  }

  executeDelete(): void {
    if (!this.confirmModal.user) return;
    const id = this.confirmModal.user.id;
    this.closeConfirm();
    this.http.delete(`${environment.apiUrl}/users/${id}`, { responseType: 'text' as 'json' })
      .subscribe({
        next: () => {
          this.users = this.users.filter(u => u.id !== id);
          this.applyFilters();
        },
        error: (err) => console.log('Delete error:', err)
      });
  }

  // ── Pagination ───────────────────────────────────────────────────

  getPaginatedUsers(): any[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredUsers.slice(start, start + this.pageSize);
  }

  getTotalPages(): number {
    return Math.ceil(this.filteredUsers.length / this.pageSize);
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