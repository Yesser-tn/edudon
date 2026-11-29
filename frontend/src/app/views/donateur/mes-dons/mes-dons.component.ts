import { DateFrPipe, GovPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';
import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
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

@Component({
  selector: 'app-mes-dons',
  templateUrl: './mes-dons.component.html',
  styleUrls: ['./mes-dons.component.css'],
  standalone: true,
  imports: [CommonModule, FormsModule, PhotoGalleryComponent, IconComponent, TranslatePipe, CategoryPipe, GovPipe, DateFrPipe]
})
export class MesDonsComponent implements OnInit {

  dons: any[] = [];
  filteredDons: any[] = [];          // what the template iterates over

  selectedDon: any = null;
  isModalOpen = false;
  isEditMode = false;
  /** Edit mode: existing photos the donor removes, and new files to add. */
  removedPhotos: string[] = [];
  newPhotos: { file: File; preview: string }[] = [];
  readonly MAX_PHOTOS = 5;
  viewMode: 'grid' | 'list' = 'list';
  gallery: { photos: string[]; index: number; title: string } | null = null;

  // ── Search & filter state ─────────────────────────────────────────────────
  searchQuery  = '';
  activeStatus = '';    // '' | 'EN_ATTENTE' | 'DISPONIBLE' | 'ASSIGNE' | 'DISTRIBUE'

  readonly statuses = [
    { value: 'EN_ATTENTE', color: 'yellow' },
    { value: 'DISPONIBLE', color: 'green'  },
    { value: 'ASSIGNE',    color: 'blue'   },
    { value: 'DISTRIBUE',  color: 'gray'   },
  ];

  apiUrl       = environment.apiUrl;
  imageBaseUrl = environment.apiUrl;

  constructor(
    private http: HttpClient,
    private router: Router,
    private donService: DonService,
    private toastr: ToastrService,
    private confirm: ConfirmService
  ) {}

  ngOnInit(): void {
    this.loadMesDons();
  }

  // ── Search / filter ────────────────────────────────────────────────────────

  applyFilters() {
    const q = this.searchQuery.toLowerCase().trim();

    this.filteredDons = this.dons.filter(don => {
      // Status filter
      if (this.activeStatus && don.statut !== this.activeStatus) return false;

      // Text search across relevant fields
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
  }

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

  // ── Original functions (unchanged) ────────────────────────────────────────

  loadMesDons() {
    this.donService.getMesDonsMateriel().subscribe({
      next: (data) => {
        this.dons = data;
        this.applyFilters();          // initialise filteredDons
      },
      error: (err) => console.error(err)
    });
  }

  /** One click keeps the listing honest: the don stays visible (or comes back). */
  confirmerDisponible(don: any) {
    this.donService.confirmerDisponible(don.id).subscribe({
      next: (updated) => {
        // The card itself shows the change: no toast needed.
        this.dons = this.dons.map(d => d.id === don.id ? { ...d, ...updated } : d);
        this.applyFilters();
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
        this.dons = this.dons.filter(d => d.id !== id);
        this.applyFilters();
        this.closeModal();
        this.toastr.success(tr('dons.done'));
      },
      error: (err) => this.toastr.error(err.error?.message || tr('dons.archErr'))
    });
  }

  openModal(don: any) {
    this.selectedDon = { ...don };
    this.isEditMode  = false;
    this.isModalOpen = true;
  }

  openEditModal(don: any) {
    this.selectedDon  = { ...don };
    this.isEditMode   = true;
    this.isModalOpen  = true;
    this.removedPhotos = [];
    this.newPhotos = [];
  }

  closeModal() {
    this.isModalOpen  = false;
    this.selectedDon  = null;
    this.isEditMode   = false;
    this.removedPhotos = [];
    this.newPhotos = [];
  }

  /** Current photos of a don (cover first), falling back to the single legacy photo. */
  photosOf(don: any): string[] {
    return don?.photos?.length ? don.photos : (don?.photoUrl ? [don.photoUrl] : []);
  }

  /** Photos kept while editing (existing minus removed). */
  get keptPhotos(): string[] {
    return this.photosOf(this.selectedDon).filter(u => !this.removedPhotos.includes(u));
  }

  get photoSlotsLeft(): number {
    return this.MAX_PHOTOS - this.keptPhotos.length - this.newPhotos.length;
  }

  toggleRemove(url: string) {
    this.removedPhotos = this.removedPhotos.includes(url)
      ? this.removedPhotos.filter(u => u !== url)
      : [...this.removedPhotos, url];
  }

  onFileSelected(event: any) {
    const files: File[] = Array.from(event.target.files ?? []);
    event.target.value = '';
    for (const file of files) {
      if (this.photoSlotsLeft <= 0) {
        this.toastr.warning(tr('give.max', { n: this.MAX_PHOTOS }));
        break;
      }
      if (!file.type.startsWith('image/') || file.type.includes('svg')) {
        this.toastr.error(tr('give.notImage', { f: file.name }));
        continue;
      }
      const entry = { file, preview: '' };
      this.newPhotos.push(entry);
      const reader = new FileReader();
      reader.onload = (e: any) => entry.preview = e.target.result;
      reader.readAsDataURL(file);
    }
  }

  removeNewPhoto(i: number) {
    this.newPhotos.splice(i, 1);
  }

  readonly etats = ETATS;
  readonly etatLabel = etatLabel;

  /** Governorates, plus the current value when an older don used free text (so it is not lost). */
  get regionOptions(): readonly string[] {
    const current = this.selectedDon?.regionDisponibilite;
    return current && !GOUVERNORATS.includes(current) ? [current, ...GOUVERNORATS] : GOUVERNORATS;
  }

  updateDon() {
    const formData = new FormData();
    const donData = {
      quantite:             this.selectedDon.quantite,
      regionDisponibilite:  this.selectedDon.regionDisponibilite,
      etat:                 this.selectedDon.etat || null,
      removePhotos:         this.removedPhotos
    };
    formData.append('don', new Blob([JSON.stringify(donData)], { type: 'application/json' }));
    this.newPhotos.forEach(p => formData.append('photos', p.file));
    this.http.put<any>(`${this.apiUrl}/dons/${this.selectedDon.id}`, formData).subscribe({
      next: (updated) => {
        this.dons = this.dons.map(d => d.id === updated.id ? updated : d);
        this.applyFilters();
        this.closeModal();
        this.toastr.success(tr('dons.saved'));
      },
      error: (err) => this.toastr.error(err.error?.message || tr('dons.saveErr'))
    });
  }

  openGallery(don: any, index = 0) {
    const photos = this.photosOf(don).map(u => this.imageBaseUrl + u);
    if (photos.length) this.gallery = { photos, index, title: don.articleNom || '' };
  }

  closeGallery() {
    this.gallery = null;
  }
}