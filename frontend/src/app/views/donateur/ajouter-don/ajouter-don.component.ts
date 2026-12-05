import { GovPipe, TranslatePipe } from '../../../_i18n/t.pipe';
import { tr } from '../../../_i18n/i18n.service';
import { CategoryPipe } from '../../../_i18n/cat.pipe';
import { Component, OnInit, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';

import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { environment } from '../../../environments/environment';

import { IconComponent } from '../../../_shared/icon/icon.component';
import { DemandeService } from '../../../_services/demande.service';
import { prenomInitiale } from '../../../_helpers/confiance';
import { timeAgo } from '../../../_helpers/time-ago';
import { ETATS } from '../../../_helpers/etat';
import { GOUVERNORATS } from '../../../_helpers/regions';

@Component({
    selector: 'app-ajouter-don',
    imports: [FormsModule, IconComponent, CategoryPipe, TranslatePipe, GovPipe],
    templateUrl: './ajouter-don.component.html',
    styleUrl: './ajouter-don.component.css'
})
export class AjouterDonComponent implements OnInit {
  http = inject(HttpClient);
  router = inject(Router);
  private route = inject(ActivatedRoute);
  private demandeService = inject(DemandeService);

  categories = signal<any[]>([]);
  selectedCategorieId = signal<string | number>('');
  selectedSousCategorieId = signal('');
  sousCategories = computed<any[]>(() =>
    this.categories().find(c => c.id == this.selectedCategorieId())?.sousCategories ?? []);
  quantite = signal<number | null>(null);
  regionDisponibilite = signal('');
  articleNom = signal('');
  /** Up to MAX_PHOTOS photos; the first one is the main photo shown everywhere. */
  photos = signal<{ file: File; preview: string }[]>([]);
  readonly MAX_PHOTOS = 5;
  /** Set when the donor answers someone's general request from "Besoins". */
  besoin = signal<{ id: number; nom: string; article: string } | null>(null);
  loading = signal(false);
  errorMessage = signal('');
  successMessage = signal('');

  readonly regions = GOUVERNORATS;

  readonly etats = ETATS;
  etat = signal('');

  /** Open requests from people in need ("Demander un article"); not loaded when answering one already. */
  private libres = rxResource({
    params: () => this.besoin() ? undefined : true,
    stream: () => this.demandeService.getLibreDemandes()
  });

  /** People waiting for the chosen kind of item: same region first, then whoever asked first. */
  waiting = computed<any[]>(() => {
    const sc = Number(this.selectedSousCategorieId());
    if (!sc || this.besoin() || !this.libres.hasValue()) return [];
    const region = this.regionDisponibilite();
    return this.libres.value()
      .filter(d => d.sousCategorieId === sc)
      .sort((a, b) => Number(b.beneficiaireRegion === region) - Number(a.beneficiaireRegion === region)
        || new Date(a.dateDemande).getTime() - new Date(b.dateDemande).getTime())
      .slice(0, 5);
  });

  /** The request the donor chose to answer (null = publish for everyone). Reset when the item changes. */
  chosenId = linkedSignal({ source: this.selectedSousCategorieId, computation: (): number | null => null });

  /** Who the donation will be reserved for: from "Besoins", or picked in the form. */
  private target = computed(() => {
    const b = this.besoin();
    if (b) return { id: b.id, nom: b.nom };
    const w = this.waiting().find(d => d.id === this.chosenId());
    return w ? { id: w.id as number, nom: this.nameOf(w) } : null;
  });

  nameOf(d: any): string {
    return prenomInitiale(d.beneficiairePrenom, d.beneficiaireNom) || tr('give.someone');
  }

  ago(date: string): string {
    return timeAgo(date);
  }

  ngOnInit() {
    this.http.get<any[]>(`${environment.apiUrl}/dons/categories`).subscribe({
      next: (data) => {
        this.categories.set(data);
        this.applyBesoinPrefill();
      },
      error: () => this.errorMessage.set(tr('give.catErr'))
    });
  }

  onCategorieChange() {
    this.selectedSousCategorieId.set('');
  }

  /** Pre-fills the form when coming from someone's request (query params set by "Besoins"). */
  private applyBesoinPrefill(): void {
    const q = this.route.snapshot.queryParamMap;
    const id = Number(q.get('besoinId'));
    if (!id) return;
    const besoin = { id, nom: q.get('pour') || tr('give.someone'), article: q.get('article') || '' };
    this.besoin.set(besoin);
    if (besoin.article) this.articleNom.set(besoin.article);
    const scId = Number(q.get('sousCategorieId'));
    if (scId) {
      const cat = this.categories().find(c => (c.sousCategories || []).some((sc: any) => sc.id === scId));
      if (cat) {
        this.selectedCategorieId.set(cat.id);
        this.selectedSousCategorieId.set(String(scId));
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
    this.errorMessage.set('');
    const images = files.filter(f => f.type.startsWith('image/') && !f.type.includes('svg'));
    if (images.length < files.length) {
      this.errorMessage.set(tr('give.badType'));
    }
    const room = this.MAX_PHOTOS - this.photos().length;
    if (images.length > room) {
      this.errorMessage.set(tr('give.max', { n: this.MAX_PHOTOS }));
    }
    for (const file of images.slice(0, Math.max(room, 0))) {
      if (file.size > 10 * 1024 * 1024) {
        this.errorMessage.set(tr('give.tooBig', { f: file.name }));
        continue;
      }
      const entry = { file, preview: '' };
      this.photos.update(list => [...list, entry]);
      const reader = new FileReader();
      reader.onload = (e: any) => this.photos.update(list =>
        list.map(p => p === entry ? { ...p, preview: e.target.result } : p));
      reader.readAsDataURL(file);
    }
  }

  removePhoto(index: number) {
    this.photos.update(list => list.filter((_, i) => i !== index));
  }

  /** Moves a photo to the front so it becomes the cover shown everywhere. */
  makeCover(index: number) {
    if (index === 0) return;
    this.photos.update(list => [list[index], ...list.filter((_, i) => i !== index)]);
  }

  onSubmit() {
    this.errorMessage.set('');
    if (!this.selectedSousCategorieId() || !this.quantite() ||
        !this.regionDisponibilite() || !this.articleNom().trim() || !this.etat()) {
      this.errorMessage.set(tr('give.fill'));
      return;
    }

    if (this.photos().length === 0) {
      this.errorMessage.set(tr('give.needPhoto'));
      return;
    }

    this.loading.set(true);
    const besoin = this.target();

    const formData = new FormData();
    formData.append('don', new Blob([JSON.stringify({
      articleNom: this.articleNom(),
      sousCategorieId: this.selectedSousCategorieId(),
      quantite: this.quantite(),
      regionDisponibilite: this.regionDisponibilite(),
      etat: this.etat(),
      besoinId: besoin?.id ?? null
    })], { type: 'application/json' }));
    this.photos().forEach(p => formData.append('photos', p.file));

    this.http.post(`${environment.apiUrl}/dons/materiel`, formData).subscribe({
      next: () => {
        this.loading.set(false);
        this.successMessage.set(besoin
          ? tr('give.thanksTo', { name: besoin.nom })
          : tr('give.thanks'));
        setTimeout(() => this.router.navigate(besoin ? ['/donateur/messages', besoin.id] : ['/donateur/mes-dons']), 1500);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err.error?.message || tr('err.generic'));
      }
    });
  }
}
