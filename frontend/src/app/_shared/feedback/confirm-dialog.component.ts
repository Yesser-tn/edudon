import { AfterViewChecked, Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { NgIf } from '@angular/common';
import { ConfirmService } from './confirm.service';
import { IconComponent } from '../icon/icon.component';
import { TranslatePipe } from '../../_i18n/t.pipe';

/** The single confirmation dialog of the app (see ConfirmService). */
@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [NgIf, IconComponent, TranslatePipe],
  template: `
    <div *ngIf="confirm.current() as d" class="cd-overlay" (click)="confirm.answer(false)">
      <div class="cd-box" role="alertdialog" aria-modal="true" aria-labelledby="cd-title"
           [attr.aria-describedby]="d.message ? 'cd-msg' : null" (click)="$event.stopPropagation()">
        <span class="cd-icon" [class.cd-icon--danger]="d.tone === 'danger'">
          <app-icon [name]="d.tone === 'danger' ? 'alert' : 'info'" [size]="22"></app-icon>
        </span>
        <h2 id="cd-title" class="cd-title">{{ d.title }}</h2>
        <p id="cd-msg" class="cd-msg" *ngIf="d.message">{{ d.message }}</p>
        <div class="cd-actions">
          <button type="button" class="cd-btn cd-btn--ghost" (click)="confirm.answer(false)">{{ d.cancelLabel || ('common.cancel' | t) }}</button>
          <button #ok type="button" class="cd-btn" [class.cd-btn--danger]="d.tone === 'danger'"
                  (click)="confirm.answer(true)">{{ d.confirmLabel || ('common.confirm' | t) }}</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .cd-overlay { position: fixed; inset: 0; z-index: 10000; background: rgba(15, 23, 42, .45); backdrop-filter: blur(3px);
      display: flex; align-items: center; justify-content: center; padding: 16px; animation: cdFade .18s ease both; }
    .cd-box { width: 100%; max-width: 400px; background: #fff; border-radius: 20px; padding: 28px 26px 22px;
      box-shadow: 0 24px 60px rgba(15, 23, 42, .22); text-align: center; animation: cdPop .24s cubic-bezier(.22,1,.36,1) both; }
    .cd-icon { width: 52px; height: 52px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
      background: #ecfdf3; color: #15803d; margin-bottom: 14px; }
    .cd-icon--danger { background: #fef2f2; color: #dc2626; }
    .cd-title { font-size: 17px; font-weight: 700; color: #0f172a; margin: 0 0 6px; }
    .cd-msg { font-size: 14px; color: #475569; line-height: 1.55; margin: 0 0 20px; }
    .cd-actions { display: flex; gap: 10px; justify-content: center; margin-top: 18px; }
    .cd-btn { flex: 1; max-width: 170px; border: 0; border-radius: 12px; padding: 11px 16px; font: inherit; font-size: 14px;
      font-weight: 600; cursor: pointer; background: #2e7d32; color: #fff; transition: background .15s, transform .15s; }
    .cd-btn:hover { background: #1b5e20; }
    .cd-btn--danger { background: #dc2626; }
    .cd-btn--danger:hover { background: #b91c1c; }
    .cd-btn--ghost { background: #f1f5f9; color: #334155; }
    .cd-btn--ghost:hover { background: #e2e8f0; }
    .cd-btn:focus-visible { outline: 3px solid #93c5fd; outline-offset: 2px; }
    @keyframes cdFade { from { opacity: 0; } to { opacity: 1; } }
    @keyframes cdPop { from { opacity: 0; transform: translateY(10px) scale(.96); } to { opacity: 1; transform: none; } }
  `]
})
export class ConfirmDialogComponent implements AfterViewChecked {
  @ViewChild('ok') okButton?: ElementRef<HTMLButtonElement>;
  private focused = false;

  constructor(public confirm: ConfirmService) {}

  /** Focus the main action when the dialog opens (keyboard users can answer at once). */
  ngAfterViewChecked(): void {
    if (this.confirm.current() && this.okButton && !this.focused) {
      this.okButton.nativeElement.focus();
      this.focused = true;
    } else if (!this.confirm.current()) {
      this.focused = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.confirm.current()) this.confirm.answer(false);
  }
}
