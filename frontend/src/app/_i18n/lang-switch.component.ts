import { Component, Input } from '@angular/core';
import { NgFor } from '@angular/common';
import { I18nService, LANGS } from './i18n.service';

/** FR · ع segmented switch. `tone="dark"` for dark backgrounds. */
@Component({
  selector: 'app-lang-switch',
  standalone: true,
  imports: [NgFor],
  template: `
    <div class="ls" [class.ls--dark]="tone === 'dark'" role="radiogroup" aria-label="Langue / اللغة">
      <button *ngFor="let l of langs" type="button" role="radio" class="ls-btn"
              [class.ls-btn--on]="i18n.lang() === l.code" [attr.aria-checked]="i18n.lang() === l.code"
              [attr.lang]="l.code" [title]="l.label" (click)="i18n.set(l.code)">{{ l.short }}</button>
    </div>
  `,
  styles: [`
    .ls { display: inline-flex; padding: 3px; gap: 2px; border-radius: 10px; background: #f1f5f9; border: 1px solid #e2e8f0; direction: ltr; }
    .ls-btn { min-width: 32px; height: 28px; padding: 0 8px; border: 0; border-radius: 7px; background: transparent;
      font: inherit; font-size: 12px; font-weight: 700; color: #64748b; cursor: pointer; transition: background .15s, color .15s; }
    .ls-btn[lang="ar"] { font-size: 14px; }
    .ls-btn:hover { color: #0f172a; }
    .ls-btn--on { background: #fff; color: #1b5e20; box-shadow: 0 1px 3px rgba(15,23,42,.12); }
    .ls--dark { background: rgba(255,255,255,.08); border-color: rgba(255,255,255,.16); }
    .ls--dark .ls-btn { color: rgba(255,255,255,.7); }
    .ls--dark .ls-btn--on { background: #fff; color: #1b5e20; }
  `]
})
export class LangSwitchComponent {
  @Input() tone: 'light' | 'dark' = 'light';
  readonly langs = LANGS;
  constructor(public i18n: I18nService) {}
}
