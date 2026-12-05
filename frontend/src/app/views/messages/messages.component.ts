import { Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { environment } from '../../environments/environment';
import { messageTime, timeAgo } from '../../_helpers/time-ago';
import { tr } from '../../_i18n/i18n.service';
import { TranslatePipe } from '../../_i18n/t.pipe';
import { AuthService } from '../../_services/auth.service';
import { ChatService } from '../../_services/chat.service';
import { ConfirmService } from '../../_shared/feedback/confirm.service';
import { HandoverBarComponent } from '../../_shared/handover-bar/handover-bar.component';
import { IconComponent } from '../../_shared/icon/icon.component';
import { MeetingMapComponent } from '../../_shared/meeting-map/meeting-map.component';
import { MiniaturePipe } from '../../_shared/miniature.pipe';

type State = 'pending' | 'active' | 'done' | 'closed';

/**
 * The only chat screen. Every way in ("Contacter", notifications, emails, the menu) opens
 * /messages/:demandeId, so the address always says which conversation is on screen.
 */
@Component({
    selector: 'app-messages',
    imports: [MiniaturePipe, CommonModule, FormsModule, RouterLink, HandoverBarComponent, IconComponent, MeetingMapComponent, TranslatePipe],
    templateUrl: './messages.component.html',
    styleUrls: ['./messages.component.css']
})
export class MessagesComponent implements OnInit, OnDestroy {
  private chatService = inject(ChatService);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private toastr = inject(ToastrService);
  private confirm = inject(ConfirmService);


  @ViewChild('scrollContainer') private scroller?: ElementRef<HTMLElement>;
  @ViewChild('box') private box?: ElementRef<HTMLTextAreaElement>;

  readonly apiUrl = environment.apiUrl;
  readonly ago = timeAgo;
  readonly time = messageTime;

  chats = signal<any[]>([]);
  selectedChat = signal<any>(null);
  messages = signal<any[]>([]);
  newMessage = signal('');
  searchQuery = signal('');
  currentUserId!: number;
  loading = signal(true);    // the list
  loaded = signal(false);    // the open conversation
  sending = signal(false);
  showMenu = signal(false);
  readonly space: 'donateur' | 'beneficiaire';

  /** What was being written in each conversation, kept while looking at another one. */
  private drafts = new Map<number, string>();
  private wanted: number | null = null;
  private subs = new Subscription();
  private poll: ReturnType<typeof setInterval> | null = null;
  private ticks = 0;

  constructor() {
    const route = this.route;

    this.space = route.parent?.snapshot.data['space'] === 'donateur' ? 'donateur' : 'beneficiaire';
  }

  ngOnInit(): void {
    this.subs.add(this.authService.getCurrentUser().subscribe(user => {
      this.currentUserId = user.id;
      this.subs.add(this.chatService.getMyChats().subscribe({
        next: chats => {
          this.chats.set(chats);
          this.loading.set(false);
          this.subs.add(this.route.paramMap.subscribe(p => this.show(Number(p.get('demandeId')) || null)));
        },
        error: () => { this.loading.set(false); this.toastr.error(tr('err.server')); }
      }));
    }));
    this.poll = setInterval(() => this.refresh(), 5000);
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    if (this.poll) clearInterval(this.poll);
  }

  // ── Which conversation is open (always follows the address) ───────────────

  /** Same width as the stylesheet's phone layout. */
  private get isPhone(): boolean {
    return window.matchMedia('(max-width: 720px)').matches;
  }

  private show(demandeId: number | null): void {
    this.wanted = demandeId;
    if (!demandeId) {
      // Computers show the latest conversation; phones show the list first, since opening
      // a conversation marks it as read.
      if (this.chats().length && !this.isPhone) this.go(this.chats()[0].demande.id, true);
      else this.select(null);
      return;
    }
    const known = this.chats().find(c => c.demande?.id === demandeId);
    if (known) { this.select(known); return; }
    // Not in the list: first contact, or a conversation this member had removed.
    this.select(null);
    this.subs.add(this.chatService.getChatByDemande(demandeId).subscribe({
      next: (chat: any) => {
        if (!this.chats().some(c => c.id === chat.id)) this.chats.set([chat, ...this.chats()]);
        if (this.wanted === demandeId) this.select(chat);
      },
      error: err => {
        if (this.wanted !== demandeId) return;
        this.toastr.error(err.error?.message || tr('err.server'));
        this.go(null, true);
      }
    }));
  }

  open(chat: any): void {
    // On computers the list stays visible: "back" should leave Messages, not replay clicks.
    this.go(chat.demande.id, !this.isPhone);
  }

  backToList(): void { this.go(null, true); }

  private go(demandeId: number | null, replaceUrl: boolean): void {
    this.router.navigate([`/${this.space}/messages`, ...(demandeId ? [demandeId] : [])], { replaceUrl });
  }

  private select(chat: any): void {
    this.showMenu.set(false);
    if (chat && chat.id === this.selectedChat()?.id) return;
    if (this.selectedChat()) this.drafts.set(this.selectedChat().id, this.newMessage());
    this.selectedChat.set(chat);
    this.messages.set([]);
    this.loaded.set(false);
    this.newMessage.set(chat ? this.drafts.get(chat.id) ?? '' : '');
    if (!chat) return;
    this.chats.set(this.chats().map(c => c.id === chat.id ? { ...c, nonLus: 0 } : c));
    this.loadMessages(true);
    setTimeout(() => this.grow());
  }

  // ── Messages ──────────────────────────────────────────────────────────────

  private loadMessages(first = false): void {
    const id = this.selectedChat()?.id;
    if (!id) return;
    this.chatService.getMessages(id).subscribe({
      next: list => {
        if (this.selectedChat()?.id !== id) return;   // closed or changed meanwhile
        const grew = list[list.length - 1]?.id !== this.messages()[this.messages().length - 1]?.id;
        const atEnd = this.atEnd();
        this.messages.set(list);
        this.loaded.set(true);
        // Never pull someone away from older messages they are reading.
        if (first || (grew && atEnd)) this.toEnd();
      },
      error: () => { if (first) this.toastr.error(tr('err.server')); }
    });
  }

  send(): void {
    const chat = this.selectedChat();
    const text = this.newMessage().trim();
    if (!chat || !text || this.sending()) return;
    this.sending.set(true);
    this.chatService.sendMessage(chat.id, text).subscribe({
      next: (saved: any) => {
        this.sending.set(false);
        this.drafts.delete(chat.id);
        this.chats.set(this.chats().map(c => c.id === chat.id ? { ...c, lastMessage: text, lastMessageAt: saved.createdAt } : c));
        if (this.selectedChat()?.id !== chat.id) return;
        if (!this.messages().some(m => m.id === saved.id)) this.messages.set([...this.messages(), saved]);
        if (this.newMessage().trim() === text) this.newMessage.set('');   // unless they went on writing
        this.toEnd();
        setTimeout(() => this.grow());
      },
      error: err => {
        this.sending.set(false);
        this.toastr.error(err.error?.message || tr('msg.notSent'));
      }
    });
  }

  /** Enter sends on computers; on phones it makes a new line, the button sends. */
  onEnter(e: Event): void {
    const k = e as KeyboardEvent;
    if (k.shiftKey || k.isComposing || window.matchMedia('(pointer: coarse)').matches) return;
    e.preventDefault();
    this.send();
  }

  /** The box follows the text, up to five lines. */
  grow(): void {
    const el = this.box?.nativeElement;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight + 2, 140) + 'px';
  }

  // ── Ready-made sentences, for people who find writing hard ────────────────

  get showSuggestions(): boolean {
    return this.loaded() && !this.newMessage().trim() && this.stateOf(this.selectedChat()) === 'active';
  }

  private readonly donorSentences = ['qWhen', 'qWhereDonor', 'qHere', 'qOk'];
  private readonly receiverSentences = ['qHello', 'qWhen', 'qWhere', 'qOk'];

  get suggestions(): string[] {
    return this.isDonor(this.selectedChat()) ? this.donorSentences : this.receiverSentences;
  }

  /** Fills the box: nothing is sent until the person presses send. */
  suggest(key: string): void {
    this.newMessage.set(tr('msg.' + key));
    setTimeout(() => { this.grow(); this.box?.nativeElement.focus(); });
  }

  // ── Live refresh ──────────────────────────────────────────────────────────

  private refresh(): void {
    if (document.hidden || this.loading()) return;
    this.loadMessages();
    if (++this.ticks % 3 === 0) this.refreshList();
  }

  private refreshList(): void {
    this.chatService.getMyChats().subscribe({
      next: fresh => {
        const openId = this.selectedChat()?.id;
        this.chats.set(fresh.map(c => c.id === openId ? { ...c, nonLus: 0 } : c));
        const same = this.chats().find(c => c.id === openId);
        if (same) this.selectedChat.set({ ...this.selectedChat(), ...same });   // accepted, confirmed, online…
      },
      error: () => {}
    });
  }

  onHandoverUpdated(updated: any): void {
    this.selectedChat.set({ ...this.selectedChat(), ...updated });
    this.chats.set(this.chats().map(c => c.id === updated.id ? { ...c, ...updated } : c));
  }

  async hideConversation(): Promise<void> {
    this.showMenu.set(false);
    const chat = this.selectedChat();
    const ok = await this.confirm.ask({
      title: tr('msg.hideQ'), message: tr('msg.hideMsg'), confirmLabel: tr('common.delete'), tone: 'danger'
    });
    if (!ok || !chat) return;
    this.chatService.hideConversation(chat.id).subscribe({
      next: () => {
        this.chats.set(this.chats().filter(c => c.id !== chat.id));
        if (this.selectedChat()?.id === chat.id) { this.newMessage.set(''); this.go(null, true); }
        this.drafts.delete(chat.id);
      },
      error: err => this.toastr.error(err.error?.message || tr('err.generic'))
    });
  }

  /** Why nobody can write here now. */
  get closedReason(): string {
    return ({ pending: 'msg.closedPending', active: 'msg.closedOther', done: 'msg.closedDone', closed: 'msg.closedOther' } as const)[this.stateOf(this.selectedChat())];
  }

  // ── For the template ──────────────────────────────────────────────────────

  @HostListener('document:click')
  @HostListener('document:keydown.escape')
  closeMenu(): void { this.showMenu.set(false); }

  filteredChats(): any[] {
    const q = this.searchQuery().trim().toLowerCase();
    if (!q) return this.chats();
    return this.chats().filter(c => (this.nameOf(this.other(c)) + ' ' + (c.demande?.don?.articleNom ?? '')).toLowerCase().includes(q));
  }

  get totalNonLus(): number { return this.chats().reduce((n, c) => n + (c.nonLus || 0), 0); }

  isDonor(chat: any): boolean { return chat?.donateur?.id === this.currentUserId; }
  other(chat: any): any { return this.isDonor(chat) ? chat.beneficiaire : chat.donateur; }
  nameOf(u: any): string { return [u?.prenom, u?.nom].filter(Boolean).join(' '); }
  initialsOf(u: any): string { return ((u?.prenom?.[0] ?? '') + (u?.nom?.[0] ?? '')).toUpperCase(); }
  isOnline(u: any): boolean { return !!u?.lastSeen && Date.now() - new Date(u.lastSeen).getTime() < 120000; }
  isMine(m: any): boolean { return m.senderId === this.currentUserId; }
  trackId(_: number, x: { id: number }): number { return x.id; }

  stateOf(chat: any): State {
    if (chat?.completedAt) return 'done';
    const s = chat?.demande?.statut;
    return s === 'APPROUVEE' ? 'active' : s === 'EN_ATTENTE' ? 'pending' : 'closed';
  }

  showTime(i: number): boolean {
    if (i === 0) return true;
    return new Date(this.messages()[i].createdAt).getTime() - new Date(this.messages()[i - 1].createdAt).getTime() >= 5 * 60000;
  }

  /** My last message: the only one that says whether it was read. */
  get lastOwnIndex(): number {
    for (let i = this.messages().length - 1; i >= 0; i--) if (this.isMine(this.messages()[i])) return i;
    return -1;
  }

  private atEnd(): boolean {
    const el = this.scroller?.nativeElement;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  private toEnd(): void {
    setTimeout(() => { const el = this.scroller?.nativeElement; if (el) el.scrollTop = el.scrollHeight; });
  }
}
