import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Small line-icon set (24×24, stroke = currentColor) so every screen uses the same,
 * sober visual language instead of emojis. Usage: <app-icon name="check" [size]="14" />
 */
const PATHS: Record<string, string[]> = {
  check:     ['M20 6L9 17l-5-5'],
  x:         ['M18 6L6 18', 'M6 6l12 12'],
  clock:     ['M12 22a10 10 0 100-20 10 10 0 000 20z', 'M12 6v6l4 2'],
  lock:      ['M5 11h14v10H5z', 'M8 11V7a4 4 0 018 0v4'],
  mail:      ['M4 4h16v16H4z', 'M22 6l-10 7L2 6'],
  alert:     ['M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z', 'M12 9v4', 'M12 17h.01'],
  info:      ['M12 22a10 10 0 100-20 10 10 0 000 20z', 'M12 16v-4', 'M12 8h.01'],
  bell:      ['M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9', 'M13.73 21a2 2 0 01-3.46 0'],
  trash:     ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6', 'M10 11v6', 'M14 11v6'],
  camera:    ['M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z', 'M12 17a4 4 0 100-8 4 4 0 000 8z'],
  star:      ['M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z'],
  plus:      ['M12 5v14', 'M5 12h14'],
  undo:      ['M3 7v6h6', 'M21 17a9 9 0 00-15-6.7L3 13'],
  heart:     ['M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 00-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 000-7.8z'],
  handshake: ['M8 12l3 3 6-6', 'M12 22a10 10 0 100-20 10 10 0 000 20z'],
  gift:      ['M20 12v10H4V12', 'M2 7h20v5H2z', 'M12 22V7', 'M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7z', 'M12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z'],
  inbox:     ['M22 12h-6l-2 3h-4l-2-3H2', 'M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z'],
  book:      ['M4 19.5A2.5 2.5 0 016.5 17H20', 'M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z'],
  backpack:  ['M5 10a4 4 0 014-4h6a4 4 0 014 4v10a2 2 0 01-2 2H7a2 2 0 01-2-2z', 'M9 6V4a3 3 0 016 0v2', 'M8 14h8'],
  mapPin:    ['M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z', 'M12 13a3 3 0 100-6 3 3 0 000 6z'],
  search:    ['M21 21l-4.35-4.35', 'M11 19a8 8 0 100-16 8 8 0 000 16z'],
  chevronLeft:  ['M15 18l-6-6 6-6'],
  chevronRight: ['M9 18l6-6-6-6'],
  trendUp:   ['M23 6l-9.5 9.5-5-5L1 18', 'M17 6h6v6'],
  circle:    ['M12 22a10 10 0 100-20 10 10 0 000 20z'],
  graduation:['M22 10L12 5 2 10l10 5 10-5z', 'M6 12v5c3 2 9 2 12 0v-5']
};

@Component({
  selector: 'app-icon',
  standalone: true,
  imports: [CommonModule],
  template: `
    <svg [attr.width]="size" [attr.height]="size" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         [attr.stroke-width]="stroke" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      <path *ngFor="let d of paths" [attr.d]="d"></path>
    </svg>
  `,
  styles: [':host { display: inline-flex; align-items: center; justify-content: center; line-height: 0; vertical-align: middle; }']
})
export class IconComponent {
  @Input() name = 'circle';
  @Input() size = 16;
  @Input() stroke = 2;

  get paths(): string[] {
    return PATHS[this.name] ?? PATHS['circle'];
  }
}
