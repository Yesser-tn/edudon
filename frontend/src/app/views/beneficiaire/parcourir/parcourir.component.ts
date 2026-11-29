import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { DonService } from '../../../_services/don.service';
import { DemandeService } from '../../../_services/demande.service';
import { AuthService } from '../../../_services/auth.service';
import { environment } from '../../../environments/environment';
import { Subscription } from 'rxjs';
import { confianceDonateur, membreDepuis, prenomInitiale } from '../../../_helpers/confiance';
import { etatLabel } from '../../../_helpers/etat';
import { timeAgo } from '../../../_helpers/time-ago';
import { GovPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';

import { PhotoGalleryComponent } from '../../../_shared/photo-gallery/photo-gallery.component';

import { IconComponent } from '../../../_shared/icon/icon.component';

import { ReportDialogComponent } from '../../../_shared/report-dialog/report-dialog.component';
import { ToastrService } from 'ngx-toastr';

@Component({
  selector: 'app-parcourir',
  standalone: true,
  imports: [CommonModule, FormsModule, PhotoGalleryComponent, IconComponent, ReportDialogComponent, TranslatePipe, CategoryPipe, GovPipe],
  templateUrl: './parcourir.component.html',
  styleUrl: './parcourir.component.css'
})
export class ParcourirComponent implements OnInit, OnDestroy {

  dons: any[] = [];
  /** Don currently being reported (null = dialog closed). */
  reporting: { id: number; title: string } | null = null;
  categories: any[] = [];
  apiUrl = environment.apiUrl;
  viewMode: 'grid' | 'list' = 'grid';
  /** Photos shown in the full-screen gallery (null = closed). */
  gallery: { photos: string[]; title: string } | null = null;

  filters = {
    categorieId: '' as any,
    search: ''
  };

  loading = true;
  private subscriptions: Subscription[] = [];

  // Donor track record helpers (template)
  readonly confianceDonateur = confianceDonateur;
  readonly membreDepuis = membreDepuis;
  readonly prenomInitiale = prenomInitiale;
  readonly etatLabel = etatLabel;

  /** "Disponibilité confirmée il y a 3 j" (publication counts as a confirmation). */
  fraicheur(don: any): string {
    return don.dateConfirmation ? tr('find.fresh', { ago: timeAgo(don.dateConfirmation) }) : '';
  }

  constructor(
    private donService: DonService,
    private demandeService: DemandeService,
    private authService: AuthService,
    private route: ActivatedRoute,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    // Links from a matching alert or the need form arrive with ?search=<article>.
    this.filters.search = this.route.snapshot.queryParamMap.get('search') ?? this.filters.search;
    this.loadInitialData();
    this.subscriptions.push(
      this.authService.authChange$.subscribe(() => this.reloadData())
    );
    this.subscriptions.push(
      this.route.params.subscribe(() => this.reloadData())
    );
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(s => s.unsubscribe());
  }

  reloadData(): void {
    this.dons = [];
    this.loading = true;
    this.loadInitialData();
  }

  loadInitialData(): void {
    this.donService.getCategories().subscribe(cats => this.categories = cats);
    this.applyFilters();
  }

  applyFilters(): void {
    this.dons = [];
    this.loading = true;
    this.donService.getFilteredDons(
      this.filters.categorieId || undefined,
      this.filters.search || undefined
    ).subscribe({
      next: (data) => { this.dons = data; this.loading = false; },
      error: () => this.loading = false
    });
  }

  demanderDon(don: any): void {
    if (don.isLoading || !don.canRequest) return;
    don.isLoading = true;

    const request = {
      type: 'SPECIFIQUE',
      donId: don.id,
      justification: `Demande pour ${don.articleNom || don.sousCategorie}`,   // i18n-ignore: stored text
      details: ''
    };

    this.demandeService.createDemande(request).subscribe({
      next: () => {
        this.showToast(tr('find.sent'), 'success');
        don.demandeStatut = 'EN_ATTENTE';
        don.canRequest = false;
        don.isLoading = false;
      },
      error: (err) => {
        don.isLoading = false;
        if (err.status === 401) {
          this.showToast(tr('err.session'), 'error');
        } else if (err.status === 400 || err.status === 403) {
          // The server explains why (already requested, own don, not allowed in this space…).
          this.showToast(err.error?.message || tr('find.notSent'), 'error');
        } else {
          this.showToast(tr('err.server'), 'error');
        }
      }
    });
  }

  photosOf(don: any): string[] {
    const list: string[] = don.photos?.length ? don.photos : (don.photoUrl ? [don.photoUrl] : []);
    return list.map(u => this.apiUrl + u);
  }

  openGallery(don: any): void {
    const photos = this.photosOf(don);
    if (photos.length) this.gallery = { photos, title: don.articleNom || '' };
  }

  openReport(don: any): void {
    this.reporting = { id: don.id, title: don.articleNom || don.sousCategorie || tr('find.thisItem') };
  }

  /** The member won't see this don again; thank them quietly. */
  onReported(message: string): void {
    const id = this.reporting?.id;
    this.reporting = null;
    this.dons = this.dons.filter(d => d.id !== id);
    this.showToast(message, 'success');
  }

  closeGallery(): void {
    this.gallery = null;
  }

  showToast(message: string, type: 'success' | 'error'): void {
    if (type === 'success') this.toastr.success(message);
    else this.toastr.error(message);
  }
}
