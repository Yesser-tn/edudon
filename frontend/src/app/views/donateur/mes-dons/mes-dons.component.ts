import { DateFrPipe, GovPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';
import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';

import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DonService } from '../../../_services/don.service';
import { ETATS, etatLabel } from '../../../_helpers/etat';
import { GOUVERNORATS } from '../../../_helpers/regions';
import { environment } from '../../../environments/environment';

import { ToastrService } from 'ngx-toastr';
import { PhotoGalleryComponent } from '../../../_shared/photo-gallery/photo-gallery.component';

import { IconComponent } from '../../../_shared/icon/icon.component';
import { ConfirmService } from '../../../_shared/feedback/confirm.service';
import { MiniaturePipe } from '../../../_shared/miniature.pipe';

@Component({
    selector: 'app-mes-dons',
    templateUrl: './mes-dons.component.html',
    styleUrls: ['./mes-dons.component.css'],
    imports: [MiniaturePipe, FormsModule, PhotoGalleryComponent, IconComponent, TranslatePipe, CategoryPipe, GovPipe, DateFrPipe]
})
export class MesDonsComponent {
  private http = inject(HttpClient);
  private router = inject(Router);
  private donService = inject(DonService);
  private toastr = inject(ToastrService);
  private confirm = inject(ConfirmService);


  private mine = rxResource({ stream: () => this.donService.getMesDonsMateriel() });
  dons = computed<any[]>(() => this.mine.hasValue() ? this.mine.value() : []);

  selectedDon = signal<any>(null);
  isModalOpen = signal(false);
  isEditMode = signal(false);
  /** Edit mode: existing photos the donor removes, and new files to add. */
  removedPhotos = signal<string[]>([]);
  newPhotos = signal<{ file: File; preview: string }[]>([]);
  readonly MAX_PHOTOS = 5;
  viewMode = signal<'grid' | 'list'>('list');
  gallery = signal<{ photos: string[]; index: number; title: string } | null>(null);

  // ── Search & filter state ─────────────────────────────────────────────────
  searchQuery  = signal('');
  activeStatus = signal('');    // '' | 'EN_ATTENTE' | 'DISPONIBLE' | 'ASSIGNE' | 'DISTRIBUE'

  /** What the template iterates over. */
  filteredDons = computed(() => {
    const q = this.searchQuery().toLowerCase().trim();
    const status = this.activeStatus();
    return this.dons().filter(don => {
      if (status && don.statut !== status) return false;
      if (q) {
        const haystack = [
          don.articleNom,
          don.categorie,
          don.sousCategorie,
          don.regionDisponibilite,
          don.niveauScolaire,
        ].join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  });

  readonly statuses = [
    { value: 'EN_ATTENTE', color: 'yellow' },
    { value: 'DISPONIBLE', color: 'green'  },
    { value: 'ASSIGNE',    color: 'blue'   },
    { value: 'DISTRIBUE',  color: 'gray'   },
  ];

  apiUrl       = environment.apiUrl;
  imageBaseUrl = environment.apiUrl;

  // ── Status helpers ─────────────────────────────────────────────────────────

  getStatusLabel(statut: string): string {
    return statut ? tr('ds.' + statut) : '';
  }

  getStatusClass(statut: string): string {
    switch (statut) {
      case 'EN_ATTENTE': return 'yellow';
      case 'DISPONIBLE': return 'green';
      case 'ASSIGNE':    return 'blue';
      case 'DISTRIBUE':  return 'gray';
      default: return 'gray';
    }
  }

  /** Replaces one don in the loaded list (or drops it when `updated` is null). */
  private patchDon(id: number, updated: any | null) {
    this.mine.value.update(list => (list ?? []).flatMap(d => d.id !== id ? [d] : updated ? [updated] : []));
  }

  /** One click keeps the listing honest: the don stays visible (or comes back). */
  confirmerDisponible(don: any) {
    this.donService.confirmerDisponible(don.id).subscribe({
      next: (updated) => {
        // The card itself shows the change: no toast needed.
        this.patchDon(don.id, { ...don, ...updated });
      },
      error: (err) => this.toastr.error(err.error?.message || tr('dons.confErr'))
    });
  }

  async archiveDon(id: number) {
    const ok = await this.confirm.ask({
      title: tr('dons.q'), message: tr('dons.qMsg'),
      confirmLabel: tr('dons.archive'), tone: 'danger'
    });
    if (!ok) return;
    this.donService.archiveDon(id).subscribe({
      next: () => {
        this.patchDon(id, null);
        this.closeModal();
        this.toastr.success(tr('dons.done'));
      },
      error: (err) => this.toastr.error(err.error?.message || tr('dons.archErr'))
    });
  }

  openModal(don: any) {
    this.selectedDon.set({ ...don });
    this.isEditMode.set(false);
    this.isModalOpen.set(true);
  }

  openEditModal(don: any) {
    // A copy: the edit form binds straight to its fields with ngModel.
    this.selectedDon.set({ ...don });
    this.isEditMode.set(true);
    this.isModalOpen.set(true);
    this.removedPhotos.set([]);
    this.newPhotos.set([]);
  }

  closeModal() {
    this.isModalOpen.set(false);
    this.selectedDon.set(null);
    this.isEditMode.set(false);
    this.removedPhotos.set([]);
    this.newPhotos.set([]);
  }

  /** Current photos of a don (cover first), falling back to the single legacy photo. */
  photosOf(don: any): string[] {
    return don?.photos?.length ? don.photos : (don?.photoUrl ? [don.photoUrl] : []);
  }

  /** Photos kept while editing (existing minus removed). */
  keptPhotos = computed(() =>
    this.photosOf(this.selectedDon()).filter(u => !this.removedPhotos().includes(u)));

  photoSlotsLeft = computed(() =>
    this.MAX_PHOTOS - this.keptPhotos().length - this.newPhotos().length);

  toggleRemove(url: string) {
    this.removedPhotos.update(list => list.includes(url) ? list.filter(u => u !== url) : [...list, url]);
  }

  onFileSelected(event: any) {
    const files: File[] = Array.from(event.target.files ?? []);
    event.target.value = '';
    for (const file of files) {
      if (this.photoSlotsLeft() <= 0) {
        this.toastr.warning(tr('give.max', { n: this.MAX_PHOTOS }));
        break;
      }
      if (!file.type.startsWith('image/') || file.type.includes('svg')) {
        this.toastr.error(tr('give.notImage', { f: file.name }));
        continue;
      }
      const entry = { file, preview: '' };
      this.newPhotos.update(list => [...list, entry]);
      const reader = new FileReader();
      reader.onload = (e: any) => this.newPhotos.update(list =>
        list.map(p => p === entry ? { ...p, preview: e.target.result } : p));
      reader.readAsDataURL(file);
    }
  }

  removeNewPhoto(i: number) {
    this.newPhotos.update(list => list.filter((_, j) => j !== i));
  }

  readonly etats = ETATS;
  readonly etatLabel = etatLabel;

  /** Governorates, plus the current value when an older don used free text (so it is not lost). */
  regionOptions = computed<readonly string[]>(() => {
    const current = this.selectedDon()?.regionDisponibilite;
    return current && !GOUVERNORATS.includes(current) ? [current, ...GOUVERNORATS] : GOUVERNORATS;
  });

  updateDon() {
    const don = this.selectedDon();
    const formData = new FormData();
    const donData = {
      quantite:             don.quantite,
      regionDisponibilite:  don.regionDisponibilite,
      etat:                 don.etat || null,
      removePhotos:         this.removedPhotos()
    };
    formData.append('don', new Blob([JSON.stringify(donData)], { type: 'application/json' }));
    this.newPhotos().forEach(p => formData.append('photos', p.file));
    this.http.put<any>(`${this.apiUrl}/dons/${don.id}`, formData).subscribe({
      next: (updated) => {
        this.patchDon(updated.id, updated);
        this.closeModal();
        this.toastr.success(tr('dons.saved'));
      },
      error: (err) => this.toastr.error(err.error?.message || tr('dons.saveErr'))
    });
  }

  openGallery(don: any, index = 0) {
    const photos = this.photosOf(don).map(u => this.imageBaseUrl + u);
    if (photos.length) this.gallery.set({ photos, index, title: don.articleNom || '' });
  }

  closeGallery() {
    this.gallery.set(null);
  }
}