import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';

import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { DonService } from '../../../_services/don.service';
import { DemandeService } from '../../../_services/demande.service';
import { AuthService } from '../../../_services/auth.service';
import { environment } from '../../../environments/environment';
import { confianceDonateur, membreDepuis, prenomInitiale } from '../../../_helpers/confiance';
import { etatLabel } from '../../../_helpers/etat';
import { timeAgo } from '../../../_helpers/time-ago';
import { GovPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';

import { PhotoGalleryComponent } from '../../../_shared/photo-gallery/photo-gallery.component';

import { IconComponent } from '../../../_shared/icon/icon.component';

import { ReportDialogComponent } from '../../../_shared/report-dialog/report-dialog.component';
import { ToastrService } from 'ngx-toastr';
import { skip } from 'rxjs';
import { MiniaturePipe } from '../../../_shared/miniature.pipe';
import { GOUVERNORATS, gouvernoratOf } from '../../../_helpers/regions';

@Component({
    selector: 'app-parcourir',
    imports: [MiniaturePipe, FormsModule, PhotoGalleryComponent, IconComponent, ReportDialogComponent, TranslatePipe, CategoryPipe, GovPipe],
    templateUrl: './parcourir.component.html',
    styleUrl: './parcourir.component.css'
})
export class ParcourirComponent {
  private donService = inject(DonService);
  private demandeService = inject(DemandeService);
  private authService = inject(AuthService);
  private route = inject(ActivatedRoute);
  private toastr = inject(ToastrService);


  /** Don currently being reported (null = dialog closed). */
  reporting = signal<{ id: number; title: string } | null>(null);
  categories = toSignal(this.donService.getCategories(), { initialValue: [] as any[] });
  apiUrl = environment.apiUrl;
  viewMode = signal<'grid' | 'list'>('grid');
  /** Photos shown in the full-screen gallery (null = closed). */
  gallery = signal<{ photos: string[]; title: string } | null>(null);

  /** Bound to the filter fields; applied on Enter, on category change or with the button. */
  filters = {
    categorieId: '' as any,
    // Links from a matching alert or the need form arrive with ?search=<article>.
    search: this.route.snapshot.queryParamMap.get('search') ?? '',
    region: ''
  };
  readonly regions = GOUVERNORATS;
  /** The filters actually applied to the list (null until the member's governorate is known). */
  query = signal<typeof this.filters | null>(null);

  private results = rxResource({
    params: () => this.query() ?? undefined,
    stream: ({ params }) => this.donService.getFilteredDons(
      params.categorieId || undefined, params.search || undefined, params.region || undefined)
  });
  dons = computed<any[]>(() => this.results.hasValue() ? this.results.value() : []);
  loading = computed(() => this.query() === null || this.results.isLoading());

  constructor() {
    // Start with what is near the member: their own governorate, when the profile names one.
    this.authService.getCurrentUser().pipe(takeUntilDestroyed()).subscribe({
      next: user => { this.filters.region = gouvernoratOf(user?.region); this.query.set({ ...this.filters }); },
      error: () => this.query.set({ ...this.filters })
    });
    // What may be requested depends on who is signed in, and on the route.
    this.authService.authChange$.pipe(takeUntilDestroyed()).subscribe(() => this.reloadData());
    this.route.params.pipe(skip(1), takeUntilDestroyed()).subscribe(() => this.reloadData());
  }

  // Donor track record helpers (template)
  readonly confianceDonateur = confianceDonateur;
  readonly membreDepuis = membreDepuis;
  readonly prenomInitiale = prenomInitiale;
  readonly etatLabel = etatLabel;

  /** "Disponibilité confirmée il y a 3 j" (publication counts as a confirmation). */
  fraicheur(don: any): string {
    return don.dateConfirmation ? tr('find.fresh', { ago: timeAgo(don.dateConfirmation) }) : '';
  }

  reloadData(): void {
    this.results.reload();
  }

  /** From the empty state: drop the governorate and show the whole country. */
  showAllRegions(): void {
    this.filters.region = '';
    this.applyFilters();
  }

  applyFilters(): void {
    const next = { ...this.filters };
    const current = this.query();
    if (!current) return;      // the first load has not started yet
    if (next.categorieId === current.categorieId && next.search === current.search && next.region === current.region) {
      this.results.reload();   // same filters again: still refresh
    } else {
      this.query.set(next);    // new filters: the resource loads by itself
    }
  }

  /** Changes one don in the list (the cards show its request state). */
  private patchDon(id: number, patch: any): void {
    this.results.value.update(list => (list ?? []).map(d => d.id === id ? { ...d, ...patch } : d));
  }

  demanderDon(don: any): void {
    if (don.isLoading || !don.canRequest) return;
    this.patchDon(don.id, { isLoading: true });

    const request = {
      type: 'SPECIFIQUE',
      donId: don.id,
      justification: `Demande pour ${don.articleNom || don.sousCategorie}`,   // i18n-ignore: stored text
      details: ''
    };

    this.demandeService.createDemande(request).subscribe({
      next: () => {
        this.showToast(tr('find.sent'), 'success');
        this.patchDon(don.id, { demandeStatut: 'EN_ATTENTE', canRequest: false, isLoading: false });
      },
      error: (err) => {
        this.patchDon(don.id, { isLoading: false });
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
    if (photos.length) this.gallery.set({ photos, title: don.articleNom || '' });
  }

  openReport(don: any): void {
    this.reporting.set({ id: don.id, title: don.articleNom || don.sousCategorie || tr('find.thisItem') });
  }

  /** The member won't see this don again; thank them quietly. */
  onReported(message: string): void {
    const id = this.reporting()?.id;
    this.reporting.set(null);
    this.results.value.update(list => (list ?? []).filter(d => d.id !== id));
    this.showToast(message, 'success');
  }

  closeGallery(): void {
    this.gallery.set(null);
  }

  showToast(message: string, type: 'success' | 'error'): void {
    if (type === 'success') this.toastr.success(message);
    else this.toastr.error(message);
  }
}
