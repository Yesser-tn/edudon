import { tr } from '../_i18n/i18n.service';

/** The 24 governorates offered in forms (the only values a don's region should take). */
export const GOUVERNORATS: readonly string[] = [
  'Tunis', 'Ariana', 'Ben Arous', 'Manouba', 'Nabeul', 'Zaghouan',
  'Bizerte', 'Béja', 'Jendouba', 'Kef', 'Siliana', 'Sousse',
  'Monastir', 'Mahdia', 'Sfax', 'Kairouan', 'Kasserine',
  'Sidi Bouzid', 'Gabès', 'Medenine', 'Tataouine', 'Gafsa', 'Tozeur', 'Kebili'
];

/**
 * Approximate centre (governorate capital) of each Tunisian governorate.
 * Used to estimate a distance before either person shares a position.
 */
const REGION_CENTERS: Record<string, [number, number]> = {
  'tunis': [36.8065, 10.1815],
  'ariana': [36.8625, 10.1956],
  'ben arous': [36.7531, 10.2189],
  'manouba': [36.8101, 10.0956],
  'nabeul': [36.4561, 10.7376],
  'zaghouan': [36.4029, 10.1429],
  'bizerte': [37.2744, 9.8739],
  'beja': [36.7256, 9.1817],
  'jendouba': [36.5011, 8.7802],
  'kef': [36.1822, 8.7148],
  'siliana': [36.0849, 9.3708],
  'sousse': [35.8256, 10.6084],
  'monastir': [35.7643, 10.8113],
  'mahdia': [35.5047, 11.0622],
  'sfax': [34.7406, 10.7603],
  'kairouan': [35.6781, 10.0963],
  'kasserine': [35.1676, 8.8365],
  'sidi bouzid': [35.0382, 9.4849],
  'gabes': [33.8815, 10.0982],
  'medenine': [33.3549, 10.5055],
  'tataouine': [32.9297, 10.4518],
  'gafsa': [34.4250, 8.7842],
  'tozeur': [33.9197, 8.1335],
  'kebili': [33.7044, 8.9690]
};

/** "Le Kef", "Béja ", "BEN AROUS" → the key used above. */
function normalize(region: string): string {
  return region
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/^(le|la)\s+/, '')
    .replace(/[-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function regionCenter(region: string | null | undefined): [number, number] | null {
  if (!region) return null;
  return REGION_CENTERS[normalize(region)] ?? null;
}

/** Straight-line distance in km, one decimal. */
export function distanceKm(a: [number, number], b: [number, number]): number {
  const toRad = (d: number) => d * Math.PI / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) * 10) / 10;
}

/** "850 m", "3,2 km", "270 km", in the current language. */
export function formatDistance(km: number): string {
  if (km < 1) return tr('unit.m', { n: Math.max(50, Math.round(km * 1000 / 50) * 50) });
  if (km < 10) return tr('unit.km', { n: km.toFixed(1).replace('.', ',') });
  return tr('unit.km', { n: Math.round(km) });
}

/**
 * The governorate (as listed in GOUVERNORATS) named in a free-text region:
 * "Le Kef" → "Kef", "sfax ville" → "Sfax". Empty string when none is recognised.
 */
export function gouvernoratOf(region: string | null | undefined): string {
  if (!region) return '';
  const key = normalize(region);
  return GOUVERNORATS.find(g => {
    const k = normalize(g);
    return key === k || key.startsWith(k + ' ');
  }) ?? '';
}
