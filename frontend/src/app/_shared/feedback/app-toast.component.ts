import { Component } from '@angular/core';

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
    imports: [IconComponent, TranslatePipe],
    template: `
    <div class="at" role="status" [attr.aria-live]="isError ? 'assertive' : 'polite'">
      <span class="at-icon"><app-icon [name]="icon" [size]="18"></app-icon></span>
      <div class="at-body">
        @if (title()) {
          <p class="at-title">{{ title() }}</p>
        }
        @if (message()) {
          <p class="at-msg">{{ message() }}</p>
        }
      </div>
      <button type="button" class="at-close" (click)="remove(); $event.stopPropagation()" [attr.aria-label]="'common.close' | t">
        <app-icon name="x" [size]="14"></app-icon>
      </button>
      @if (options().timeOut) {
        <span class="at-time" [style.width]="(width() < 0 ? 100 : 100 - width()) + '%'"></span>
      }
    </div>
    `,
    // Enter and leave are CSS animations (styles.css): ngx-toastr adds toast-out when it closes.
    host: { 'animate.enter': 'at-in' },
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
