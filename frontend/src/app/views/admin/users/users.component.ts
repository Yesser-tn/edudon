import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';

import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { ConfirmService } from '../../../_shared/feedback/confirm.service';
import { ToastrService } from 'ngx-toastr';

@Component({
    selector: 'app-users',
    imports: [FormsModule],
    templateUrl: './users.component.html',
    styleUrls: ['./users.component.css']
})
export class UsersComponent {
  private http = inject(HttpClient);
  private confirm = inject(ConfirmService);
  private toastr = inject(ToastrService);


  private res = rxResource({ stream: () => this.http.get<any[]>(environment.apiUrl + '/users') });
  /** Admin accounts are not managed here. */
  users = computed<any[]>(() => this.res.hasValue() ? this.res.value().filter(u => u.role !== 'ADMIN') : []);
  loading = this.res.isLoading;

  searchTerm     = signal('');
  selectedRole   = signal('');
  selectedStatus = signal('');

  filteredUsers = computed(() => {
    const q = this.searchTerm().toLowerCase();
    const role = this.selectedRole();
    const status = this.selectedStatus();
    return this.users().filter(user => {
      const matchesSearch = !q ||
        user.nom.toLowerCase().includes(q) ||
        user.prenom.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q);
      const matchesRole   = !role || user.role === role;
      const matchesStatus = !status ||
        (status === 'ACTIF'  && user.actif) ||
        (status === 'BLOQUE' && !user.actif);
      return matchesSearch && matchesRole && matchesStatus;
    });
  });

  // ── Pagination (back to page 1 whenever the filtered list changes) ──
  currentPage = linkedSignal({ source: this.filteredUsers, computation: () => 1 });
  pageSize    = 10;

  // ── Confirm modal state ──────────────────────────────────────────
  confirmModal = signal<{
    open: boolean;
    type: 'toggle' | 'delete' | null;
    user: any;
  }>({ open: false, type: null, user: null });

  loadUsers() {
    this.res.reload();
  }

  /** Changes the loaded list without asking the server again. */
  private patchUsers(change: (list: any[]) => any[]): void {
    this.res.value.update(list => change(list ?? []));
  }

  toggleActif(user: any) {
    this.http.put<any>(`${environment.apiUrl}/users/${user.id}/toggle-actif`, {})
      .subscribe({
        next: (updatedUser) => {
          this.patchUsers(list => list.map(u => u.id === user.id ? { ...u, actif: updatedUser.actif } : u));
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
        this.patchUsers(list => list.filter(u => u.id !== id));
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
          this.patchUsers(list => list.filter(u => u.id !== id));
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
    this.searchTerm.set('');
    this.selectedRole.set('');
    this.selectedStatus.set('');
  }

  getCountByStatus(actif: boolean): number {
    return this.users().filter(u => u.actif === actif).length;
  }

  getCountByRole(role: string): number {
    return this.users().filter(u => u.role === role).length;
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
    this.confirmModal.set({ open: true, type: 'toggle', user });
  }

  confirmDelete(user: any): void {
    this.confirmModal.set({ open: true, type: 'delete', user });
  }

  closeConfirm(): void {
    this.confirmModal.set({ open: false, type: null, user: null });
  }

  executeToggle(): void {
    const user = this.confirmModal().user;
    if (!user) return;
    this.toggleActif(user);
    this.closeConfirm();
  }

  executeDelete(): void {
    const user = this.confirmModal().user;
    if (!user) return;
    const id = user.id;
    this.closeConfirm();
    this.http.delete(`${environment.apiUrl}/users/${id}`, { responseType: 'text' as 'json' })
      .subscribe({
        next: () => {
          this.patchUsers(list => list.filter(u => u.id !== id));
        },
        error: (err) => console.log('Delete error:', err)
      });
  }

  // ── Pagination ───────────────────────────────────────────────────

  getPaginatedUsers(): any[] {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredUsers().slice(start, start + this.pageSize);
  }

  getTotalPages(): number {
    return Math.ceil(this.filteredUsers().length / this.pageSize);
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.getTotalPages()) return;
    this.currentPage.set(page);
  }

  getPageNumbers(): number[] {
    const total   = this.getTotalPages();
    const current = this.currentPage();
    const pages: number[] = [];
    const start = Math.max(1, current - 2);
    const end   = Math.min(total, current + 2);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }
}