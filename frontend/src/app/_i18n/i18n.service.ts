import { Injectable, signal, computed } from '@angular/core';
import { FR } from './fr';
import { AR } from './ar';

export type Lang = 'fr' | 'ar';
export const LANGS: { code: Lang; label: string; short: string }[] = [
  { code: 'fr', label: 'Français', short: 'FR' },
  { code: 'ar', label: 'العربية', short: 'ع' }
];

type Dict = { [key: string]: string | Dict };
const DICTS: Record<Lang, Dict> = { fr: FR, ar: AR };
const STORAGE_KEY = 'lang';

/** The language in use, readable from plain functions (timeAgo, labels…). */
let current: Lang = 'fr';
export function currentLang(): Lang { return current; }

/** Translate outside components (helpers, services): same rules as I18nService.t(). */
export function tr(key: string, params?: Record<string, string | number>): string {
  let text = lookup(DICTS[current], key) ?? lookup(DICTS.fr, key) ?? key;
  if (params) {
    // In Arabic, isolate inserted names so Latin letters don't drag punctuation around.
    const wrap = (v: string) => current === 'ar' && /[A-Za-zÀ-ÿ]/.test(v) ? `\u2068${v}\u2069` : v;
    for (const [k, v] of Object.entries(params)) text = text.split(`{${k}}`).join(wrap(String(v)));
  }
  return text;
}

/** Locale for Intl / toLocale* calls. Arabic uses Tunisian Arabic with Latin digits. */
export function currentLocale(): string {
  return current === 'ar' ? 'ar-TN-u-nu-latn' : 'fr-FR';
}

/**
 * Runtime translations. Keys are dotted paths ("nav.dashboard"); a missing key falls back
 * to French, then to the key itself, so a gap never breaks a screen.
 * Arabic switches the whole document to right-to-left.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly lang = signal<Lang>(I18nService.initial());
  /** What the member picked (null until then). The admin space may show French meanwhile. */
  readonly chosen = signal<Lang | null>(I18nService.saved());
  private readonly frenchOnly = signal(false);
  readonly mustChoose = computed(() => !this.chosen() && !this.frenchOnly());
  readonly isRtl = computed(() => this.lang() === 'ar');

  constructor() {
    this.apply(this.lang());
  }

  set(lang: Lang): void {
    this.chosen.set(lang);
    this.lang.set(lang);
    localStorage.setItem(STORAGE_KEY, lang);
    this.apply(lang);
  }

  /** The admin space is French only. The member's own choice is kept and comes back on leaving. */
  forceFrench(on: boolean): void {
    this.frenchOnly.set(on);
    const lang = on ? 'fr' : I18nService.initial();
    this.lang.set(lang);
    this.apply(lang);
  }

  /** t('home.hero.title') or t('notif.unread', { n: 3 }) */
  t(key: string, params?: Record<string, string | number>): string {
    this.lang();   // read the signal so callers re-render on change
    return tr(key, params);
  }

  /** Picks the singular or plural form: tn('notif.unread', n) uses keys "...one" / "...other". */
  tn(key: string, n: number, params?: Record<string, string | number>): string {
    return this.t(`${key}.${n === 1 ? 'one' : 'other'}`, { n, ...params });
  }

  private apply(lang: Lang): void {
    current = lang;
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = tr('common.appTitle');
  }

  private static saved(): Lang | null {
    const saved = localStorage.getItem(STORAGE_KEY) as Lang | null;
    return saved && saved in DICTS ? saved : null;
  }

  private static initial(): Lang {
    const saved = I18nService.saved();
    if (saved) return saved;
    const nav = (navigator.language || 'fr').slice(0, 2);
    return nav === 'ar' ? 'ar' : 'fr';
  }
}

function lookup(dict: Dict, key: string): string | undefined {
  let node: string | Dict | undefined = dict;
  for (const part of key.split('.')) {
    if (node == null || typeof node === 'string') return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
}
