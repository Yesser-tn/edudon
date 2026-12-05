import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';

import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DonService } from '../../../_services/don.service';
import { DemandeService } from '../../../_services/demande.service';
import { MatchCount, MatchingService } from '../../../_services/matching.service';

@Component({
    selector: 'app-creer-demande',
    imports: [FormsModule, RouterLink, CategoryPipe, TranslatePipe],
    templateUrl: './creer-demande.component.html'
})
export class CreerDemandeComponent {
  private donService = inject(DonService);
  private demandeService = inject(DemandeService);
  private matching = inject(MatchingService);
  private router = inject(Router);


  categories = toSignal(this.donService.getCategories(), { initialValue: [] as any[] });
  selectedCategorie = signal<any>(null);
  loading = signal(false);
  errorMessage = signal('');

  // The request being written (type LIBRE: a general need, not tied to one don).
  sousCategorieId = signal<any>(null);
  niveauScolaire = signal('');
  articleNom = signal('');
  justification = signal('');
  details = signal('');

  /** Before posting a need, show what is already available: often nothing needs to be asked. */
  private donsRes = rxResource({
    params: () => this.sousCategorieId()
      ? { id: this.sousCategorieId(), niveau: this.niveauScolaire() || undefined } : undefined,
    stream: ({ params }) => this.matching.dons(params.id, params.niveau)
  });
  /** Items of the chosen kind already on offer (null = not asked yet, or the lookup failed). */
  donsMatch = computed<MatchCount | null>(() => this.donsRes.hasValue() ? this.donsRes.value() : null);

  private sousCategorie = computed(() =>
    (this.selectedCategorie()?.sousCategories || []).find((s: any) => String(s.id) === String(this.sousCategorieId())));

  /** "Autre" is chosen: no alerts are sent for it, so the item must be named. */
  autre = computed(() => !!this.sousCategorie()?.autre);

  sousCategorieNom = computed<string>(() => this.sousCategorie()?.nom ?? '');

  onCategorieChange(): void {
    this.sousCategorieId.set(null);
  }

  onSubmit(): void {
    this.errorMessage.set('');
    if (this.autre() && !this.articleNom().trim()) {
      this.errorMessage.set(tr('ask.nameNeeded'));
      return;
    }
    this.loading.set(true);

    const demande = {
      type: 'LIBRE',
      sousCategorieId: this.sousCategorieId(),
      niveauScolaire: this.niveauScolaire(),
      articleNom: this.articleNom(),
      justification: this.justification(),
      details: this.details()
    };
    this.demandeService.createDemande(demande).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigateByUrl('/', {
        skipLocationChange: true
      }).then(() => {

        this.router.navigate([
          '/beneficiaire/mes-demandes'
        ]);

      });
      },
      error: (err) => {
        this.loading.set(false);
        if (err.status === 401 || err.status === 403) {
          this.errorMessage.set(tr('ask.expired'));
        } else {
          this.errorMessage.set(err.error?.message || tr('ask.failed'));
        }
      }
    });
  }
}