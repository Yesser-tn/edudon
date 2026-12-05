import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

export interface Remerciement {
  id: number;
  demandeId: number;
  message: string;
  auteurPrenom: string;
  article: string | null;
  publicConsent: boolean;
  lu: boolean;
  createdAt: string;
}

export interface RemerciementPublic {
  id: number;
  message: string;
  article: string | null;
  region: string | null;
  createdAt: string;
}

export interface RemerciementAdmin {
  id: number;
  message: string;
  auteur: string;
  destinataire: string;
  article: string | null;
  publicConsent: boolean;
  masque: boolean;
  createdAt: string;
}

export const MERCI_MAX = 600;

@Injectable({ providedIn: 'root' })
export class RemerciementService {
  private http = inject(HttpClient);

  private apiUrl = environment.apiUrl + '/remerciements';

  envoyer(demandeId: number, message: string, publicConsent: boolean): Observable<Remerciement> {
    return this.http.post<Remerciement>(this.apiUrl, { demandeId, message, publicConsent });
  }

  recus(): Observable<Remerciement[]> {
    return this.http.get<Remerciement[]>(`${this.apiUrl}/recus`);
  }

  marquerLus(): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/recus/lus`, {});
  }

  publics(): Observable<RemerciementPublic[]> {
    return this.http.get<RemerciementPublic[]>(`${environment.apiUrl}/public/remerciements`);
  }

  // Admin
  tous(): Observable<RemerciementAdmin[]> {
    return this.http.get<RemerciementAdmin[]>(this.apiUrl);
  }

  masquer(id: number, masque: boolean): Observable<RemerciementAdmin> {
    return this.http.put<RemerciementAdmin>(`${this.apiUrl}/${id}/masquer?masque=${masque}`, {});
  }
}
