import { Component } from '@angular/core';
import { NgIf } from '@angular/common';
import { animate, state, style, transition, trigger } from '@angular/animations';
import { Toast } from 'ngx-toastr';
import { IconComponent } from '../icon/icon.component';
import { TranslatePipe } from '../../_i18n/t.pipe';

/**
 * The one toast used across the app: a white card with a coloured icon, an optional
 * title, the message, a close button and a thin time line. Registered as ngx-toastr's
 * toastComponent, so every `toastr.success/error/info/warning` call gets it.
 */
@Component({
  selector: '[app-toast]',
  standalone: true,
  imports: [NgIf, IconComponent, TranslatePipe],
  template: `
    <div class="at" role="status" [attr.aria-live]="isError ? 'assertive' : 'polite'">
      <span class="at-icon"><app-icon [name]="icon" [size]="18"></app-icon></span>
      <div class="at-body">
        <p class="at-title" *ngIf="title">{{ title }}</p>
        <p class="at-msg" *ngIf="message">{{ message }}</p>
      </div>
      <button type="button" class="at-close" (click)="remove(); $event.stopPropagation()" [attr.aria-label]="'common.close' | t">
        <app-icon name="x" [size]="14"></app-icon>
      </button>
      <span class="at-time" *ngIf="options.timeOut" [style.width]="(width < 0 ? 100 : 100 - width) + '%'"></span>
    </div>
  `,
  animations: [
    trigger('flyInOut', [
      state('inactive', style({ opacity: 0, transform: 'translateY(12px) scale(.97)' })),
      state('active', style({ opacity: 1, transform: 'none' })),
      state('removed', style({ opacity: 0, transform: 'translateY(8px) scale(.97)' })),
      transition('inactive => active', animate('220ms cubic-bezier(.22,1,.36,1)')),
      transition('active => removed', animate('180ms ease-in'))
    ])
  ],
  preserveWhitespaces: false
})
export class AppToastComponent extends Toast {
  get kind(): 'success' | 'error' | 'warning' | 'info' {
    const t = this.toastPackage.toastType;
    return t.includes('error') ? 'error' : t.includes('warning') ? 'warning' : t.includes('info') ? 'info' : 'success';
  }
  get isError(): boolean { return this.kind === 'error'; }
  get icon(): string {
    return { success: 'check', error: 'alert', warning: 'alert', info: 'info' }[this.kind];
  }
}
