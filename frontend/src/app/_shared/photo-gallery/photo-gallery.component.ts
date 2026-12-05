import { Component, HostListener, input, linkedSignal, output } from '@angular/core';

import { TranslatePipe } from '../../_i18n/t.pipe';
import { IconComponent } from '../icon/icon.component';
import { MiniaturePipe } from '../miniature.pipe';

/** Full-screen viewer for a don's photos: arrows / swipe-free buttons, Esc to close. */
@Component({
    selector: 'app-photo-gallery',
    imports: [MiniaturePipe, IconComponent, TranslatePipe],
    template: `
    <div class="pg-backdrop" (click)="closed.emit()" role="dialog" aria-modal="true" [attr.aria-label]="'gal.photos' | t">
      <button type="button" class="pg-close" (click)="closed.emit()" [attr.aria-label]="'common.close' | t"><app-icon name="x" [size]="18"></app-icon></button>
    
      @if (photos().length > 1) {
        <button type="button" class="pg-nav pg-nav--prev"
          (click)="prev(); $event.stopPropagation()" [attr.aria-label]="'gal.prev' | t"><app-icon name="chevronLeft" [size]="22"></app-icon></button>
        }
    
        <figure class="pg-figure" (click)="$event.stopPropagation()">
          <img [src]="photos()[current()] | miniature: 1600" [alt]="(title() || ('gal.photo' | t)) + ' ' + (current() + 1)" class="pg-img" />
          @if (title() || photos().length > 1) {
            <figcaption class="pg-caption">
              @if (title()) {
                <span>{{ title() }}</span>
              }
              @if (photos().length > 1) {
                <span>{{ current() + 1 }} / {{ photos().length }}</span>
              }
            </figcaption>
          }
          @if (photos().length > 1) {
            <div class="pg-thumbs">
              @for (p of photos(); track p; let i = $index) {
                <button type="button"
                  class="pg-thumb" [class.pg-thumb--active]="i === current()" (click)="current.set(i)">
                  <img loading="lazy" decoding="async" [src]="p | miniature: 200" alt="" />
                </button>
              }
            </div>
          }
        </figure>
    
        @if (photos().length > 1) {
          <button type="button" class="pg-nav pg-nav--next"
            (click)="next(); $event.stopPropagation()" [attr.aria-label]="'gal.next' | t"><app-icon name="chevronRight" [size]="22"></app-icon></button>
          }
        </div>
    `,
    styles: [`
    .pg-backdrop { direction: ltr; position: fixed; inset: 0; z-index: 300; background: rgba(10,12,16,.92);
      display: flex; align-items: center; justify-content: center; padding: 24px; }
    .pg-figure { margin: 0; display: flex; flex-direction: column; align-items: center; gap: 12px; max-width: min(1000px, 100%); }
    .pg-img { max-width: 100%; max-height: 72vh; object-fit: contain; border-radius: 12px; box-shadow: 0 20px 60px rgba(0,0,0,.5); background: #111; }
    .pg-caption { color: #e5e7eb; font-size: 14px; display: flex; gap: 14px; }
    .pg-thumbs { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
    .pg-thumb { width: 56px; height: 56px; padding: 0; border-radius: 8px; overflow: hidden; cursor: pointer;
      border: 2px solid transparent; opacity: .6; background: #222; }
    .pg-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .pg-thumb--active { border-color: #4caf50; opacity: 1; }
    .pg-close { position: fixed; top: 16px; right: 18px; width: 40px; height: 40px; border-radius: 50%;
      border: 0; background: rgba(255,255,255,.12); color: #fff; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
    .pg-nav { width: 48px; height: 48px; border-radius: 50%; border: 0; flex-shrink: 0;
      background: rgba(255,255,255,.12); color: #fff; cursor: pointer; margin: 0 12px; display: inline-flex; align-items: center; justify-content: center; }
    .pg-nav:hover, .pg-close:hover { background: rgba(255,255,255,.22); }
    @media (max-width: 640px) {
      .pg-nav { position: fixed; bottom: 18px; margin: 0; }
      .pg-nav--prev { left: 18px; } .pg-nav--next { right: 18px; }
    }
  `]
})
export class PhotoGalleryComponent {
  readonly photos = input<string[]>([]);
  /** Photo shown first. */
  readonly index = input(0);
  readonly title = input('');
  readonly closed = output<void>();

  /** Photo currently shown: starts at `index`, then follows the arrows and thumbnails. */
  readonly current = linkedSignal(() => this.index());

  next(): void { this.current.update(i => (i + 1) % this.photos().length); }
  prev(): void { this.current.update(i => (i - 1 + this.photos().length) % this.photos().length); }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') this.closed.emit();
    else if (e.key === 'ArrowRight' && this.photos().length > 1) this.next();
    else if (e.key === 'ArrowLeft' && this.photos().length > 1) this.prev();
  }
}
