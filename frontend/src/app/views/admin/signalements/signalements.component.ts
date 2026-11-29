import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { environment } from '../../../environments/environment';
import { IconComponent } from '../../../_shared/icon/icon.component';
import { PhotoGalleryComponent } from '../../../_shared/photo-gallery/photo-gallery.component';

/** Reports sent by members, grouped by don: the admin keeps or removes each don. */
@Component({
  selector: 'app-signalements',
  standalone: true,
  imports: [CommonModule, IconComponent, PhotoGalleryComponent],
  templateUrl: './signalements.component.html',
  styleUrl: './signalements.component.css'
})
export class SignalementsComponent implements OnInit {

  groups: any[] = [];
  loading = true;
  busyId: number | null = null;
  confirmRemoveId: number | null = null;
  gallery: { photos: string[]; title: string } | null = null;

  readonly apiUrl = environment.apiUrl;
  readonly motifLabels: Record<string, string> = {
    PHOTO_TROMPEUSE: 'Photo trompeuse',
    ARTICLE_NON_SCOLAIRE: 'Pas un article scolaire',
    CONTENU_INAPPROPRIE: 'Contenu inapproprié',
    ARNAQUE: 'Arnaque suspectée',
    AUTRE: 'Autre'
  };

  constructor(private http: HttpClient, private toastr: ToastrService) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.http.get<any[]>(`${this.apiUrl}/signalements`).subscribe({
      next: (data) => { this.groups = data; this.loading = false; },
      error: () => { this.loading = false; this.toastr.error('Impossible de charger les signalements'); }
    });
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
    if (photos.length) this.gallery = { photos, title: don.articleNom || '' };
  }

  conserver(group: any): void {
    this.decide(group, 'conserver');
  }

  retirer(group: any): void {
    if (this.confirmRemoveId !== group.don.id) {
      this.confirmRemoveId = group.don.id;   // second click confirms
      return;
    }
    this.decide(group, 'retirer');
  }

  private decide(group: any, action: 'conserver' | 'retirer'): void {
    this.busyId = group.don.id;
    this.http.put(`${this.apiUrl}/signalements/don/${group.don.id}/${action}`, {}).subscribe({
      next: () => {
        this.busyId = null;
        this.confirmRemoveId = null;
        this.groups = this.groups.filter(g => g.don.id !== group.don.id);
      },
      error: (err) => {
        this.busyId = null;
        this.toastr.error(err.error?.message || "L'action n'a pas pu être effectuée");
      }
    });
  }
}
