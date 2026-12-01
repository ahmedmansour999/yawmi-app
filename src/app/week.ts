import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { Store } from './store';
import { addDays, mins, shortDate, weekDates, weekStartOf, parseYmd } from './util';

@Component({
  selector: 'app-week', changeDetection: ChangeDetectionStrategy.OnPush, imports: [IonIcon],
  template: `
  <div class="weeknav">
    <button type="button" class="icon-btn" (click)="off.set(off() - 1)" aria-label="previous"><ion-icon name="chevron-back"></ion-icon></button>
    <div class="wn-mid">
      <b>{{ label() }}</b>
      <button type="button" class="link" (click)="off.set(0)" [disabled]="off() === 0">{{ s.t('go_today') }}</button>
    </div>
    <button type="button" class="icon-btn" (click)="off.set(off() + 1)" aria-label="next"><ion-icon name="chevron-forward"></ion-icon></button>
  </div>

  <section class="stats three">
    <div class="stat"><small>{{ s.t('planned') }}</small><b class="num">{{ w().planned }}</b></div>
    <div class="stat accent"><small>{{ s.t('completed') }}</small><b class="num">{{ w().doneCount }}</b></div>
    <div class="stat"><small>{{ s.t('meetings_time') }}</small><b class="num">{{ s.dur(w().eventMin) }}</b></div>
  </section>

  @for (d of days(); track d.date) {
    <section class="card day-card" [class.is-today]="d.date === s.today()">
      <div class="dc-head">
        <div class="dc-date">
          <b>{{ wdName(d.date) }}</b>
          <small class="num">{{ short(d.date) }}</small>
        </div>
        <div class="dc-prog">
          @if (d.planned) {
            <span class="tiny muted num ltr">{{ d.done }}/{{ d.planned }}</span>
            <span class="mini-meter"><i [style.width.%]="d.planned ? d.done / d.planned * 100 : 0"></i></span>
          }
        </div>
        <button type="button" class="icon-btn mini" (click)="s.sheet.set({kind:'task', date: d.date})" [attr.aria-label]="s.t('add_to_day')"><ion-icon name="add-outline"></ion-icon></button>
      </div>

      @for (e of eventsOf(d.date); track e.id) {
        <button type="button" class="ev-row" (click)="s.sheet.set({kind:'event', id: e.id})">
          <span class="ev-time num">{{ s.time(e.start) }}</span>
          <i class="ev-bar" [style.background]="s.kindOf(e.kind).color"></i>
          <span class="ev-main"><b>{{ e.title }}</b><small>{{ s.kindOf(e.kind)[s.lang()] }}@if (e.place) { · {{ e.place }} }</small></span>
          @if (e.important) { <ion-icon name="flag-outline" class="flag"></ion-icon> }
        </button>
      }

      @for (t of tasksOf(d.date); track t.id) {
        <div class="ev-row task" [class.done]="t.done">
          <button type="button" class="tick sm" [class.on]="t.done" (click)="s.toggleTask(t.id)"><ion-icon [name]="t.done ? 'checkmark' : 'ellipse-outline'"></ion-icon></button>
          <span class="ev-main" (click)="s.sheet.set({kind:'task', id: t.id})">
            <b>{{ t.title }}</b>
            <small><i class="pdot" [style.background]="s.prioOf(t.prio).color"></i>{{ s.dur(t.dur) }}@if (t.start) { · {{ s.time(t.start) }} } · {{ s.areaOf(t.area)[s.lang()] }}</small>
          </span>
        </div>
      }

      @if (!eventsOf(d.date).length && !tasksOf(d.date).length) {
        <p class="muted tiny dc-empty">{{ s.t('day_off') }}</p>
      }
    </section>
  }
  `,
})
export class WeekView {
  s = inject(Store);
  go = output<string>();
  off = signal(0);
  start = computed(() => addDays(weekStartOf(this.s.today()), this.off() * 7));
  days = computed(() => weekDates(this.start()).map(date => {
    const tasks = this.s.tasks().filter(t => t.date === date);
    return { date, planned: tasks.length, done: tasks.filter(t => t.done).length, events: this.s.events().filter(e => e.date === date).length };
  }));
  w = computed(() => this.s.weekData(this.start(), addDays(this.start(), 6)));
  label = computed(() => {
    const a = this.start(), b = addDays(a, 6);
    const l = this.s.lang();
    return `${shortDate(a, l)} – ${shortDate(b, l)}`;
  });
  wdName(date: string) { return this.s.wd(parseYmd(date).getDay()); }
  short(date: string) { return shortDate(date, this.s.lang()); }
  eventsOf(date: string) { return this.s.events().filter(e => e.date === date).sort((a, b) => mins(a.start) - mins(b.start)); }
  tasksOf(date: string) { return this.s.tasks().filter(t => t.date === date).sort((a, b) => Number(a.done) - Number(b.done) || a.prio - b.prio); }
}
