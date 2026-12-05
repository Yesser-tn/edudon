import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../environments/environment';
import { Subject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);


  private authUrl = environment.apiUrl + '/auth';
  private userUrl = environment.apiUrl + '/users';

  /** Emits whenever the authenticated user changes (login or logout) */
  private authChangeSubject = new Subject<void>();
  authChange$ = this.authChangeSubject.asObservable();

  login(email: string, password: string) {
    return this.http.post(`${this.authUrl}/login`, {
      email,
      password
    });
  }

  /** Call after storing the token to notify all subscribers */
  notifyAuthChange(): void {
    this.authChangeSubject.next();
  }

  register(userData: any) {
    return this.http.post(this.userUrl, userData);
  }

  getUsers() {
  return this.http.get(`${this.userUrl}`);
 }
  logout() {
    localStorage.removeItem('token');
    this.authChangeSubject.next();
  }

  isLoggedIn(): boolean {
    return !!localStorage.getItem('token');
  }

  getCurrentUser() {
    return this.http.get<any>(`${this.userUrl}/me`);

  } 
  changePassword(data: any) {

  return this.http.post(

    `${this.userUrl}/changer-mot-de-passe`,

    data

  );
  }
 }
