import { Pipe, PipeTransform, inject } from '@angular/core';
import { currentLocale, I18nService, tr } from './i18n.service';

/**
 * {{ 'nav.dashboard' | t }} or {{ 'notif.unread.other' | t: { n: count } }}
 * Impure so that the whole screen updates as soon as the language changes.
 */
@Pipe({ name: 't', standalone: true, pure: false })
export class TranslatePipe implements PipeTransform {
  private i18n = inject(I18nService);


  transform(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }
}

/** Governorate name in the current language; anything unknown is shown as written. */
export function govLabel(region: string | null | undefined): string {
  if (!region) return '';
  const key = 'gov.' + region.trim();
  const label = tr(key);
  return label === key ? region : label;
}

@Pipe({ name: 'gov', standalone: true, pure: false })
export class GovPipe implements PipeTransform {
  transform(region: string | null | undefined): string { return govLabel(region); }
}

/** {{ date | fdate }} → "12 nov.", {{ date | fdate: true }} → with the year. */
@Pipe({ name: 'fdate', standalone: true, pure: false })
export class DateFrPipe implements PipeTransform {
  transform(value: string | null | undefined, year = false): string {
    if (!value) return '';
    return new Date(value).toLocaleDateString(currentLocale(),
      { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) });
  }
}
