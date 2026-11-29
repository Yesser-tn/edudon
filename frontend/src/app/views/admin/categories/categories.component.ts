import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { environment } from '../../../environments/environment';
import { CategoryNames } from '../../../_i18n/cat.pipe';
import { ConfirmService } from '../../../_shared/feedback/confirm.service';

interface SousCategorie { id: number; nom: string; nomEn: string | null; nomAr: string | null; autre: boolean; }
interface Categorie { id: number; nom: string; nomEn: string | null; nomAr: string | null; sousCategories: SousCategorie[]; }

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './categories.component.html',
  styleUrls: ['./categories.component.css']
})
export class CategoriesComponent implements OnInit {

  categories: Categorie[] = [];
  nom = '';
  sousCategorieNom: { [key: number]: string } = {};
  loading = false;
  saving = false;

  /** The row being edited: "c7" for a category, "s12" for a subcategory. */
  editing = '';
  form = { nom: '', nomEn: '', nomAr: '' };

  private readonly url = `${environment.apiUrl}/categories`;

  constructor(private http: HttpClient, private confirm: ConfirmService,
              private toastr: ToastrService, private names: CategoryNames) {}

  ngOnInit(): void {
    this.loading = true;
    this.load();
  }

  load(): void {
    this.http.get<Categorie[]>(this.url).subscribe({
      next: data => { this.categories = data; this.loading = false; this.saving = false; },
      error: () => {
        this.loading = false;
        this.saving = false;
        this.toastr.error("Les catégories n'ont pas pu être chargées.");
      }
    });
  }

  addCategory(): void {
    const nom = this.nom.trim();
    if (nom) this.run(this.http.post(this.url, { nom }), () => this.nom = '');
  }

  addSousCategorie(id: number): void {
    const nom = this.sousCategorieNom[id]?.trim();
    if (nom) this.run(this.http.post(`${this.url}/${id}/sous-categories`, { nom }), () => this.sousCategorieNom[id] = '');
  }

  edit(key: string, item: Categorie | SousCategorie): void {
    this.editing = key;
    this.form = { nom: item.nom, nomEn: item.nomEn ?? '', nomAr: item.nomAr ?? '' };
  }

  save(): void {
    if (!this.form.nom.trim()) return;
    const id = this.editing.slice(1);
    const path = this.editing[0] === 'c' ? id : `sous-categories/${id}`;
    this.run(this.http.put(`${this.url}/${path}`, this.form), () => this.editing = '');
  }

  moveCategory(i: number, step: number): void {
    this.run(this.http.put(`${this.url}/ordre`, this.moved(this.categories, i, step)));
  }

  moveSous(c: Categorie, i: number, step: number): void {
    this.run(this.http.put(`${this.url}/${c.id}/sous-categories/ordre`, this.moved(this.ordered(c), i, step)));
  }

  /** "Autre" always stays last, so it takes no part in the ordering. */
  ordered(c: Categorie): SousCategorie[] {
    return c.sousCategories.filter(s => !s.autre);
  }

  async deleteCategory(c: Categorie): Promise<void> {
    const ok = await this.confirm.ask({
      title: `Supprimer « ${c.nom} » ?`,
      message: 'Ses sous-catégories seront supprimées avec elle.',
      confirmLabel: 'Supprimer', tone: 'danger'
    });
    if (ok) this.run(this.http.delete(`${this.url}/${c.id}`));
  }

  async deleteSousCategorie(s: SousCategorie): Promise<void> {
    const ok = await this.confirm.ask({ title: `Supprimer « ${s.nom} » ?`, confirmLabel: 'Supprimer', tone: 'danger' });
    if (ok) this.run(this.http.delete(`${this.url}/sous-categories/${s.id}`));
  }

  getTotalSousCategories(): number {
    return this.categories.reduce((total, c) => total + c.sousCategories.length, 0);
  }

  trackId(_: number, item: { id: number }): number { return item.id; }

  private moved(items: { id: number }[], i: number, step: number): number[] {
    const ids = items.map(x => x.id);
    [ids[i], ids[i + step]] = [ids[i + step], ids[i]];
    return ids;
  }

  private run(request: Observable<unknown>, done?: () => void): void {
    if (this.saving) return;
    this.saving = true;
    request.subscribe({
      next: () => { done?.(); this.load(); this.names.reload(); },
      error: err => {
        this.saving = false;
        this.toastr.error(err.error?.message || "La modification n'a pas pu être enregistrée.");
      }
    });
  }
}
