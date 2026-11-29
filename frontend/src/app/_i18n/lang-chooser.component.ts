import { Component } from '@angular/core';
import { NgFor } from '@angular/common';
import { I18nService, LANGS } from './i18n.service';

/** First visit: one question, two big buttons, each in its own language. */
@Component({
  selector: 'app-lang-chooser',
  standalone: true,
  imports: [NgFor],
  template: `
    <div class="lc" role="dialog" aria-modal="true" aria-labelledby="lc-title">
      <div class="lc-card">
        <img src="assets/images/logo.png" alt="" class="lc-logo" />
        <h2 id="lc-title"><span lang="ar" dir="rtl">اختر لغتك</span><span lang="fr" dir="ltr">Choisissez votre langue</span></h2>
        <button *ngFor="let l of langs" type="button" class="lc-btn" [attr.lang]="l.code" (click)="i18n.set(l.code)">{{ l.label }}</button>
      </div>
    </div>
  `,
  styles: [`
    .lc { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 16px;
      background: rgba(15,23,42,.6); }
    .lc-card { width: min(380px, 100%); background: #fff; border-radius: 20px; padding: 28px 24px; display: flex;
      flex-direction: column; align-items: center; gap: 12px; box-shadow: 0 24px 64px rgba(15,23,42,.3); }
    .lc-logo { height: 52px; }
    h2 { display: flex; flex-direction: column; text-align: center; gap: 2px; margin: 4px 0 10px; font-size: 18px; font-weight: 700; color: #0f172a; }
    .lc-btn { width: 100%; min-height: 56px; border: 2px solid #d8e4d8; border-radius: 14px; background: #fff; font: inherit;
      font-size: 20px; font-weight: 700; color: #1b5e20; cursor: pointer; }
    .lc-btn:hover { background: #f0fdf4; border-color: #2e7d32; }
  `]
})
export class LangChooserComponent {
  readonly langs = [...LANGS].reverse();   // Arabic first
  constructor(public i18n: I18nService) {}
}
