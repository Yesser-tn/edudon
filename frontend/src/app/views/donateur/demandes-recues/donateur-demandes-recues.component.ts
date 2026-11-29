import { GovPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';
import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DemandeService } from '../../../_services/demande.service';
import { environment } from '../../../environments/environment';
import { ActivatedRoute, Router } from '@angular/router';
import { confianceBeneficiaire, membreDepuis } from '../../../_helpers/confiance';
import { ToastrService } from 'ngx-toastr';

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
  standalone: true,
  imports: [CommonModule, CategoryPipe, TranslatePipe, GovPipe],
  templateUrl: './donateur-demandes-recues.component.html',
  styleUrl: './donateur-demandes-recues.component.css'
})
export class DonateurDemandesRecuesComponent implements OnInit, OnDestroy {

  groupedDemandes: any[] = [];
  loading = true;
  apiUrl  = environment.apiUrl;

  modal: ModalState = { visible: false, action: null, targetId: null, title: '', desc: '', loading: false };


  // Family track record helpers (template)
  readonly confianceBeneficiaire = confianceBeneficiaire;
  readonly membreDepuis = membreDepuis;

  constructor(
    private demandeService: DemandeService,
    private route: ActivatedRoute,
    private router: Router,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void { this.loadDemandes(); }

  ngOnDestroy(): void {
  }

  // ── Data ──────────────────────────────────────────────────────
  loadDemandes(): void {
    this.loading = true;
    this.demandeService.getReceivedDemandes().subscribe({
      next:  (data) => { this.groupedDemandes = data; this.loading = false; },
      error: ()     => { this.loading = false; }
    });
  }

  // ── Called by existing HTML buttons (acceptRequest / rejectRequest) ──
  acceptRequest(id: number): void {
    this.modal = {
      visible:  true,
      action:   'accept',
      targetId: id,
      title:    tr('recv.yesQ'),
      desc:     tr('recv.yesT'),
      loading:  false
    };
  }

  rejectRequest(id: number): void {
    this.modal = {
      visible:  true,
      action:   'reject',
      targetId: id,
      title:    tr('recv.noQ'),
      desc:     tr('recv.noT'),
      loading:  false
    };
  }

  // ── Modal controls (wired in HTML below) ─────────────────────
  closeModal(): void {
    if (this.modal.loading) return;
    this.modal.visible = false;
  }

  confirmModal(): void {
    if (!this.modal.targetId || !this.modal.action) return;
    this.modal.loading = true;

    const action$ = this.modal.action === 'accept'
      ? this.demandeService.acceptDemande(this.modal.targetId)
      : this.demandeService.rejectDemande(this.modal.targetId);

    const successMsg = this.modal.action === 'accept'
      ? tr('recv.yesOk')
      : tr('recv.noOk');

    action$.subscribe({
      next: () => {
        this.modal.visible = false;
        this.showToast(successMsg, 'success');
        this.loadDemandes();
      },
      error: (err) => {
        this.modal.loading = false;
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
