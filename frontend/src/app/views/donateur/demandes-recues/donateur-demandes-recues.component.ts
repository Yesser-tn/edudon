import { GovPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';
import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { DemandeService } from '../../../_services/demande.service';
import { environment } from '../../../environments/environment';
import { ActivatedRoute, Router } from '@angular/router';
import { confianceBeneficiaire, membreDepuis } from '../../../_helpers/confiance';
import { ToastrService } from 'ngx-toastr';
import { MiniaturePipe } from '../../../_shared/miniature.pipe';

interface ModalState {
  visible:  boolean;
  action:   'accept' | 'reject' | null;
  targetId: number | null;
  title:    string;
  desc:     string;
  loading:  boolean;
}

@Component({
    selector: 'app-donateur-demandes-recues',
    imports: [MiniaturePipe, CategoryPipe, TranslatePipe, GovPipe],
    templateUrl: './donateur-demandes-recues.component.html',
    styleUrl: './donateur-demandes-recues.component.css'
})
export class DonateurDemandesRecuesComponent {
  private demandeService = inject(DemandeService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toastr = inject(ToastrService);


  private received = rxResource({ stream: () => this.demandeService.getReceivedDemandes() });
  groupedDemandes = computed<any[]>(() => this.received.hasValue() ? this.received.value() : []);
  loading = this.received.isLoading;
  apiUrl  = environment.apiUrl;

  modal = signal<ModalState>({ visible: false, action: null, targetId: null, title: '', desc: '', loading: false });


  // Beneficiary track record helpers (template)
  readonly confianceBeneficiaire = confianceBeneficiaire;
  readonly membreDepuis = membreDepuis;


  // ── Data ──────────────────────────────────────────────────────
  loadDemandes(): void {
    this.received.reload();
  }

  // ── Called by existing HTML buttons (acceptRequest / rejectRequest) ──
  acceptRequest(id: number): void {
    this.modal.set({
      visible:  true,
      action:   'accept',
      targetId: id,
      title:    tr('recv.yesQ'),
      desc:     tr('recv.yesT'),
      loading:  false
    });
  }

  rejectRequest(id: number): void {
    this.modal.set({
      visible:  true,
      action:   'reject',
      targetId: id,
      title:    tr('recv.noQ'),
      desc:     tr('recv.noT'),
      loading:  false
    });
  }

  // ── Modal controls (wired in HTML below) ─────────────────────
  closeModal(): void {
    if (this.modal().loading) return;
    this.modal.update(m => ({ ...m, visible: false }));
  }

  confirmModal(): void {
    const { action, targetId } = this.modal();
    if (!targetId || !action) return;
    this.modal.update(m => ({ ...m, loading: true }));

    const action$ = action === 'accept'
      ? this.demandeService.acceptDemande(targetId)
      : this.demandeService.rejectDemande(targetId);

    const successMsg = action === 'accept'
      ? tr('recv.yesOk')
      : tr('recv.noOk');

    action$.subscribe({
      next: () => {
        this.modal.update(m => ({ ...m, visible: false }));
        this.showToast(successMsg, 'success');
        this.loadDemandes();
      },
      error: (err) => {
        this.modal.update(m => ({ ...m, loading: false }));
        this.showToast(err.error?.message || tr('err.generic'), 'error');
      }
    });
  }

  /** "Demande pour …" is filled in when asking from the list: it says nothing new. */
  isAutomatic(req: any): boolean {
    return !req.justification || req.justification.startsWith('Demande pour ');   // i18n-ignore: stored text
  }

  // ── Toast ─────────────────────────────────────────────────────
  showToast(message: string, type: 'success' | 'error'): void {
    if (type === 'success') this.toastr.success(message);
    else this.toastr.error(message);
  }

  // ── Unchanged helpers ─────────────────────────────────────────
  getStatusClass(statut: string): string {
    switch (statut) {
      case 'EN_ATTENTE': return 'bg-yellow-50 text-yellow-600 border-yellow-100';
      case 'APPROUVEE':  return 'bg-green-50 text-green-600 border-green-100';
      case 'REJETEE':    return 'bg-red-50 text-red-600 border-red-100';
      default:           return 'bg-gray-50 text-gray-400';
    }
  }

  getStatusLabel(statut: string): string {
    return statut ? tr('st.' + statut) : '';
  }

  openChat(demandeId: number): void {
    this.router.navigate(['/donateur/messages', demandeId]);
  }
}
