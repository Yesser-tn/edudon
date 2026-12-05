import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

export interface MatchCount {
  total: number;
  memeRegion: number;
}

/** "What is waiting on the other side" counts, shown while filling a form. */
@Injectable({ providedIn: 'root' })
export class MatchingService {
  private http = inject(HttpClient);

  private apiUrl = environment.apiUrl + '/matching';

  /** Donor side: people looking for this kind of item. */
  besoins(sousCategorieId: number | string, region?: string, niveau?: string): Observable<MatchCount> {
    let params = new HttpParams().set('sousCategorieId', String(sousCategorieId));
    if (region) params = params.set('region', region);
    if (niveau) params = params.set('niveau', niveau);
    return this.http.get<MatchCount>(`${this.apiUrl}/besoins`, { params });
  }

  /** Beneficiary side: items of this kind already offered. */
  dons(sousCategorieId: number | string, niveau?: string): Observable<MatchCount> {
    let params = new HttpParams().set('sousCategorieId', String(sousCategorieId));
    if (niveau) params = params.set('niveau', niveau);
    return this.http.get<MatchCount>(`${this.apiUrl}/dons`, { params });
  }
}
