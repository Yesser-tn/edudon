import { Component, inject, input } from '@angular/core';
import { PwaService } from '../../_services/pwa.service';
import { TranslatePipe } from '../../_i18n/t.pipe';

/**
 * What the app says about itself: offline, a new version is ready, or "install EduDon".
 * At most one card at a time; a new version wins over the install suggestion.
 */
@Component({
  selector: 'app-pwa-prompts',
  imports: [TranslatePipe],
  template: `
    @if (!pwa.online()) {
      <div class="pw-offline" role="status" aria-live="polite">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="2" y1="2" x2="22" y2="22"/><path d="M8.5 16.5a5 5 0 017 0"/><path d="M2 8.82a15 15 0 014.17-2.65"/>
          <path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76"/><path d="M16.85 11.25a10 10 0 012.22 1.68"/><path d="M5 13a10 10 0 015.24-2.76"/><line x1="12" y1="20" x2="12.01" y2="20"/>
        </svg>
        <span><strong>{{ 'pwa.offline' | t }}</strong> {{ 'pwa.offlineSub' | t }}</span>
      </div>
    }

    @if (pwa.updateReady()) {
      <div class="pw-card" role="status" aria-live="polite">
        <span class="pw-badge" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 11-2.12-9.36L23 10"/>
          </svg>
        </span>
        <div class="pw-text">
          <p class="pw-title">{{ 'pwa.update' | t }}</p>
          <p class="pw-sub">{{ 'pwa.updateSub' | t }}</p>
        </div>
        <div class="pw-actions">
          <button type="button" class="pw-btn" (click)="pwa.reload()">{{ 'pwa.reload' | t }}</button>
        </div>
      </div>
    } @else if (pwa.iosHelp() || (member() && pwa.suggest())) {
      <div class="pw-card" role="dialog" aria-labelledby="pw-install-title" aria-describedby="pw-install-sub">
        <img class="pw-logo" src="icons/icon-192.png" alt="" width="48" height="48">
        <div class="pw-text">
          <p id="pw-install-title" class="pw-title">{{ 'pwa.install' | t }}</p>
          @if (pwa.ios) {
            <p id="pw-install-sub" class="pw-sub">
              {{ 'pwa.ios1' | t }}
              <svg class="pw-share" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" [attr.aria-label]="'pwa.share' | t" role="img">
                <path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>
              </svg>
              {{ 'pwa.ios2' | t }}
            </p>
          } @else {
            <p id="pw-install-sub" class="pw-sub">{{ 'pwa.installSub' | t }}</p>
          }
        </div>
        <div class="pw-actions">
          @if (pwa.ios) {
            <button type="button" class="pw-btn" (click)="pwa.snooze()">{{ 'pwa.gotIt' | t }}</button>
          } @else {
            <button type="button" class="pw-btn pw-btn--ghost" (click)="pwa.snooze()">{{ 'pwa.later' | t }}</button>
            <button type="button" class="pw-btn" (click)="pwa.install()">{{ 'pwa.installBtn' | t }}</button>
          }
        </div>
      </div>
    }
  `,
  styles: [`
    .pw-offline {
      position: fixed; top: calc(10px + env(safe-area-inset-top)); left: 50%; transform: translateX(-50%);
      z-index: 9000; display: flex; align-items: center; gap: 8px; max-width: calc(100vw - 24px);
      padding: 8px 14px; border-radius: 999px; background: #1e293b; color: #f1f5f9;
      font-size: 13px; line-height: 1.35; box-shadow: 0 8px 24px rgba(15, 23, 42, .25);
      animation: pwDrop .25s cubic-bezier(.22, 1, .36, 1) both;
    }
    .pw-offline svg { flex: none; color: #fbbf24; }
    .pw-offline strong { font-weight: 700; }

    .pw-card {
      /* Centred: clear of the side menu and of the toasts (bottom right). */
      position: fixed; z-index: 9000; left: 0; right: 0; margin: 0 auto; bottom: 24px; width: min(420px, calc(100vw - 24px));
      display: grid; grid-template-columns: auto 1fr; gap: 12px 14px; align-items: center;
      padding: 16px 16px 14px; border-radius: 20px; background: #fff; border: 1px solid #e7efe7;
      box-shadow: 0 20px 50px rgba(15, 23, 42, .18); animation: pwRise .3s cubic-bezier(.22, 1, .36, 1) both;
    }
    .pw-logo { width: 48px; height: 48px; border-radius: 12px; }
    .pw-badge {
      width: 48px; height: 48px; border-radius: 14px; display: inline-flex; align-items: center; justify-content: center;
      background: #ecfdf3; color: #15803d;
    }
    .pw-text { min-width: 0; }
    .pw-title { margin: 0; font-size: 15px; font-weight: 700; color: #0f172a; }
    .pw-sub { margin: 3px 0 0; font-size: 13px; line-height: 1.5; color: #475569; }
    .pw-share { display: inline-block; vertical-align: -2px; color: #2563eb; margin: 0 1px; }
    .pw-actions { grid-column: 1 / -1; display: flex; gap: 8px; justify-content: flex-end; }
    .pw-btn {
      border: 0; border-radius: 12px; padding: 10px 18px; font: inherit; font-size: 14px; font-weight: 600;
      cursor: pointer; background: #2e7d32; color: #fff; transition: background .15s;
    }
    .pw-btn:hover { background: #1b5e20; }
    .pw-btn--ghost { background: #f1f5f9; color: #334155; }
    .pw-btn--ghost:hover { background: #e2e8f0; }
    .pw-btn:focus-visible { outline: 3px solid #93c5fd; outline-offset: 2px; }

    /* Phones: full width at the bottom, above the home bar. */
    @media (max-width: 640px) {
      .pw-card { width: auto; left: 12px; right: 12px; bottom: calc(12px + env(safe-area-inset-bottom)); }
      .pw-actions .pw-btn { flex: 1; }
    }

    @keyframes pwRise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
    @keyframes pwDrop { from { opacity: 0; transform: translate(-50%, -10px); } to { opacity: 1; transform: translate(-50%, 0); } }
    @media (prefers-reduced-motion: reduce) { .pw-card, .pw-offline { animation: none; } }
  `]
})
export class PwaPromptsComponent {
  pwa = inject(PwaService);
  /** The install suggestion is only for members who are logged in. */
  member = input(false);
}
