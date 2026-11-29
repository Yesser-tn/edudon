import { currentLocale, tr } from '../_i18n/i18n.service';

/** Track record sent by the API next to a member (see ConfianceDTO). */
export interface Confiance {
  membreDepuis: string | null;
  remises: number;
  remerciements: number;
  actifRecemment: boolean;
}

/** "Membre depuis nov. 2026" */
export function membreDepuis(c: Confiance | null | undefined): string {
  if (!c?.membreDepuis) return '';
  const d = new Date(c.membreDepuis).toLocaleDateString(currentLocale(), { month: 'short', year: 'numeric' });
  return tr('trust.since', { d });
}

/** What a person asking for an item sees about a donor. */
export function confianceDonateur(c: Confiance | null | undefined): string[] {
  if (!c) return [];
  const out: string[] = [];
  if (c.remises > 0) out.push(tr('trust.handovers', { n: c.remises }));
  if (c.remerciements > 0) out.push(tr('trust.mercis', { n: c.remerciements }));
  return out.length ? out : [tr('trust.newDonor')];
}

/** What a donor sees about the person asking. */
export function confianceBeneficiaire(c: Confiance | null | undefined): string[] {
  if (!c) return [];
  const out = [c.remises > 0 ? tr('trust.got', { n: c.remises }) : tr('trust.nothing')];
  if (c.remerciements > 0) out.push(tr('trust.thanked', { n: c.remerciements }));
  return out;
}

/** "Amine T." : first name and initial, enough to recognise without exposing the full name. */
export function prenomInitiale(prenom?: string | null, nom?: string | null): string {
  const p = (prenom || '').trim();
  const n = (nom || '').trim();
  return n ? `${p} ${n.charAt(0).toUpperCase()}.` : p;
}
