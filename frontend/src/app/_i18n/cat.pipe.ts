import { Injectable, Pipe, PipeTransform, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../environments/environment';
import { I18nService } from './i18n.service';

interface Noms { nom: string; nomAr: string | null; sousCategories?: Noms[]; }

/** Translated category names, found by their French name (the one the rest of the API sends). */
@Injectable({ providedIn: 'root' })
export class CategoryNames {
  private http = inject(HttpClient);
  private i18n = inject(I18nService);

  private names = signal<Map<string, Noms>>(new Map());

  constructor() { this.reload(); }

  reload(): void {
    this.http.get<Noms[]>(`${environment.apiUrl}/public/categories`).subscribe({
      next: cats => {
        const map = new Map<string, Noms>();
        const add = (n: Noms) => { if (!map.has(n.nom)) map.set(n.nom, n); };
        cats.forEach(c => { add(c); (c.sousCategories ?? []).forEach(add); });
        this.names.set(map);
      },
      error: () => {}   // French names are shown meanwhile
    });
  }

  label(nom: string | null | undefined): string {
    if (!nom) return '';
    const lang = this.i18n.lang();
    const n = this.names().get(nom);
    return (lang === 'ar' && n?.nomAr) || nom;
  }
}

/** {{ don.categorie | cat }}: the name in the current language. */
@Pipe({ name: 'cat', standalone: true, pure: false })
export class CategoryPipe implements PipeTransform {
  private names = inject(CategoryNames);


  transform(nom: string | null | undefined): string { return this.names.label(nom); }
}
