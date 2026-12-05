import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class DemandeService {
  private http = inject(HttpClient);

  private apiUrl = environment.apiUrl + '/demandes';

  createDemande(demande: any): Observable<any> {
    return this.http.post(this.apiUrl, demande);
  }

  getMesDemandes(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/mes-demandes`);
  }

  cancelDemande(id: number): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}/cancel`, {});
  }

  // Donateur endpoints
  getReceivedDemandes(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/received`);
  }

  getPendingCount(): Observable<number> {
    return this.http.get<number>(`${this.apiUrl}/received/count`);
  }

  getLibreDemandes(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/libres`);
  }

  acceptDemande(id: number): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}/accept`, {});
  }

  rejectDemande(id: number): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}/reject`, {});
  }

  // Admin endpoints
  getAllDemandes(): Observable<any[]> {
    return this.http.get<any[]>(this.apiUrl);
  }

  archiveDemande(id: number): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}/archive`, {});
  }
}
