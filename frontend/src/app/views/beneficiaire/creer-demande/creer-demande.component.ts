import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DonService } from '../../../_services/don.service';
import { DemandeService } from '../../../_services/demande.service';
import { MatchCount, MatchingService } from '../../../_services/matching.service';

@Component({
  selector: 'app-creer-demande',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CategoryPipe, TranslatePipe],
  templateUrl: './creer-demande.component.html'
})
export class CreerDemandeComponent implements OnInit {

  categories: any[] = [];
  selectedCategorie: any = null;
  loading = false;
  errorMessage = '';

  demande = {
    type: 'LIBRE',
    sousCategorieId: null as any,
    niveauScolaire: '',
    articleNom: '',
    justification: '',
    details: ''
  };

  /** Items of the chosen kind already on offer (null = not asked yet). */
  donsMatch: MatchCount | null = null;

  constructor(
    private donService: DonService,
    private demandeService: DemandeService,
    private matching: MatchingService,
    private router: Router
  ) {}

  /** Before posting a need, show what is already available: often nothing needs to be asked. */
  refreshDons(): void {
    const id = this.demande.sousCategorieId;
    if (!id) { this.donsMatch = null; return; }
    this.matching.dons(id, this.demande.niveauScolaire || undefined).subscribe({
      next: c => this.donsMatch = c,
      error: () => this.donsMatch = null
    });
  }

  /** "Autre" is chosen: no alerts are sent for it, so the item must be named. */
  get autre(): boolean {
    return !!(this.selectedCategorie?.sousCategories || []).find((s: any) => String(s.id) === String(this.demande.sousCategorieId))?.autre;
  }

  get sousCategorieNom(): string {
    const sc = (this.selectedCategorie?.sousCategories || []).find((s: any) => String(s.id) === String(this.demande.sousCategorieId));
    return sc?.nom ?? '';
  }

  ngOnInit(): void {
    this.donService.getCategories().subscribe(cats => this.categories = cats);
  }

  onCategorieChange(): void {
    this.demande.sousCategorieId = null;
    this.donsMatch = null;
  }

  onSubmit(): void {
    this.errorMessage = '';
    if (this.autre && !this.demande.articleNom.trim()) {
      this.errorMessage = tr('ask.nameNeeded');
      return;
    }
    this.loading = true;

    this.demandeService.createDemande(this.demande).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigateByUrl('/', {
        skipLocationChange: true
      }).then(() => {

        this.router.navigate([
          '/beneficiaire/mes-demandes'
        ]);

      });
      },
      error: (err) => {
        this.loading = false;
        if (err.status === 401 || err.status === 403) {
          this.errorMessage = tr('ask.expired');
        } else {
          this.errorMessage = err.error?.message || tr('ask.failed');
        }
      }
    });
  }
}