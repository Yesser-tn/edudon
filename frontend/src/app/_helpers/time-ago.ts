import { currentLocale, tr } from '../_i18n/i18n.service';

/** "à l'instant", "il y a 5 min", "il y a 3 h", "hier", "il y a 4 j", then a short date (in the current language). */
export function timeAgo(value: string | Date | null | undefined): string {
  if (!value) return '';
  const date = typeof value === 'string' ? new Date(value) : value;
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diff < 60) return tr('time.now');
  if (diff < 3600) return tr('time.min', { n: Math.floor(diff / 60) });
  if (diff < 86400) return tr('time.hour', { n: Math.floor(diff / 3600) });
  if (diff < 172800) return tr('time.yesterday');
  if (diff < 604800) return tr('time.day', { n: Math.floor(diff / 86400) });
  return date.toLocaleDateString(currentLocale(), { day: 'numeric', month: 'short' });
}

/** Time shown between messages: relative when recent, then day and hour. */
export function messageTime(value: string): string {
  if (!value) return '';
  const date = new Date(value);
  const minutes = (Date.now() - date.getTime()) / 60000;
  if (minutes < 60) return timeAgo(date);
  const time = date.toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit' });
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return `${tr('time.today')} ${time}`;
  if (date.toDateString() === yesterday.toDateString()) return `${tr('time.yesterdayCap')} ${time}`;
  return `${date.toLocaleDateString(currentLocale(), { day: '2-digit', month: 'short' })} · ${time}`;
}
