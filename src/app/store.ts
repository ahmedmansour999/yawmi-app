import { Injectable, computed, effect, signal } from '@angular/core';
import { AppData, AREAS, Area, DEFAULT_SETTINGS, Ev, KINDS, Kind, PRIOS, Settings, Task } from './models';
import { DICT } from './i18n';
import { sampleData } from './demo';
import * as P from './plan';
import { addDays, dateLabel, diffDays, fmtDur, fmtTime, hhmm, mins, nowMins, shortDate, uid, weekDates, weekStartOf, ymd } from './util';

const KEY = 'yawmi.v1';

function defaults(): AppData {
  return { v: 1, settings: { ...DEFAULT_SETTINGS }, tasks: [], events: [], reviews: [] };
}
function demoMode(): boolean {
  try { return typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo'); } catch { return false; }
}
function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return demoMode() ? sampleData('ar', ymd(new Date())) : defaults();
    const d = JSON.parse(raw) as AppData;
    if (!d || d.v !== 1) return defaults();
    return { ...defaults(), ...d, settings: { ...DEFAULT_SETTINGS, ...d.settings }, tasks: d.tasks || [], events: d.events || [], reviews: d.reviews || [] };
  } catch { return defaults(); }
}

export interface TimelineItem {
  kind: 'event' | 'task' | 'free';
  id: string;
  title: string;
  from: number;
  to: number;
  important?: boolean;
  color?: string;
  icon?: string;
  done?: boolean;
  late?: boolean;
  now?: boolean;
  area?: string;
  prio?: number;
}
export interface Tip { icon: string; text: string; }

@Injectable({ providedIn: 'root' })
export class Store {
  private data = signal<AppData>(load());
  readonly settings = computed(() => this.data().settings);
  readonly tasks = computed(() => this.data().tasks);
  readonly events = computed(() => this.data().events);
  readonly reviews = computed(() => this.data().reviews);
  readonly lang = computed(() => this.settings().lang);
  readonly isRtl = computed(() => this.lang() === 'ar');
  readonly today = signal(ymd(new Date()));
  readonly nowM = signal(nowMins());
  readonly sheet = signal<{ kind: 'task' | 'event' | 'review' | 'quick'; id?: string; date?: string; start?: string } | null>(null);
  readonly toast = signal<{ text: string; undo?: () => void } | null>(null);
  readonly reminder = signal<{ title: string; sub: string } | null>(null);
  readonly saveError = signal('');
  private notified = new Set<string>();

  constructor() {
    effect(() => {
      const d = this.data();
      try { localStorage.setItem(KEY, JSON.stringify(d)); this.saveError.set(''); } catch { this.saveError.set('storage'); }
    });
    effect(() => {
      const s = this.settings();
      document.documentElement.lang = s.lang;
      document.documentElement.dir = s.lang === 'ar' ? 'rtl' : 'ltr';
      document.body.classList.toggle('dark', s.dark);
      document.title = s.lang === 'ar' ? 'يومي' : 'Yawmi';
      const m = document.querySelector('meta[name="theme-color"]');
      if (m) m.setAttribute('content', s.dark ? '#0a0f1a' : '#0d7a70');
    });
    const tick = () => { this.nowM.set(nowMins()); const t = ymd(new Date()); if (t !== this.today()) { this.today.set(t); this.notified.clear(); } this.checkReminders(); };
    setInterval(tick, 20000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  }

  // ---------- i18n & format
  t(key: string, params?: Record<string, string | number>): string {
    const e = DICT[key];
    let s = e ? e[this.lang()] : key;
    if (params) for (const k of Object.keys(params)) s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), String(params[k]));
    return s;
  }
  time(hhmmStr: string): string { return fmtTime(hhmmStr, this.lang()); }
  dur(m: number): string { return fmtDur(m, this.lang()); }
  dayLabel(date: string): string { return dateLabel(date, this.today(), this.lang()); }
  short(date: string): string { return shortDate(date, this.lang()); }
  wd(i: number): string { return this.t('weekday' + i); }
  areaOf(id: string | undefined): Area { return AREAS.find(a => a.id === id) || AREAS[AREAS.length - 1]; }
  kindOf(id: string | undefined): Kind { return KINDS.find(k => k.id === id) || KINDS[KINDS.length - 1]; }
  prioOf(p: number) { return PRIOS.find(x => x.id === p) || PRIOS[1]; }
  num(n: number): string { return n.toLocaleString('en-US'); }

  // ---------- raw helpers
  tasksOn(date: string): Task[] { return this.tasks().filter(t => t.date === date); }
  eventsOn(date: string): Ev[] { return this.events().filter(e => e.date === date).sort((a, b) => mins(a.start) - mins(b.start)); }
  task(id: string | undefined): Task | undefined { return this.tasks().find(t => t.id === id); }
  event(id: string | undefined): Ev | undefined { return this.events().find(e => e.id === id); }

  // ---------- today
  readonly todayEvents = computed(() => this.eventsOn(this.today()));
  readonly todayTasks = computed(() => this.tasksOn(this.today()).slice().sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const as = a.start ? mins(a.start) : 9999, bs = b.start ? mins(b.start) : 9999;
    return as - bs || a.prio - b.prio;
  }));
  readonly overdue = computed(() => this.tasks().filter(t => !t.done && diffDays(t.date, this.today()) < 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.prio - b.prio));
  readonly doneToday = computed(() => this.todayTasks().filter(t => t.done).length);
  readonly totalToday = computed(() => this.todayTasks().length);
  readonly pctToday = computed(() => { const n = this.totalToday(); return n ? this.doneToday() / n * 100 : 0; });
  readonly plannedMin = computed(() => this.todayTasks().filter(t => !t.done).reduce((a, t) => a + t.dur, 0));
  readonly eventMin = computed(() => this.todayEvents().reduce((a, e) => a + Math.max(0, mins(e.end) - mins(e.start)), 0));
  readonly clashes = computed(() => P.clashes(this.todayEvents()));
  readonly unscheduled = computed(() => this.todayTasks().filter(t => !t.done && !t.start));
  readonly top3 = computed(() => this.todayTasks().filter(t => !t.done).sort((a, b) => a.prio - b.prio || (a.start ? mins(a.start) : 9999) - (b.start ? mins(b.start) : 9999)).slice(0, 3));
  readonly streak = computed(() => {
    let n = 0; let d = this.today();
    const doneDates = new Set(this.tasks().filter(t => t.done && t.doneAt).map(t => t.doneAt!.slice(0, 10)));
    this.todayTasks().filter(t => t.done).forEach(t => doneDates.add(this.today()));
    while (doneDates.has(d)) { n++; d = addDays(d, -1); }
    return n;
  });

  readonly nextUp = computed<{ title: string; start: string; kind: 'event' | 'task'; inMin: number; id: string } | null>(() => {
    const now = this.nowM();
    const items: { title: string; start: string; kind: 'event' | 'task'; inMin: number; id: string }[] = [];
    for (const e of this.todayEvents()) items.push({ title: e.title, start: e.start, kind: 'event', inMin: mins(e.start) - now, id: e.id });
    for (const t of this.todayTasks()) if (!t.done && t.start) items.push({ title: t.title, start: t.start, kind: 'task', inMin: mins(t.start) - now, id: t.id });
    const ahead = items.filter(i => i.inMin >= 0).sort((a, b) => a.inMin - b.inMin);
    return ahead[0] || null;
  });

  readonly timeline = computed<TimelineItem[]>(() => {
    const out: TimelineItem[] = [];
    const now = this.nowM();
    for (const e of this.todayEvents()) {
      const from = mins(e.start), to = Math.max(mins(e.end), from + 15);
      out.push({ kind: 'event', id: e.id, title: e.title, from, to, important: e.important, color: this.kindOf(e.kind).color, icon: this.kindOf(e.kind).icon, now: now >= from && now < to });
    }
    for (const t of this.todayTasks()) {
      if (!t.start) continue;
      const from = mins(t.start), to = from + t.dur;
      out.push({ kind: 'task', id: t.id, title: t.title, from, to, done: t.done, area: t.area, prio: t.prio, color: this.areaOf(t.area).color, icon: this.areaOf(t.area).icon, now: !t.done && now >= from && now < to, late: !t.done && now >= to });
    }
    out.sort((a, b) => a.from - b.from || (a.kind === 'event' ? -1 : 1));
    // free blocks inside the working window
    const win = [Math.min(7 * 60, ...out.map(o => o.from), 7 * 60), Math.max(21 * 60, ...out.map(o => o.to))];
    const busy = out.filter(o => o.kind !== 'free').map(o => ({ from: o.from, to: o.to }));
    const free = P.freeSlots(Math.max(win[0], 0), Math.min(win[1], 24 * 60), busy, 45);
    for (const f of free) out.push({ kind: 'free', id: 'free' + f.from, title: '', from: f.from, to: f.to });
    return out.sort((a, b) => a.from - b.from);
  });

  readonly pendingReview = computed(() => {
    const t = this.today();
    const afterReview = this.nowM() >= mins(this.settings().review);
    const hasReview = this.reviews().some(r => r.date === t);
    const left = this.todayTasks().filter(x => !x.done).length + this.overdue().length;
    return (afterReview || this.nowM() >= 20 * 60) && !hasReview && left > 0;
  });

  // ---------- week
  readonly weekStart = computed(() => weekStartOf(this.today()));
  readonly weekDays = computed(() => weekDates(this.weekStart()));
  readonly weekEnd = computed(() => addDays(this.weekStart(), 6));

  private range(from: string, to: string) { return { from, to }; }

  weekData(from: string, to: string) {
    const tasks = this.tasks().filter(t => t.date >= from && t.date <= to);
    const events = this.events().filter(e => e.date >= from && e.date <= to);
    const done = tasks.filter(t => t.done);
    const days = weekDates(from).map(d => {
      const dt = tasks.filter(t => t.date === d);
      const de = events.filter(e => e.date === d);
      return { date: d, planned: dt.length, done: dt.filter(t => t.done).length, min: dt.reduce((a, t) => a + t.dur, 0), events: de.length, eventMin: de.reduce((a, e) => a + Math.max(0, mins(e.end) - mins(e.start)), 0) };
    });
    const byArea = AREAS.map(a => ({
      area: a,
      planned: tasks.filter(t => t.area === a.id).length,
      done: done.filter(t => t.area === a.id).length,
      min: done.filter(t => t.area === a.id).reduce((s, t) => s + t.dur, 0),
    })).filter(x => x.planned > 0);
    const hours: Record<number, number> = {};
    for (const t of done) if (t.doneAt) { const h = new Date(t.doneAt).getHours(); hours[h] = (hours[h] || 0) + 1; }
    const bestHour = Object.entries(hours).sort((a, b) => b[1] - a[1])[0];
    const bestDay = [...days].sort((a, b) => b.done - a.done)[0];
    return {
      from, to, tasks, events, done,
      planned: tasks.length, doneCount: done.length,
      pct: tasks.length ? done.length / tasks.length * 100 : 0,
      plannedMin: tasks.reduce((a, t) => a + t.dur, 0),
      doneMin: done.reduce((a, t) => a + t.dur, 0),
      eventCount: events.length,
      eventMin: events.reduce((a, e) => a + Math.max(0, mins(e.end) - mins(e.start)), 0),
      moved: tasks.reduce((a, t) => a + (t.moved || 0), 0),
      movedTasks: tasks.filter(t => (t.moved || 0) > 0).length,
      noTime: tasks.filter(t => !t.start).length,
      highLate: tasks.filter(t => t.prio === 1 && !t.done && t.date < this.today()).length,
      days, byArea, bestHour: bestHour ? Number(bestHour[0]) : null, bestDay,
    };
  }

  readonly week = computed(() => this.weekData(this.weekStart(), this.weekEnd()));
  readonly lastWeek = computed(() => this.weekData(addDays(this.weekStart(), -7), addDays(this.weekStart(), -1)));
  readonly trend = computed(() => Array.from({ length: 4 }, (_, i) => {
    const start = addDays(this.weekStart(), -7 * (3 - i));
    const w = this.weekData(start, addDays(start, 6));
    return { label: this.short(start), pct: w.pct, planned: w.planned, done: w.doneCount };
  }));

  readonly tips = computed<Tip[]>(() => {
    const w = this.week(); const out: Tip[] = [];
    const L = this.lang();
    if (w.planned < 3) { out.push({ icon: 'bulb', text: this.t('tip_empty') }); return out; }
    if (w.pct < 55) out.push({ icon: 'layers', text: this.t('tip_fewer', { p: Math.round(w.pct) }) });
    else if (w.pct > 85) out.push({ icon: 'trending-up', text: this.t('tip_more', { p: Math.round(w.pct) }) });
    if (w.movedTasks >= 2) out.push({ icon: 'repeat', text: this.t('tip_reschedule', { n: w.movedTasks }) });
    if (w.eventMin >= 15 * 60) out.push({ icon: 'people', text: this.t('tip_meetings', { n: this.dur(w.eventMin) }) });
    if (w.noTime >= 3) out.push({ icon: 'time', text: this.t('tip_no_estimate', { n: w.noTime }) });
    if (w.highLate >= 1) out.push({ icon: 'flag', text: this.t('tip_high_late') });
    if (w.bestDay && w.bestDay.done >= 3) out.push({ icon: 'star', text: this.t('tip_win', { d: this.dayLabel(w.bestDay.date), n: w.bestDay.done }) });
    const goal = this.settings().focusGoal;
    const perDay = Math.round(w.plannedMin / 7);
    if (goal > 0 && w.planned > 0) {
      const gap = goal - perDay;
      out.push({ icon: 'timer', text: this.t('tip_goal', { g: this.dur(goal), p: this.dur(perDay), s: gap > 0 ? (L === 'ar' ? `ناقص ${this.dur(gap)} تركيز في اليوم.` : `${this.dur(gap)} short per day.`) : (L === 'ar' ? 'ماشي على الهدف.' : 'On target.') }) });
    }
    return out;
  });

  // ---------- mutations
  private patch(fn: (d: AppData) => AppData) { this.data.update(fn); }
  setSettings(p: Partial<Settings>) { this.patch(d => ({ ...d, settings: { ...d.settings, ...p } })); }

  saveTask(t: Partial<Task> & { title: string }): string {
    const id = t.id || uid();
    const full: Task = {
      id, title: t.title.trim(), date: t.date || this.today(), start: t.start || undefined,
      dur: t.dur || 30, prio: (t.prio || 2) as Task['prio'], area: t.area || 'other',
      done: t.done || false, doneAt: t.doneAt, note: t.note || '', moved: t.moved || 0,
    };
    this.patch(d => ({ ...d, tasks: d.tasks.some(x => x.id === id) ? d.tasks.map(x => x.id === id ? { ...full, done: x.done, doneAt: x.doneAt } : x) : [...d.tasks, full] }));
    return id;
  }
  toggleTask(id: string) {
    const t = this.task(id); if (!t) return;
    const done = !t.done;
    this.patch(d => ({ ...d, tasks: d.tasks.map(x => x.id === id ? { ...x, done, doneAt: done ? new Date().toISOString() : undefined } : x) }));
    this.showToast(done ? this.t('done_msg') : this.t('undone_msg'), () => this.patch(d => ({ ...d, tasks: d.tasks.map(x => x.id === id ? { ...x, done: !done, doneAt: done ? undefined : new Date().toISOString() } : x) })));
  }
  deleteTask(id: string) {
    const old = this.task(id); if (!old) return;
    this.patch(d => ({ ...d, tasks: d.tasks.filter(x => x.id !== id) }));
    this.showToast(this.t('deleted'), () => this.patch(d => ({ ...d, tasks: [...d.tasks, old] })));
  }
  moveTask(id: string, date: string) {
    const t = this.task(id); if (!t) return;
    const before = { date: t.date, start: t.start, moved: t.moved || 0 };
    this.patch(d => ({ ...d, tasks: d.tasks.map(x => x.id === id ? { ...x, date, start: undefined, moved: (x.moved || 0) + 1 } : x) }));
    this.showToast(this.t('moved_msg'), () => this.patch(d => ({ ...d, tasks: d.tasks.map(x => x.id === id ? { ...x, ...before } : x) })));
  }
  applyPlan() {
    const s = P.autoPlan(this.todayTasks(), this.todayEvents(), mins(this.settings().workStart), mins(this.settings().workEnd), this.nowM());
    if (!s.length) { this.showToast(this.unscheduled().length ? this.t('plan_none') : this.t('plan_no_tasks')); return; }
    this.patch(d => ({ ...d, tasks: d.tasks.map(t => { const hit = s.find(x => x.taskId === t.id); return hit ? { ...t, start: hit.start } : t; }) }));
    this.showToast(this.t('plan_ready', { n: s.length }));
  }
  saveEvent(e: Partial<Ev> & { title: string }) {
    const id = e.id || uid();
    const full: Ev = { id, title: e.title.trim(), date: e.date || this.today(), start: e.start || '09:00', end: e.end || hhmm(mins(e.start || '09:00') + 60), place: e.place || '', important: !!e.important, kind: e.kind || 'meeting' };
    if (mins(full.end) <= mins(full.start)) full.end = hhmm(mins(full.start) + 30);
    this.patch(d => ({ ...d, events: d.events.some(x => x.id === id) ? d.events.map(x => x.id === id ? full : x) : [...d.events, full] }));
  }
  deleteEvent(id: string) {
    const old = this.event(id); if (!old) return;
    this.patch(d => ({ ...d, events: d.events.filter(x => x.id !== id) }));
    this.showToast(this.t('deleted'), () => this.patch(d => ({ ...d, events: [...d.events, old] })));
  }
  saveReview(moved: number) {
    const date = this.today();
    const done = this.todayTasks().filter(t => t.done).length;
    const planned = this.totalToday();
    this.patch(d => ({ ...d, reviews: [...d.reviews.filter(r => r.date !== date), { date, planned, done, moved, at: new Date().toISOString() }] }));
    this.showToast(this.t('review_saved'));
  }

  loadSample() { const d = sampleData(this.lang(), this.today()); this.data.set({ ...d, settings: { ...d.settings, dark: this.settings().dark, lang: this.lang() } }); }
  wipe() { const s = this.settings(); this.data.set({ ...defaults(), settings: s }); this.showToast(this.t('wiped')); }
  exportJson(): string { return JSON.stringify(this.data(), null, 2); }
  importJson(txt: string): boolean {
    try {
      const d = JSON.parse(txt) as AppData;
      if (!d || d.v !== 1 || !Array.isArray(d.tasks)) return false;
      this.data.set({ ...defaults(), ...d, settings: { ...DEFAULT_SETTINGS, ...d.settings }, events: d.events || [], reviews: d.reviews || [] });
      return true;
    } catch { return false; }
  }

  // ---------- ICS
  exportIcs(): string {
    const pad2 = (n: number) => String(n).padStart(2, '0');
    const stamp = (date: string, time: string) => `${date.replace(/-/g, '')}T${time.replace(':', '')}00`;
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yawmi//Yawmi//AR', 'CALSCALE:GREGORIAN'];
    for (const e of this.events()) {
      lines.push('BEGIN:VEVENT', `UID:${e.id}@yawmi`, `DTSTAMP:${stamp(this.today(), '00:00')}Z`,
        `DTSTART:${stamp(e.date, e.start)}`, `DTEND:${stamp(e.date, e.end)}`,
        `SUMMARY:${e.title.replace(/([,;\\])/g, '\\$1')}`);
      if (e.place) lines.push(`LOCATION:${e.place.replace(/([,;\\])/g, '\\$1')}`);
      lines.push('END:VEVENT');
    }
    for (const t of this.tasks().filter(x => x.start)) {
      lines.push('BEGIN:VEVENT', `UID:${t.id}@yawmi`, `DTSTAMP:${stamp(this.today(), '00:00')}Z`,
        `DTSTART:${stamp(t.date, t.start!)}`, `DTEND:${stamp(t.date, hhmm(mins(t.start!) + t.dur))}`,
        `SUMMARY:${t.title.replace(/([,;\\])/g, '\\$1')}`, 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }
  importIcs(text: string): number {
    const raw = text.replace(/\r\n/g, '\n').split('\n');
    const lines: string[] = [];
    for (const l of raw) { if (/^[ \t]/.test(l) && lines.length) lines[lines.length - 1] += l.slice(1); else lines.push(l); }
    const found: Ev[] = [];
    let cur: Record<string, string> | null = null;
    for (const l of lines) {
      if (l === 'BEGIN:VEVENT') { cur = {}; continue; }
      if (l === 'END:VEVENT') {
        if (cur && cur['DTSTART'] && cur['SUMMARY']) {
          const dt = cur['DTSTART'];
          const dateOnly = /^\d{8}$/.test(dt);
          const date = `${dt.slice(0, 4)}-${dt.slice(4, 6)}-${dt.slice(6, 8)}`;
          const start = dateOnly ? '00:00' : `${dt.slice(9, 11)}:${dt.slice(11, 13)}`;
          const de = cur['DTEND'] || '';
          const end = dateOnly ? '00:15' : (de.length >= 13 ? `${de.slice(9, 11)}:${de.slice(11, 13)}` : hhmm(mins(start) + 60));
          const title = (dateOnly ? '📌 ' : '') + cur['SUMMARY'].replace(/\\([,;\\])/g, '$1');
          found.push({ id: uid() + found.length, title, date, start, end: mins(end) <= mins(start) ? hhmm(mins(start) + 30) : end, place: cur['LOCATION'] || '', important: false, kind: dateOnly ? 'other' : 'meeting' });
        }
        cur = null; continue;
      }
      if (cur) { const i = l.indexOf(':'); if (i > 0) { const k = l.slice(0, i).split(';')[0].toUpperCase(); if (!(k in cur)) cur[k] = l.slice(i + 1).trim(); } }
    }
    const existing = new Set(this.events().map(e => `${e.date}|${e.start}|${e.title}`));
    const fresh = found.filter(e => !existing.has(`${e.date}|${e.start}|${e.title}`));
    if (fresh.length) this.patch(d => ({ ...d, events: [...d.events, ...fresh] }));
    return fresh.length;
  }

  // ---------- reminders
  private checkReminders() {
    if (!this.settings().notif) return;
    const lead = this.settings().lead;
    const now = this.nowM();
    const items: { key: string; title: string; start: string }[] = [
      ...this.todayEvents().map(e => ({ key: 'e' + e.id, title: e.title, start: e.start })),
      ...this.todayTasks().filter(t => !t.done && t.start).map(t => ({ key: 't' + t.id, title: t.title, start: t.start! })),
    ];
    for (const it of items) {
      const d = mins(it.start) - now;
      if (d <= lead && d >= 0 && !this.notified.has(it.key)) {
        this.notified.add(it.key);
        const sub = `${this.time(it.start)} · ${this.t('in_min', { n: Math.max(1, d) })}`;
        this.reminder.set({ title: it.title, sub });
        setTimeout(() => { if (this.reminder()?.title === it.title) this.reminder.set(null); }, 60000);
        try {
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(it.title, { body: sub, tag: it.key });
        } catch { /* ignore */ }
      }
    }
  }
  async enableNotifications(): Promise<boolean> {
    try {
      if (typeof Notification === 'undefined') return false;
      const p = await Notification.requestPermission();
      const ok = p === 'granted';
      this.setSettings({ notif: ok });
      this.showToast(ok ? this.t('notif_granted') : this.t('notif_denied'));
      return ok;
    } catch { return false; }
  }

  showToast(text: string, undo?: () => void) {
    this.toast.set({ text, undo });
    setTimeout(() => { if (this.toast()?.text === text) this.toast.set(null); }, undo ? 5000 : 2600);
  }
}
