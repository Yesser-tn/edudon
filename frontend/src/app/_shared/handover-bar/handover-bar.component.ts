import { Component, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastrService } from 'ngx-toastr';
import { ChatService } from '../../_services/chat.service';
import { ConfirmService } from '../feedback/confirm.service';
import { MERCI_MAX, RemerciementService } from '../../_services/remerciement.service';
import { IconComponent } from '../icon/icon.component';
import { DateFrPipe, TranslatePipe } from '../../_i18n/t.pipe';
import { tr } from '../../_i18n/i18n.service';

/**
 * Shows where the exchange stands at the top of a conversation and lets each side
 * confirm the handover ("j'ai remis" / "j'ai reçu"). Both confirmations close the don.
 */
@Component({
    selector: 'app-handover-bar',
    imports: [CommonModule, FormsModule, IconComponent, TranslatePipe, DateFrPipe],
    template: `
    @if (chat(); as chat) {
      <div class="hb" [ngClass]="'hb--' + state">
        @switch (state) {
          @case ('pending') {
            <span class="hb-icon"><app-icon name="clock" [size]="18"></app-icon></span>
            <p class="hb-text">{{ (isDonor ? 'hand.waitDonor' : 'hand.waitMe') | t }}</p>
          }
          @case ('closed') {
            <span class="hb-icon"><app-icon name="lock" [size]="18"></app-icon></span>
            <p class="hb-text">{{ 'hand.closed' | t }}</p>
          }
          @case ('done') {
            <span class="hb-icon"><app-icon name="check" [size]="18"></app-icon></span>
            <div class="hb-text">
              <strong>{{ 'hand.done' | t: { d: (chat.completedAt | fdate: true) } }}</strong>
              <!-- Donor: the note they received, if any -->
              @if (isDonor) {
                @if (chat.remerciement) {
                  {{ 'hand.noteFrom' | t: { name: chat.remerciement.auteurPrenom } }}
                  <blockquote class="hb-quote" dir="auto">« {{ chat.remerciement.message }} »</blockquote>
                } @else {
                  {{ 'hand.thanks' | t }}
                }
              }
              <!-- Beneficiary: thank the donor once -->
              @if (!isDonor) {
                @if (chat.remerciement) {
                  {{ 'hand.noteSent' | t: { name: chat.donateur?.prenom } }}
                  <blockquote class="hb-quote" dir="auto">« {{ chat.remerciement.message }} »</blockquote>
                } @else {
                  @if (!writing()) {
                    {{ 'hand.invite' | t }}
                  }
                  @if (writing()) {
                    <form class="hb-merci" (ngSubmit)="sendMerci()">
                      <label class="hb-merci-label" for="hb-merci-text">{{ 'hand.noteFor' | t: { name: chat.donateur?.prenom } }}</label>
                      <textarea id="hb-merci-text" name="message" rows="3" [(ngModel)]="merciText" [maxlength]="merciMax"
                      [attr.placeholder]="'hand.notePh' | t"></textarea>
                      <div class="hb-merci-meta">
                        <label class="hb-merci-check">
                          <input type="checkbox" name="public" [(ngModel)]="merciPublic" />
                          {{ 'hand.share' | t }}
                        </label>
                        <span class="hb-merci-count">{{ merciText().length }}/{{ merciMax }}</span>
                      </div>
                      <div class="hb-merci-actions">
                        <button type="button" class="hb-btn hb-btn--ghost" (click)="writing.set(false)" [disabled]="busy()">{{ 'hand.later' | t }}</button>
                        <button type="submit" class="hb-btn" [disabled]="busy() || merciText().trim().length < 3">{{ 'common.send' | t }}</button>
                      </div>
                    </form>
                  }
                }
              }
            </div>
            @if (!isDonor && !chat.remerciement && !writing()) {
              <button type="button" class="hb-btn"
                (click)="writing.set(true)">
                <app-icon name="heart" [size]="14"></app-icon> {{ 'hand.leave' | t }}
              </button>
            }
          }
          @default {
            <span class="hb-icon"><app-icon name="handshake" [size]="18"></app-icon></span>
            <div class="hb-text">
              <strong>{{ 'hand.ok' | t }}</strong> {{ 'hand.plan' | t }}
              <div class="hb-steps">
                <span [class.hb-ok]="chat.donateurConfirmed">
                  <app-icon [name]="chat.donateurConfirmed ? 'check' : 'circle'" [size]="12"></app-icon>
                  {{ 'hand.given' | t }}
                </span>
                <span [class.hb-ok]="chat.beneficiaireConfirmed">
                  <app-icon [name]="chat.beneficiaireConfirmed ? 'check' : 'circle'" [size]="12"></app-icon>
                  {{ 'hand.got' | t }}
                </span>
              </div>
            </div>
            <div class="hb-actions">
              @if (!myConfirmation) {
                <button type="button" class="hb-btn" [disabled]="busy()" (click)="confirm()">
                  {{ (isDonor ? 'hand.iGave' : 'hand.iGot') | t }}
                </button>
              }
              @if (myConfirmation) {
                <span class="hb-wait">{{ 'hand.waitOther' | t }}</span>
              }
              <!-- Until someone confirms, either person can call it off: the item is offered again. -->
              @if (chat.annulable) {
                <button type="button" class="hb-link" [disabled]="busy()" (click)="cancel()">
                  {{ 'hand.cancel' | t }}
                </button>
              }
            </div>
          }
        }
      </div>
    }
    `,
    styles: [`
    .hb { display: flex; align-items: center; gap: 12px; padding: 10px 16px; font-size: 13px;
      border-bottom: 1px solid #e5e7eb; background: #f8fafc; color: #334155; flex-wrap: wrap; }
    .hb--active { background: #ecfdf3; color: #14532d; }
    .hb--done { background: #f0fdf4; color: #166534; }
    .hb--pending { background: #fffbeb; color: #78350f; }
    .hb-icon { display: inline-flex; color: currentColor; opacity: .85; }
    .hb-steps span { display: inline-flex; align-items: center; gap: 5px; }
    .hb-text { flex: 1; margin: 0; min-width: 200px; }
    .hb-steps { display: flex; gap: 14px; margin-top: 4px; font-size: 12px; color: #64748b; flex-wrap: wrap; }
    .hb-ok { color: #15803d; font-weight: 600; }
    .hb-btn { border: 0; border-radius: 999px; padding: 8px 16px; background: #2e7d32; color: #fff;
      font-weight: 600; font-size: 13px; cursor: pointer; white-space: nowrap; }
    .hb-btn:hover:not(:disabled) { background: #1b5e20; }
    .hb-btn:disabled { opacity: .6; cursor: wait; }
    .hb-wait { font-size: 12px; color: #64748b; font-style: italic; }
    .hb-actions { display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
    .hb-link { border: 0; background: none; padding: 2px 4px; font: inherit; font-size: 12px; color: #64748b;
      text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
    .hb-link:hover:not(:disabled) { color: #b91c1c; }
    .hb-link:disabled { opacity: .6; cursor: wait; }
    .hb-btn { display: inline-flex; align-items: center; gap: 6px; }
    .hb-btn--ghost { background: transparent; color: #166534; border: 1px solid #bbf7d0; }
    .hb-btn--ghost:hover:not(:disabled) { background: #dcfce7; }
    .hb-quote { margin: 6px 0 0; padding: 8px 12px; border-inline-start: 3px solid #86efac; background: #fff;
      border-radius: 8px; color: #14532d; font-style: italic; white-space: pre-line; }
    .hb-merci { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
    .hb-merci-label { font-size: 12px; font-weight: 600; color: #166534; }
    .hb-merci textarea { width: 100%; box-sizing: border-box; border: 1px solid #bbf7d0; border-radius: 10px;
      padding: 8px 10px; font: inherit; font-size: 13px; color: #1f2937; resize: vertical; background: #fff; }
    .hb-merci textarea:focus { outline: 2px solid #86efac; border-color: #4ade80; }
    .hb-merci-meta { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
    .hb-merci-check { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: #475569; cursor: pointer; }
    .hb-merci-count { font-size: 11px; color: #94a3b8; }
    .hb-merci-actions { display: flex; justify-content: flex-end; gap: 8px; }
  `]
})
export class HandoverBarComponent {
  private chatService = inject(ChatService);
  private remerciementService = inject(RemerciementService);
  private toastr = inject(ToastrService);
  private confirmDialog = inject(ConfirmService);

  readonly chat = input<any>();
  readonly currentUserId = input<number | null>(null);
  readonly updated = output<any>();
  busy = signal(false);

  // Thank-you note (beneficiary side, once the handover is complete)
  readonly merciMax = MERCI_MAX;
  writing = signal(false);
  merciText = signal('');
  merciPublic = signal(false);

  get isDonor(): boolean {
    return this.chat()?.donateur?.id === this.currentUserId();
  }

  get myConfirmation(): boolean {
    return this.isDonor ? !!this.chat()?.donateurConfirmed : !!this.chat()?.beneficiaireConfirmed;
  }

  get state(): 'pending' | 'active' | 'done' | 'closed' {
    if (this.chat()?.completedAt) return 'done';
    const statut = this.chat()?.demande?.statut;
    if (statut === 'APPROUVEE') return 'active';
    if (statut === 'EN_ATTENTE') return 'pending';
    return 'closed';
  }

  sendMerci(): void {
    const text = this.merciText().trim();
    if (text.length < 3 || !this.chat()?.demande?.id) return;
    this.busy.set(true);
    this.remerciementService.envoyer(this.chat().demande.id, text, this.merciPublic()).subscribe({
      next: (merci) => {
        this.busy.set(false);
        this.writing.set(false);
        this.merciText.set('');
        // The bar itself shows the sent note: no toast needed.
        this.updated.emit({ ...this.chat(), remerciement: merci });
      },
      error: (err) => {
        this.busy.set(false);
        this.toastr.error(err.error?.message || tr('hand.noteErr'));
      }
    });
  }

  async cancel(): Promise<void> {
    const other = (this.isDonor ? this.chat()?.beneficiaire?.prenom : this.chat()?.donateur?.prenom) || '';
    const ok = await this.confirmDialog.ask({
      title: tr('hand.cancelQ'),
      message: tr(this.isDonor ? 'hand.cancelMsgDonor' : 'hand.cancelMsgMe', { name: other }),
      confirmLabel: tr('hand.cancelYes'),
      cancelLabel: tr('hand.cancelNo'),
      tone: 'danger'
    });
    if (!ok) return;
    this.busy.set(true);
    this.chatService.cancelHandover(this.chat().id).subscribe({
      next: (chat) => {
        this.busy.set(false);
        this.updated.emit(chat);   // the bar itself now shows the exchange is closed
      },
      error: (err) => {
        this.busy.set(false);
        this.toastr.error(err.error?.message || tr('hand.cancelErr'));
      }
    });
  }

  confirm(): void {
    this.busy.set(true);
    this.chatService.confirmHandover(this.chat().id).subscribe({
      next: (chat) => {
        this.busy.set(false);
        this.updated.emit(chat);
      },
      error: (err) => {
        this.busy.set(false);
        this.toastr.error(err.error?.message || tr('hand.confErr'));
      }
    });
  }
}
