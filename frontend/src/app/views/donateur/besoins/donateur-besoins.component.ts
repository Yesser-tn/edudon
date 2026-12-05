import { GovPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { levelLabel } from '../../../_helpers/etat';
import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';

import { DemandeService } from '../../../_services/demande.service';
import { Router } from '@angular/router';
import { AuthService } from '../../../_services/auth.service';
import { GOUVERNORATS, gouvernoratOf } from '../../../_helpers/regions';

@Component({
    selector: 'app-donateur-besoins',
    imports: [CategoryPipe, TranslatePipe, GovPipe, FormsModule],
    templateUrl: './donateur-besoins.component.html'
})
export class DonateurBesoinsComponent {
  private demandeService = inject(DemandeService);
  private router = inject(Router);

  readonly regions = GOUVERNORATS;
  /** Governorate shown ('' = all of Tunisia). Starts on the donor's own. */
  region = signal('');
  /** False until the donor's governorate is known, so the list does not first show everyone. */
  private regionKnown = signal(false);

  /** Open requests from people in need (general needs, not tied to one don). */
  private libres = rxResource({ stream: () => this.demandeService.getLibreDemandes() });
  all = computed<any[]>(() => this.libres.hasValue() ? this.libres.value() : []);
  besoins = computed<any[]>(() => {
    const region = this.region();
    return region ? this.all().filter(b => gouvernoratOf(b.beneficiaireRegion) === region) : this.all();
  });
  loading = computed(() => !this.regionKnown() || this.libres.isLoading());

  constructor() {
    inject(AuthService).getCurrentUser().pipe(takeUntilDestroyed()).subscribe({
      next: user => { this.region.set(gouvernoratOf(user?.region)); this.regionKnown.set(true); },
      error: () => this.regionKnown.set(true)
    });
  }
  confirmingId = signal<number | null>(null);

  readonly levelLabel = levelLabel;

  // Opens the inline confirmation panel for a card
  startConfirm(besoin: any): void {
    this.confirmingId.set(besoin.id);
  }

  // Closes the inline confirmation panel without navigating
  cancelConfirm(): void {
    this.confirmingId.set(null);
  }

  /** Opens the donation form pre-filled for this person; the new don is reserved for them. */
  repondre(besoin: any): void {
    this.confirmingId.set(null);
    this.router.navigate(['/donateur/ajouter-don'], {
      queryParams: {
        besoinId: besoin.id,
        sousCategorieId: besoin.sousCategorieId ?? null,
        article: besoin.articleNom ?? '',
        pour: [besoin.beneficiairePrenom, besoin.beneficiaireNom].filter(Boolean).join(' ')
      }
    });
  }
}