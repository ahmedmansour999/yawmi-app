import { Lang, Prio } from './models';
import { addDays, hhmm, parseYmd } from './util';

export interface Parsed { title: string; date: string; start?: string; dur?: number; prio?: Prio; area?: string; }

const AR_DIGITS: Record<string, string> = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
const norm = (s: string) => s.replace(/[٠-٩]/g, d => AR_DIGITS[d] || d).replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');

const WEEKDAYS = [
  ['الاحد', 'حد', 'sunday'], ['الاتنين', 'الاثنين', 'اتنين', 'monday'], ['التلات', 'الثلاثاء', 'تلات', 'tuesday'],
  ['الاربع', 'الاربعاء', 'اربع', 'wednesday'], ['الخميس', 'خميس', 'thursday'], ['الجمعه', 'جمعه', 'friday'], ['السبت', 'سبت', 'saturday'],
];

export function parseQuick(input: string, today: string, lang: Lang): Parsed {
  let s = ' ' + norm(input.trim()).toLowerCase() + ' ';
  let date = today;
  let start: string | undefined;
  let dur: number | undefined;
  let prio: Prio | undefined;
  let area: string | undefined;
  const eat = (re: RegExp) => { const m = s.match(re); if (m) s = s.replace(re, ' '); return m; };

  if (/\b(بعد بكره|بعد بكرة)\b/.test(s)) { date = addDays(today, 2); eat(/\b(بعد بكره|بعد بكرة)\b/); }
  else if (/\b(بكره|بكرة|غدا|غداً|غدًا|tomorrow)\b/.test(s)) { date = addDays(today, 1); eat(/\b(بكره|بكرة|غدا|غداً|غدًا|tomorrow)\b/); }
  else if (/\b(النهارده|النهاردة|اليوم|today)\b/.test(s)) { date = today; eat(/\b(النهارده|النهاردة|اليوم|today)\b/); }
  else {
    let hit = false;
    for (let i = 0; i < 7 && !hit; i++) {
      for (const w of WEEKDAYS[i]) {
        if (new RegExp(`\\b${w}\\b`).test(s)) {
          const cur = parseYmd(today).getDay();
          let delta = (i - cur + 7) % 7;
          if (delta === 0) delta = 7;
          date = addDays(today, delta);
          eat(new RegExp(`\\b${w}\\b`));
          hit = true;
          break;
        }
      }
    }
  }

  const dm = eat(/\b(\d+(?:\.\d+)?)\s*(?:ساعه|ساعات|hour|hours)\b/);
  if (dm) dur = Math.round(parseFloat(dm[1]) * 60);
  if (!dur && /\b(ساعتين|ساعتان)\b/.test(s)) { dur = 120; eat(/\b(ساعتين|ساعتان)\b/); }
  if (!dur && /\b(نص ساعه|نصف ساعه|half an hour)\b/.test(s)) { dur = 30; eat(/\b(نص ساعه|نصف ساعه|half an hour)\b/); }
  if (!dur && /\b(ربع ساعه|quarter)\b/.test(s)) { dur = 15; eat(/\b(ربع ساعه|quarter)\b/); }
  if (!dur && /\b(ساعه|hour)\b/.test(s)) { dur = 60; eat(/\b(ساعه|hour)\b/); }
  const dmin = eat(/\b(\d{1,3})\s*(?:دقيقه|دقايق|دقيقة|دقائق|min|mins|minutes)\b/);
  if (dmin && !dur) dur = parseInt(dmin[1], 10);
  if (dur && dur >= 60 && /\bونص\b/.test(s)) { dur += 30; eat(/\bونص\b/); }

  let hour: number | null = null, minute = 0, period: 'am' | 'pm' | null = null;
  const t1 = s.match(/\b(?:الساعه|الساعة|at)\s*(\d{1,2})(?::(\d{2}))?\s*(ص|م|am|pm|الصبح|الضهر|الظهر|العصر|المغرب|بالليل|الليل)?/);
  const t2 = s.match(/\b(\d{1,2})(?::(\d{2}))?\s*(ص|م|am|pm)\b/);
  const t3 = s.match(/\b(?:الساعه|الساعة)\s*(\d{1,2})\b/);
  const tm = t1 || t2 || t3;
  if (tm) {
    hour = parseInt(tm[1], 10); minute = tm[2] ? parseInt(tm[2], 10) : 0;
    const p = (tm[3] || '').trim();
    if (/^(ص|الصبح|am)$/.test(p)) period = 'am';
    if (/^(م|الضهر|الظهر|العصر|المغرب|بالليل|الليل|pm)$/.test(p)) period = 'pm';
    if (!period) {
      if (/\b(الصبح|صباحا)\b/.test(s)) period = 'am';
      else if (/\b(العصر|الضهر|الظهر|مساء|بالليل|المغرب)\b/.test(s)) period = 'pm';
    }
    s = s.replace(tm[0], ' ');
  }
  if (hour !== null) {
    if (period === 'pm' && hour < 12) hour += 12;
    if (period === 'am' && hour === 12) hour = 0;
    if (!period && hour >= 1 && hour <= 7) hour += 12;
    start = hhmm(hour * 60 + minute);
  }
  eat(/\b(الصبح|صباحا|العصر|الضهر|الظهر|مساء|بالليل|المغرب|الليل)\b/);

  if (/\b(مهم|مهمه|عاجل|ضروري|urgent|important)\b/.test(s)) { prio = 1; eat(/\b(مهم|مهمه|عاجل|ضروري|urgent|important)\b/); }
  const areas: [string, RegExp][] = [
    ['work', /\b(شغل|اجتماع|ميتنج|كلاينت|meeting|call|مكالمه|work)\b/],
    ['health', /\b(جيم|رياضه|دكتور|دوا|صيدليه|gym|doctor)\b/],
    ['learn', /\b(كورس|مذاكره|درس|تعلم|course|study)\b/],
    ['home', /\b(بيت|فواتير|سوق|تنضيف|غسيل|home|bills)\b/],
    ['personal', /\b(شخصي|personal)\b/],
  ];
  for (const [id, re] of areas) if (re.test(s)) { area = id; eat(re); break; }

  let title = s.replace(/\s+/g, ' ').replace(/^[\s,،.:-]+|[\s,،.:-]+$/g, '').trim();
  if (!title) title = lang === 'ar' ? 'مهمة' : 'Task';
  return { title, date, start, dur, prio, area };
}
