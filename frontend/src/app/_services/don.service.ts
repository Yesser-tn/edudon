import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class DonService {
  private http = inject(HttpClient);

  private apiUrl = environment.apiUrl + '/dons';

  getAvailableDons(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/disponibles`);
  }

  getFilteredDons(categorieId?: number, search?: string, region?: string): Observable<any[]> {
    let params = new HttpParams();
    if (categorieId) params = params.set('categorie', categorieId.toString());
    if (search) params = params.set('search', search);
    if (region) params = params.set('region', region);

    return this.http.get<any[]>(`${this.apiUrl}/disponibles/filter`, { params });
  }

  getCategories(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/categories`);
  }

  getMesDons(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/mes-dons`);
  }

  /** "Toujours disponible": keeps the don online, or brings it back after a pause. */
  confirmerDisponible(id: number) {
    return this.http.put<any>(`${this.apiUrl}/${id}/toujours-disponible`, {});
  }

  archiveDon(id: number) {
  return this.http.put(`${environment.apiUrl}/dons/${id}/archive`, {}, {
    responseType: 'text' as 'json'
  });
}

/** Reports a don that looks wrong (misleading photo, scam…). */
signaler(id: number, motif: string, commentaire: string) {
  return this.http.post<{ message: string }>(`${this.apiUrl}/${id}/signaler`, { motif, commentaire });
}

getMesDonsMateriel() {
  return this.http.get<any[]>(environment.apiUrl + '/dons/mes-dons-materiel');
}
}
