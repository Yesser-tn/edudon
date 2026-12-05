import { Pipe, PipeTransform } from '@angular/core';
import { environment } from '../environments/environment';

/** Widths the server makes copies at (see MiniatureService). */
export type Largeur = 200 | 400 | 800 | 1600;

/**
 * Address of a lighter copy of an uploaded photo, sized for where it is shown:
 *   <img [src]="don.photoUrl | miniature: 400">
 * Pick about twice the width the image takes on screen (phones have dense screens).
 * Accepts "/uploads/..." or "/api/uploads/..."; anything else (assets, previews of a
 * file being chosen) is returned unchanged. When no smaller copy makes sense, the
 * server answers with the original.
 */
export function miniature(url: string | null | undefined, largeur: Largeur): string {
  if (!url) return '';
  const api = environment.apiUrl;
  const chemin = url.startsWith(api + '/uploads/') ? url.slice(api.length) : url;
  if (!chemin.startsWith('/uploads/')) return url;
  return `${api}/public/miniature?src=${encodeURIComponent(chemin)}&w=${largeur}`;
}

@Pipe({ name: 'miniature' })
export class MiniaturePipe implements PipeTransform {
  transform(url: string | null | undefined, largeur: Largeur): string {
    return miniature(url, largeur);
  }
}
