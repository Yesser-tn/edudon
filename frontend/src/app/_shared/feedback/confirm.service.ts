import { Injectable, signal } from '@angular/core';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** 'danger' for destructive actions (delete, archive), 'primary' otherwise. */
  tone?: 'danger' | 'primary';
}

interface OpenDialog extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

/**
 * Replaces the browser's confirm(): `if (!(await confirm.ask({...}))) return;`
 * The dialog itself is <app-confirm-dialog>, mounted once in the root component.
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly current = signal<OpenDialog | null>(null);

  ask(options: ConfirmOptions): Promise<boolean> {
    // A new question replaces an unanswered one (answered "no").
    this.current()?.resolve(false);
    return new Promise<boolean>(resolve => this.current.set({ tone: 'primary', ...options, resolve }));
  }

  answer(ok: boolean): void {
    const dialog = this.current();
    if (!dialog) return;
    this.current.set(null);
    dialog.resolve(ok);
  }
}
