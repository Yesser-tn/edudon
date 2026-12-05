import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { tap } from 'rxjs';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { environment } from '../../../environments/environment';
import { IconComponent } from '../../../_shared/icon/icon.component';
import { PhotoGalleryComponent } from '../../../_shared/photo-gallery/photo-gallery.component';
import { MiniaturePipe } from '../../../_shared/miniature.pipe';

/** Reports sent by members, grouped by don: the admin keeps or removes each don. */
@Component({
    selector: 'app-signalements',
    imports: [MiniaturePipe, CommonModule, IconComponent, PhotoGalleryComponent],
    templateUrl: './signalements.component.html',
    styleUrl: './signalements.component.css'
})
export class SignalementsComponent {
  private http = inject(HttpClient);
  private toastr = inject(ToastrService);


  readonly apiUrl = environment.apiUrl;
  readonly motifLabels: Record<string, string> = {
    PHOTO_TROMPEUSE: 'Photo trompeuse',
    ARTICLE_NON_SCOLAIRE: 'Pas un article scolaire',
    CONTENU_INAPPROPRIE: 'Contenu inapproprié',
    ARNAQUE: 'Arnaque suspectée',
    AUTRE: 'Autre'
  };

  private res = rxResource({
    stream: () => this.http.get<any[]>(`${this.apiUrl}/signalements`).pipe(
      tap({ error: () => this.toastr.error('Impossible de charger les signalements') }))
  });
  groups = computed<any[]>(() => this.res.hasValue() ? this.res.value() : []);
  loading = this.res.isLoading;
  busyId = signal<number | null>(null);
  confirmRemoveId = signal<number | null>(null);
  gallery = signal<{ photos: string[]; title: string } | null>(null);

  load(): void {
    this.res.reload();
  }

  /** Reasons with how many members gave each, e.g. "Photo trompeuse ×2". */
  motifSummary(group: any): { label: string; count: number }[] {
    const counts: Record<string, number> = {};
    for (const s of group.signalements) counts[s.motif] = (counts[s.motif] ?? 0) + 1;
    return Object.entries(counts)
      .map(([m, count]) => ({ label: this.motifLabels[m] ?? m, count }))
      .sort((a, b) => b.count - a.count);
  }

  photosOf(don: any): string[] {
    const list: string[] = don.photos?.length ? don.photos : (don.photoUrl ? [don.photoUrl] : []);
    return list.map(u => this.apiUrl + u);
  }

  openGallery(don: any): void {
    const photos = this.photosOf(don);
    if (photos.length) this.gallery.set({ photos, title: don.articleNom || '' });
  }

  conserver(group: any): void {
    this.decide(group, 'conserver');
  }

  retirer(group: any): void {
    if (this.confirmRemoveId() !== group.don.id) {
      this.confirmRemoveId.set(group.don.id);   // second click confirms
      return;
    }
    this.decide(group, 'retirer');
  }

  private decide(group: any, action: 'conserver' | 'retirer'): void {
    this.busyId.set(group.don.id);
    this.http.put(`${this.apiUrl}/signalements/don/${group.don.id}/${action}`, {}).subscribe({
      next: () => {
        this.busyId.set(null);
        this.confirmRemoveId.set(null);
        this.res.value.update(list => (list ?? []).filter(g => g.don.id !== group.don.id));
      },
      error: (err) => {
        this.busyId.set(null);
        this.toastr.error(err.error?.message || "L'action n'a pas pu être effectuée");
      }
    });
  }
}
