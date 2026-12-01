export const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
export const diffDays = (a: string, b: string) => Math.round((parseYmd(a).getTime() - parseYmd(b).getTime()) / 86400000);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** "09:30" -> 570 */
export const mins = (hhmm: string) => { const [h, m] = (hhmm || '00:00').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
/** 570 -> "09:30" */
export const hhmm = (m: number) => { const v = ((Math.round(m) % 1440) + 1440) % 1440; return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`; };
export const nowMins = (d = new Date()) => d.getHours() * 60 + d.getMinutes();

/** Saturday-first week (Egypt): returns YYYY-MM-DD of the week's first day */
export function weekStartOf(date: string, first = 6): string {
  const d = parseYmd(date);
  const diff = (d.getDay() - first + 7) % 7;
  return addDays(date, -diff);
}
export function weekDates(start: string): string[] { return Array.from({ length: 7 }, (_, i) => addDays(start, i)); }

export function fmtTime(hhmmStr: string, lang: 'ar' | 'en'): string {
  const m = mins(hhmmStr);
  const h24 = Math.floor(m / 60);
  const mm = m % 60;
  if (lang === 'en') {
    const h = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h}:${pad(mm)} ${h24 < 12 ? 'AM' : 'PM'}`;
  }
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  const period = h24 < 12 ? 'ص' : 'م';
  return mm === 0 ? `${h} ${period}` : `${h}:${pad(mm)} ${period}`;
}
export function fmtDur(m: number, lang: 'ar' | 'en'): string {
  if (m <= 0) return lang === 'ar' ? '٠ د' : '0m';
  const h = Math.floor(m / 60), mm = m % 60;
  if (lang === 'en') return [h ? `${h}h` : '', mm ? `${mm}m` : ''].filter(Boolean).join(' ');
  if (h === 0) return `${mm} د`;
  if (mm === 0) return h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${h} ساعات`;
  return `${h}س ${mm}د`;
}
export function dateLabel(date: string, today: string, lang: 'ar' | 'en'): string {
  const d = parseYmd(date);
  const dd = diffDays(date, today);
  if (dd === 0) return lang === 'ar' ? 'النهاردة' : 'Today';
  if (dd === 1) return lang === 'ar' ? 'بكرة' : 'Tomorrow';
  if (dd === -1) return lang === 'ar' ? 'امبارح' : 'Yesterday';
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
}
export function shortDate(date: string, lang: 'ar' | 'en'): string {
  const d = parseYmd(date);
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short' });
}
export function longDate(date: string, lang: 'ar' | 'en'): string {
  const d = parseYmd(date);
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
}
