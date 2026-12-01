import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { Store } from './store';
import { Task } from './models';
import { diffDays } from './util';

type Seg = 'today' | 'week' | 'overdue' | 'done';

@Component({
  selector: 'app-tasks', changeDetection: ChangeDetectionStrategy.OnPush, imports: [IonIcon],
  template: `
  <div class="seg">
    <button type="button" [class.on]="seg() === 'today'" (click)="seg.set('today')">{{ s.t('seg_today') }}</button>
    <button type="button" [class.on]="seg() === 'week'" (click)="seg.set('week')">{{ s.t('seg_week') }}</button>
    <button type="button" [class.on]="seg() === 'overdue'" (click)="seg.set('overdue')">{{ s.t('seg_overdue') }}@if (s.overdue().length) { <i class="badge num">{{ s.overdue().length }}</i> }</button>
    <button type="button" [class.on]="seg() === 'done'" (click)="seg.set('done')">{{ s.t('seg_done') }}</button>
  </div>

  <input class="search" type="search" [placeholder]="s.t('search')" [value]="q()" (input)="q.set($any($event.target).value)" />

  @if (!groups().length) {
    <section class="card empty">
      <ion-icon class="emoji" name="checkmark-done"></ion-icon>
      <h3>{{ q() ? s.t('no_results') : s.t('no_tasks') }}</h3>
      <p>{{ s.t('no_tasks_sub') }}</p>
    </section>
  }

  @for (g of groups(); track g.date) {
    <section class="card list-card">
      <div class="group-h">
        <h3>{{ s.dayLabel(g.date) }}</h3>
        <span class="tiny muted num ltr">{{ g.done }}/{{ g.tasks.length }}</span>
      </div>
      @for (t of g.tasks; track t.id) {
        <div class="task-row" [class.done]="t.done">
          <button type="button" class="tick" [class.on]="t.done" (click)="s.toggleTask(t.id)" [attr.aria-label]="t.done ? s.t('undone') : s.t('mark_done')">
            <ion-icon [name]="t.done ? 'checkmark' : 'ellipse-outline'"></ion-icon>
          </button>
          <button type="button" class="tr-main" (click)="s.sheet.set({kind:'task', id: t.id})">
            <b>{{ t.title }}</b>
            <small>
              <i class="pdot" [style.background]="s.prioOf(t.prio).color"></i>{{ s.prioOf(t.prio)[s.lang()] }}
              <i class="adot" [style.background]="s.areaOf(t.area).color"></i>{{ s.areaOf(t.area)[s.lang()] }}
              · {{ s.dur(t.dur) }}
              @if (t.start) { · {{ s.time(t.start) }} }
              @if ((t.moved || 0) > 0) { · {{ s.t('moved_times', {n: t.moved || 0}) }} }
            </small>
          </button>
          @if (!t.done) {
            <button type="button" class="later" (click)="s.moveTask(t.id, tom())" [attr.aria-label]="s.t('to_tomorrow')">{{ s.t('to_tomorrow') }}</button>
          }
        </div>
      }
    </section>
  }
  `,
})
export class TasksView {
  s = inject(Store);
  seg = signal<Seg>('today');
  q = signal('');
  tom = computed(() => {
    const d = new Date(); d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });

  groups = computed(() => {
    const q = this.q().trim().toLowerCase();
    const today = this.s.today();
    let list: Task[];
    switch (this.seg()) {
      case 'today': list = this.s.tasks().filter(t => t.date === today); break;
      case 'week': list = this.s.tasks().filter(t => t.date >= this.s.weekStart() && t.date <= this.s.weekEnd()); break;
      case 'overdue': list = this.s.overdue(); break;
      default: list = this.s.tasks().filter(t => t.done);
    }
    if (q) list = list.filter(t => (t.title + ' ' + (t.note || '')).toLowerCase().includes(q));
    const sorted = [...list].sort((a, b) => {
      if (this.seg() === 'done') return (b.doneAt || '').localeCompare(a.doneAt || '');
      return a.date.localeCompare(b.date) || (a.start ? 1 : 0) - (b.start ? 1 : 0) || a.prio - b.prio;
    });
    const map = new Map<string, Task[]>();
    for (const t of sorted) {
      const key = this.seg() === 'done' ? (t.doneAt || t.date).slice(0, 10) : t.date;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(t);
    }
    return [...map.entries()].map(([date, tasks]) => ({ date, tasks, done: tasks.filter(t => t.done).length }));
  });
}
