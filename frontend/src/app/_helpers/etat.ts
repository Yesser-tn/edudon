import { tr } from '../_i18n/i18n.service';

/** Item condition, as stored by the API (Don.etat), worded in the current language. */
export const ETATS = ['NEUF', 'TRES_BON', 'BON', 'USAGE'].map(value => ({
  value,
  get label() { return tr('etat.' + value); },
  get hint() { return tr('etat.' + value + 'h'); }
}));

export function etatLabel(value: string | null | undefined): string {
  return ETATS.find(e => e.value === value)?.label ?? '';
}

/** School level, stored in French by the forms. */
export function levelLabel(value: string | null | undefined): string {
  const key: Record<string, string> = { Primaire: 'lvl.Primaire', 'Collège': 'lvl.college', 'Lycée': 'lvl.lycee', Autre: 'lvl.Autre' };   // i18n-ignore
  return value ? (key[value] ? tr(key[value]) : value) : '';
}
