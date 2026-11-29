import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ChatService {
  private apiUrl = `${environment.apiUrl}/chats`;
  constructor(private http: HttpClient) {
  }


  getChatByDemande(demandeId: number) {
    return this.http.get(`${this.apiUrl}/demande/${demandeId}`);
  }
  getMessages(chatId: number) {
    return this.http.get<any[]>(`${this.apiUrl}/${chatId}/messages`);
  }

  sendMessage(chatId: number, content: string) {
    return this.http.post(`${this.apiUrl}/${chatId}/messages`, content);
  }
  /** Unread messages across all conversations (menu badge). */
  getUnreadTotal() {
    return this.http.get<{ total: number }>(`${this.apiUrl}/non-lus`);
  }

  getMyChats() {
    return this.http.get<any[]>(`${this.apiUrl}/my`);
  }

  /** "J'ai remis" (donor) / "J'ai reçu" (beneficiary). Returns the updated chat. */
  confirmHandover(chatId: number) {
    return this.http.put<any>(`${this.apiUrl}/${chatId}/confirmer-remise`, {});
  }

  hideConversation(chatId: number) {
    return this.http.delete(`${this.apiUrl}/${chatId}/hide`);
  }
}
