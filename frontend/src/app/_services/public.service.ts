import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

export interface ImpactActivite {
  type: 'DON' | 'REMISE';
  article: string;
  categorie: string | null;
  region: string | null;
  date: string;
}

export interface Impact {
  donsPublies: number;
  donsCeMois: number;
  remisesTerminees: number;
  remisesCeMois: number;
  famillesAidees: number;
  donateursAyantDonne: number;
  membres: number;
  activite: ImpactActivite[];
}

/** Anonymous data shown on the public welcome page. */
@Injectable({ providedIn: 'root' })
export class PublicService {
  private apiUrl = environment.apiUrl + '/public';

  constructor(private http: HttpClient) {}

  getImpact(): Observable<Impact> {
    return this.http.get<Impact>(`${this.apiUrl}/impact`);
  }
}
