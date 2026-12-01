import { Ev, Task } from './models';
import { mins } from './util';

export interface Slot { from: number; to: number; }
export interface Suggestion { taskId: string; start: string; }

export function busyBlocks(events: Ev[], excludeId?: string): Slot[] {
  return events.filter(e => e.id !== excludeId).map(e => ({ from: mins(e.start), to: Math.max(mins(e.end), mins(e.start) + 15) }))
    .sort((a, b) => a.from - b.from);
}

export function freeSlots(dayFrom: number, dayTo: number, busy: Slot[], minLen = 15): Slot[] {
  const out: Slot[] = [];
  let cursor = dayFrom;
  for (const b of [...busy].sort((x, y) => x.from - y.from)) {
    if (b.to <= cursor) continue;
    if (b.from > cursor) {
      const end = Math.min(b.from, dayTo);
      if (end - cursor >= minLen) out.push({ from: cursor, to: end });
    }
    cursor = Math.max(cursor, b.to);
    if (cursor >= dayTo) break;
  }
  if (dayTo - cursor >= minLen) out.push({ from: cursor, to: dayTo });
  return out;
}

/** Priority-first packing of the day's unscheduled tasks into free slots. */
export function autoPlan(tasks: Task[], events: Ev[], from: number, to: number, nowMin: number): Suggestion[] {
  const start = Math.max(from, nowMin);
  if (to - start < 15) return [];
  const slots = freeSlots(start, to, busyBlocks(events));
  const queue = tasks.filter(t => !t.done && !t.start)
    .sort((a, b) => a.prio - b.prio || a.dur - b.dur);
  const out: Suggestion[] = [];
  let si = 0;
  let cursor = slots[0]?.from ?? start;
  for (const t of queue) {
    let placed = false;
    while (si < slots.length) {
      const s = slots[si];
      const at = Math.max(cursor, s.from);
      if (at + t.dur <= s.to) {
        out.push({ taskId: t.id, start: `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}` });
        cursor = at + t.dur + 5;
        placed = true;
        break;
      }
      si++; cursor = slots[si]?.from ?? cursor;
    }
    if (!placed) continue;
  }
  return out;
}

export interface Clash { a: Ev; b: Ev; }
export function clashes(events: Ev[]): Clash[] {
  const out: Clash[] = [];
  const s = [...events].sort((x, y) => mins(x.start) - mins(y.start));
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
    if (mins(s[j].start) < mins(s[i].end) && mins(s[i].start) < mins(s[j].end)) out.push({ a: s[i], b: s[j] });
  }
  return out;
}

export function dayLoad(tasks: Task[], events: Ev[]): { taskMin: number; eventMin: number } {
  return {
    taskMin: tasks.filter(t => !t.done).reduce((a, t) => a + t.dur, 0),
    eventMin: events.reduce((a, e) => a + Math.max(0, mins(e.end) - mins(e.start)), 0),
  };
}

/** how much of [from,to] is already booked by events */
export function bookedMinutes(events: Ev[], from: number, to: number): number {
  let total = 0;
  for (const b of busyBlocks(events)) total += Math.max(0, Math.min(b.to, to) - Math.max(b.from, from));
  return total;
}
