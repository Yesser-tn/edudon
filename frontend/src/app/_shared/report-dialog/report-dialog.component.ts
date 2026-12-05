import { Component, HostListener, inject, input, output, signal } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { DonService } from '../../_services/don.service';
import { TranslatePipe } from '../../_i18n/t.pipe';
import { tr } from '../../_i18n/i18n.service';
import { IconComponent } from '../icon/icon.component';

/** Lets a member tell us that a don looks wrong. One report per member and per don. */
@Component({
    selector: 'app-report-dialog',
    imports: [FormsModule, IconComponent, TranslatePipe],
    template: `
    <div class="rd-backdrop" (click)="close()">
      <form class="rd" (click)="$event.stopPropagation()" (ngSubmit)="send()" role="dialog" aria-modal="true"
        aria-labelledby="rd-title">
        <header class="rd-head">
          <div>
            <h2 id="rd-title">{{ 'rep.title' | t }}</h2>
            <p>« {{ title() }} » — {{ 'rep.anon' | t }}</p>
          </div>
          <button type="button" class="rd-x" (click)="close()" [attr.aria-label]="'common.close' | t"><app-icon name="x" [size]="16"></app-icon></button>
        </header>
    
        <fieldset class="rd-options">
          <legend>{{ 'rep.what' | t }}</legend>
          @for (m of motifs; track m) {
            <label class="rd-option" [class.rd-option--on]="motif() === m">
              <input type="radio" name="motif" [value]="m" [(ngModel)]="motif" />
              <span>
                <strong>{{ ('rep.' + m) | t }}</strong>
                <small>{{ ('rep.' + m + 'h') | t }}</small>
              </span>
            </label>
          }
        </fieldset>
    
        <label class="rd-comment">
          <span>{{ 'rep.more' | t }} ({{ (motif() === 'AUTRE' ? 'rep.req' : 'rep.opt') | t }})</span>
          <textarea name="commentaire" [(ngModel)]="commentaire" rows="3" maxlength="500"
          [attr.placeholder]="'rep.ph' | t"></textarea>
          <small class="rd-count">{{ commentaire().length }}/500</small>
        </label>
    
        @if (error()) {
          <p class="rd-error"><app-icon name="alert" [size]="14"></app-icon> {{ error() }}</p>
        }
    
        <footer class="rd-actions">
          <button type="button" class="rd-btn rd-btn--ghost" (click)="close()">{{ 'common.cancel' | t }}</button>
          <button type="submit" class="rd-btn rd-btn--danger" [disabled]="!canSend || sending()">
            {{ (sending() ? 'rep.sending' : 'rep.send') | t }}
          </button>
        </footer>
      </form>
    </div>
    `,
    styles: [`
    .rd-backdrop { position: fixed; inset: 0; z-index: 250; background: rgba(15,23,42,.5);
      display: flex; align-items: center; justify-content: center; padding: 16px; }
    .rd { width: min(520px, 100%); max-height: calc(100vh - 32px); overflow-y: auto; background: #fff;
      border-radius: 16px; box-shadow: 0 24px 64px rgba(15,23,42,.25); padding: 22px; }
    .rd-head { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 16px; }
    .rd-head h2 { font-size: 18px; font-weight: 700; color: #111827; margin: 0; }
    .rd-head p { font-size: 13px; color: #6b7280; margin: 4px 0 0; }
    .rd-x { border: 0; background: #f3f4f6; width: 32px; height: 32px; border-radius: 50%; cursor: pointer;
      display: inline-flex; align-items: center; justify-content: center; color: #374151; flex-shrink: 0; }
    .rd-options { border: 0; padding: 0; margin: 0 0 14px; display: grid; gap: 8px; }
    .rd-options legend { font-size: 13px; font-weight: 600; color: #374151; margin-bottom: 8px; }
    .rd-option { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border: 1px solid #e5e7eb;
      border-radius: 10px; cursor: pointer; transition: border-color .15s, background .15s; }
    .rd-option:hover { border-color: #cbd5e1; }
    .rd-option--on { border-color: #dc2626; background: #fef2f2; }
    .rd-option input { margin-top: 3px; accent-color: #dc2626; }
    .rd-option strong { display: block; font-size: 14px; color: #111827; font-weight: 600; }
    .rd-option small { display: block; font-size: 12px; color: #6b7280; margin-top: 1px; }
    .rd-comment { display: block; font-size: 13px; color: #374151; font-weight: 600; position: relative; }
    .rd-comment textarea { width: 100%; margin-top: 6px; border: 1px solid #d1d5db; border-radius: 10px;
      padding: 10px 12px; font: inherit; font-weight: 400; font-size: 14px; resize: vertical; }
    .rd-comment textarea:focus { outline: none; border-color: #2e7d32; box-shadow: 0 0 0 3px rgba(46,125,50,.15); }
    .rd-count { position: absolute; inset-inline-end: 10px; bottom: 8px; font-size: 11px; color: #9ca3af; font-weight: 400; }
    .rd-error { display: flex; gap: 6px; align-items: center; color: #b91c1c; font-size: 13px; margin: 10px 0 0; }
    .rd-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px; }
    .rd-btn { border: 0; border-radius: 10px; padding: 10px 16px; font-size: 14px; font-weight: 600; cursor: pointer; }
    .rd-btn--ghost { background: #f3f4f6; color: #374151; }
    .rd-btn--danger { background: #dc2626; color: #fff; }
    .rd-btn--danger:disabled { opacity: .5; cursor: not-allowed; }
  `]
})
export class ReportDialogComponent {
  private donService = inject(DonService);

  readonly donId = input.required<number>();
  readonly title = input('');
  readonly closed = output<void>();
  readonly reported = output<string>();

  readonly motifs = ['PHOTO_TROMPEUSE', 'ARTICLE_NON_SCOLAIRE', 'CONTENU_INAPPROPRIE', 'ARNAQUE', 'AUTRE'];

  motif = signal('');
  commentaire = signal('');
  sending = signal(false);
  error = signal('');

  get canSend(): boolean {
    return !!this.motif() && (this.motif() !== 'AUTRE' || this.commentaire().trim().length > 0);
  }

  send(): void {
    if (!this.canSend) return;
    this.sending.set(true);
    this.error.set('');
    this.donService.signaler(this.donId(), this.motif(), this.commentaire().trim()).subscribe({
      next: () => {
        this.sending.set(false);
        this.reported.emit(tr('rep.thanks'));
      },
      error: (err) => {
        this.sending.set(false);
        this.error.set(err.error?.message || tr('rep.err'));
      }
    });
  }

  close(): void {
    if (!this.sending()) this.closed.emit();
  }

  @HostListener('document:keydown.escape')
  onEsc(): void { this.close(); }
}
