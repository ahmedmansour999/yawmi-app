import { AppData, DEFAULT_SETTINGS, Ev, Lang, Task } from './models';
import { addDays, weekStartOf } from './util';

const iso = (date: string, time: string) => `${date}T${time}:00`;

export function sampleData(lang: Lang, today: string): AppData {
  const ws = weekStartOf(today);
  const d = (n: number) => addDays(ws, n);
  const ar = lang === 'ar';
  const T = (t: Partial<Task> & { title: string; date: string }): Task => ({
    id: Math.random().toString(36).slice(2, 9), title: t.title, date: t.date, start: t.start, dur: t.dur ?? 30,
    prio: t.prio ?? 2, area: t.area ?? 'work', done: t.done ?? false, doneAt: t.doneAt, note: t.note, moved: t.moved ?? 0,
  });
  const E = (e: Partial<Ev> & { title: string; date: string; start: string; end: string }): Ev => ({
    id: Math.random().toString(36).slice(2, 9), title: e.title, date: e.date, start: e.start, end: e.end,
    place: e.place, important: e.important ?? false, kind: e.kind ?? 'meeting',
  });

  const events: Ev[] = [
    E({ title: ar ? 'ستاند أب الفريق' : 'Team standup', date: today, start: '10:00', end: '10:20', place: ar ? 'زووم' : 'Zoom' }),
    E({ title: ar ? 'مراجعة كود مع سارة' : 'Code review with Sara', date: today, start: '12:30', end: '13:15' }),
    E({ title: ar ? 'مكالمة كلاينت سعودي' : 'Saudi client call', date: today, start: '15:00', end: '16:00', kind: 'call', important: true }),
    E({ title: ar ? 'جيم' : 'Gym', date: today, start: '19:30', end: '20:30', kind: 'personal' }),
    E({ title: ar ? 'اجتماع تخطيط سبرنت' : 'Sprint planning', date: addDays(today, 1), start: '11:00', end: '12:30', important: true }),
    E({ title: ar ? 'دكتور أسنان' : 'Dentist', date: addDays(today, 2), start: '17:00', end: '17:45', kind: 'appointment', place: ar ? 'الفيوم' : 'Fayoum' }),
    E({ title: ar ? 'عزومة عند أهلي' : 'Family dinner', date: d(5), start: '20:00', end: '22:00', kind: 'personal' }),
  ];

  const tasks: Task[] = [
    T({ title: ar ? 'خلص شاشة التقارير' : 'Finish the reports screen', date: today, start: '09:00', dur: 90, prio: 1, area: 'work', done: true, doneAt: iso(today, '10:35') }),
    T({ title: ar ? 'رد على إيميلات الكلاينت' : 'Reply to client emails', date: today, start: '10:30', dur: 30, prio: 2, area: 'work', done: true, doneAt: iso(today, '11:02') }),
    T({ title: ar ? 'ظبط الـ API بتاع المصاريف' : 'Wire up the expenses API', date: today, dur: 90, prio: 1, area: 'work' }),
    T({ title: ar ? 'مراجعة الـ pull requests' : 'Review open pull requests', date: today, dur: 45, prio: 2, area: 'work' }),
    T({ title: ar ? '١٥ دقيقة قراءة' : '15 minutes reading', date: today, dur: 15, prio: 3, area: 'learn' }),
    T({ title: ar ? 'اتصل بالبنك' : 'Call the bank', date: today, dur: 20, prio: 2, area: 'personal' }),
    T({ title: ar ? 'تقرير المشروع الأسبوعي' : 'Weekly project report', date: addDays(today, -1), dur: 60, prio: 1, area: 'work', moved: 2 }),
    T({ title: ar ? 'قسط النت' : 'Pay internet bill', date: addDays(today, -1), dur: 15, prio: 2, area: 'home' }),
    T({ title: ar ? 'درس Angular signals' : 'Angular signals lesson', date: addDays(today, 1), start: '09:30', dur: 60, prio: 2, area: 'learn' }),
    T({ title: ar ? 'تحضير عرض السبرنت' : 'Prep sprint demo', date: addDays(today, 1), dur: 45, prio: 1, area: 'work' }),
    T({ title: ar ? 'مشي نص ساعة' : '30 minute walk', date: addDays(today, 1), dur: 30, prio: 3, area: 'health' }),
    T({ title: ar ? 'تحديث الـ portfolio' : 'Update portfolio', date: addDays(today, 2), dur: 90, prio: 3, area: 'personal' }),
    T({ title: ar ? 'مراجعة الميزانية الشهرية' : 'Monthly budget review', date: addDays(today, 3), dur: 30, prio: 2, area: 'home' }),
    T({ title: ar ? 'كورس TypeScript' : 'TypeScript course', date: d(0), start: '08:00', dur: 45, prio: 2, area: 'learn', done: true, doneAt: iso(d(0), '08:50') }),
    T({ title: ar ? 'بلوك شغل عميق' : 'Deep work block', date: d(1), start: '09:00', dur: 120, prio: 1, area: 'work', done: true, doneAt: iso(d(1), '11:10') }),
    T({ title: ar ? 'مراجعة أسبوعية' : 'Weekly review', date: d(1), dur: 30, prio: 2, area: 'work', done: true, doneAt: iso(d(1), '18:00') }),
    T({ title: ar ? 'متابعة عرض السعر' : 'Follow up on the quote', date: d(2), dur: 20, prio: 1, area: 'work', done: true, doneAt: iso(d(2), '12:15') }),
    T({ title: ar ? 'قراءة ٢٠ صفحة' : 'Read 20 pages', date: d(2), dur: 30, prio: 3, area: 'learn' }),
    T({ title: ar ? 'تجهيز ملفات الفيزا' : 'Prepare visa documents', date: d(3), dur: 60, prio: 2, area: 'personal', done: true, doneAt: iso(d(3), '16:40') }),
    T({ title: ar ? 'إصلاح باج في الفورم' : 'Fix form validation bug', date: d(3), dur: 45, prio: 1, area: 'work', done: true, doneAt: iso(d(3), '14:05') }),
  ];

  return { v: 1, settings: { ...DEFAULT_SETTINGS, lang, focusGoal: 240 }, tasks, events, reviews: [] };
}
