import { GovPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';
import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';

import { IconComponent } from '../../../_shared/icon/icon.component';
import { MatchCount, MatchingService } from '../../../_services/matching.service';
import { ETATS } from '../../../_helpers/etat';
import { GOUVERNORATS } from '../../../_helpers/regions';

@Component({
  selector: 'app-ajouter-don',
  standalone: true,
  imports: [FormsModule, CommonModule, IconComponent, RouterLink, CategoryPipe, TranslatePipe, GovPipe],
  templateUrl: './ajouter-don.component.html',
  styleUrl: './ajouter-don.component.css'
})
export class AjouterDonComponent implements OnInit {
  categories: any[] = [];
  sousCategories: any[] = [];
  selectedCategorieId = '';
  selectedSousCategorieId = '';
  quantite: number | null = null;
  regionDisponibilite = '';
  articleNom = '';
  /** Up to MAX_PHOTOS photos; the first one is the main photo shown everywhere. */
  photos: { file: File; preview: string }[] = [];
  readonly MAX_PHOTOS = 5;
  /** Set when the donor answers a family's general request from "Besoins". */
  besoin: { id: number; nom: string; article: string } | null = null;
  loading = false;
  errorMessage = '';
  successMessage = '';

  readonly regions = GOUVERNORATS;

  readonly etats = ETATS;
  etat = '';

  /** Families currently looking for the chosen kind of item (null = not asked yet). */
  besoinsMatch: MatchCount | null = null;

  constructor(public http: HttpClient, public router: Router, private route: ActivatedRoute,
              private matching: MatchingService) {}

  /** Refreshes the "people looking for this item" hint. */
  refreshBesoins(): void {
    if (!this.selectedSousCategorieId || this.besoin) { this.besoinsMatch = null; return; }
    this.matching.besoins(this.selectedSousCategorieId, this.regionDisponibilite || undefined).subscribe({
      next: c => this.besoinsMatch = c,
      error: () => this.besoinsMatch = null
    });
  }

  ngOnInit() {
    this.http.get<any[]>(`${environment.apiUrl}/dons/categories`).subscribe({
      next: (data) => {
        this.categories = data;
        this.applyBesoinPrefill();
      },
      error: () => this.errorMessage = tr('give.catErr')
    });
  }

  onCategorieChange() {
    this.selectedSousCategorieId = '';
    this.besoinsMatch = null;
    const cat = this.categories.find(c => c.id == this.selectedCategorieId);
    this.sousCategories = cat?.sousCategories ?? [];
  }

  /** Pre-fills the form when coming from a family's request (query params set by "Besoins"). */
  private applyBesoinPrefill(): void {
    const q = this.route.snapshot.queryParamMap;
    const id = Number(q.get('besoinId'));
    if (!id) return;
    this.besoin = { id, nom: q.get('pour') || tr('give.someone'), article: q.get('article') || '' };
    if (this.besoin.article) this.articleNom = this.besoin.article;
    const scId = Number(q.get('sousCategorieId'));
    if (scId) {
      const cat = this.categories.find(c => (c.sousCategories || []).some((sc: any) => sc.id === scId));
      if (cat) {
        this.selectedCategorieId = cat.id;
        this.sousCategories = cat.sousCategories ?? [];
        this.selectedSousCategorieId = String(scId);
      }
    }
  }

  onPhotoSelected(event: any) {
    this.addFiles(Array.from(event.target.files ?? []));
    event.target.value = '';          // allow re-selecting the same file
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.addFiles(Array.from(event.dataTransfer?.files ?? []));
  }

  private addFiles(files: File[]) {
    this.errorMessage = '';
    const images = files.filter(f => f.type.startsWith('image/') && !f.type.includes('svg'));
    if (images.length < files.length) {
      this.errorMessage = tr('give.badType');
    }
    const room = this.MAX_PHOTOS - this.photos.length;
    if (images.length > room) {
      this.errorMessage = tr('give.max', { n: this.MAX_PHOTOS });
    }
    for (const file of images.slice(0, Math.max(room, 0))) {
      if (file.size > 10 * 1024 * 1024) {
        this.errorMessage = tr('give.tooBig', { f: file.name });
        continue;
      }
      const entry = { file, preview: '' };
      this.photos.push(entry);
      const reader = new FileReader();
      reader.onload = (e: any) => entry.preview = e.target.result;
      reader.readAsDataURL(file);
    }
  }

  removePhoto(index: number) {
    this.photos.splice(index, 1);
  }

  /** Moves a photo to the front so it becomes the cover shown everywhere. */
  makeCover(index: number) {
    if (index === 0) return;
    const [p] = this.photos.splice(index, 1);
    this.photos.unshift(p);
  }

  onSubmit() {
    this.errorMessage = '';
    if (!this.selectedSousCategorieId || !this.quantite ||
        !this.regionDisponibilite || !this.articleNom.trim() || !this.etat) {
      this.errorMessage = tr('give.fill');
      return;
    }

    if (this.photos.length === 0) {
      this.errorMessage = tr('give.needPhoto');
      return;
    }

    this.loading = true;

    const formData = new FormData();
    formData.append('don', new Blob([JSON.stringify({
      articleNom: this.articleNom,
      sousCategorieId: this.selectedSousCategorieId,
      quantite: this.quantite,
      regionDisponibilite: this.regionDisponibilite,
      etat: this.etat,
      besoinId: this.besoin?.id ?? null
    })], { type: 'application/json' }));
    this.photos.forEach(p => formData.append('photos', p.file));

    this.http.post(`${environment.apiUrl}/dons/materiel`, formData).subscribe({
      next: () => {
        this.loading = false;
        this.successMessage = this.besoin
          ? tr('give.thanksTo', { name: this.besoin.nom })
          : tr('give.thanks');
        setTimeout(() => this.router.navigate(this.besoin ? ['/donateur/messages', this.besoin.id] : ['/donateur/mes-dons']), 1500);
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.error?.message || tr('err.generic');
      }
    });
  }
}
