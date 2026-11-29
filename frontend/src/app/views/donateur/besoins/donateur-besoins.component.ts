import { GovPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { levelLabel } from '../../../_helpers/etat';
import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DemandeService } from '../../../_services/demande.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-donateur-besoins',
  standalone: true,
  imports: [CommonModule, CategoryPipe, TranslatePipe, GovPipe],
  templateUrl: './donateur-besoins.component.html'
})
export class DonateurBesoinsComponent implements OnInit {

  besoins: any[] = [];
  loading = true;
  confirmingId: number | null = null;   // which card is in confirm mode

  constructor(
    private demandeService: DemandeService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadBesoins();
  }

  loadBesoins(): void {
    this.loading = true;
    this.demandeService.getLibreDemandes().subscribe({
      next: (data) => {
        this.besoins = data;
        this.loading = false;
      },
      error: () => this.loading = false
    });
  }

  readonly levelLabel = levelLabel;

  // Opens the inline confirmation panel for a card
  startConfirm(besoin: any): void {
    this.confirmingId = besoin.id;
  }

  // Closes the inline confirmation panel without navigating
  cancelConfirm(): void {
    this.confirmingId = null;
  }

  /** Opens the donation form pre-filled for this family; the new don is reserved for them. */
  repondre(besoin: any): void {
    this.confirmingId = null;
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