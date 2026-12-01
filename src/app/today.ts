import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { Store } from './store';

@Component({
  selector: 'app-today', changeDetection: ChangeDetectionStrategy.OnPush, imports: [IonIcon],
  template: `
  <section class="card hero">
    <div class="hero-head">
      <div>
        <div class="greet">{{ greet() }}</div>
        <div class="hdate">{{ longDate() }}</div>
      </div>
      @if (s.streak() > 1) { <div class="streak" [title]="s.t('streak')"><ion-icon name="flame"></ion-icon><b class="num">{{ s.streak() }}</b></div> }
    </div>

    <div class="hero-mid">
      <div class="ring-wrap">
        <svg viewBox="0 0 120 120" class="ring" aria-hidden="true">
          <circle cx="60" cy="60" r="52" class="ring-bg"/>
          <circle cx="60" cy="60" r="52" class="ring-fg" [attr.stroke-dasharray]="C" [attr.stroke-dashoffset]="C * (1 - Math.min(1, s.pctToday() / 100))" transform="rotate(-90 60 60)"/>
        </svg>
        <div class="ring-text"><b class="num">{{ Math.round(s.pctToday()) }}%</b><small>{{ s.t('done_of', {a: s.doneToday(), b: s.totalToday()}) }}</small></div>
      </div>

      <div class="hero-next">
        @if (s.nextUp(); as n) {
          <small class="lbl">{{ s.t('next_up') }}</small>
          <b class="nx-title">{{ n.title }}</b>
          <span class="nx-sub"><ion-icon [name]="n.kind === 'event' ? 'calendar-outline' : 'checkmark-circle'"></ion-icon>{{ s.time(n.start) }} · {{ inText(n.inMin) }}</span>
        } @else {
          <small class="lbl">{{ s.t('next_up') }}</small>
          <b class="nx-title">{{ s.t('none_next') }}</b>
          <span class="nx-sub"><ion-icon name="sparkles"></ion-icon>{{ s.t('planned_time') }}: {{ s.dur(s.plannedMin()) }}</span>
        }
      </div>
    </div>

    <div class="mini">
      <span><b class="num">{{ s.totalToday() }}</b> {{ s.t('tasks_today') }}</span>
      <span><b class="num">{{ s.todayEvents().length }}</b> {{ s.t('events_today') }}</span>
      <span><b class="num">{{ s.dur(s.plannedMin()) }}</b> {{ s.t('planned_time') }}</span>
    </div>
  </section>

  @if (s.clashes().length) {
    <section class="alerts">
      @for (c of s.clashes(); track c.a.id + c.b.id) {
        <div class="alert over"><ion-icon name="alert-circle"></ion-icon>
          <span>{{ s.lang() === 'ar' ? 'تعارض:' : 'Clash:' }} {{ c.a.title }} ({{ s.time(c.a.start) }}) ↔ {{ c.b.title }} ({{ s.time(c.b.start) }})</span>
        </div>
      }
    </section>
  }

  @if (s.pendingReview()) {
    <section class="card review-card">
      <div class="rc-ic"><ion-icon name="moon-outline"></ion-icon></div>
      <div class="rc-body">
        <h3>{{ s.t('review_title') }}</h3>
        <p class="muted">{{ s.t('review_sub', {n: leftToday()}) }}</p>
      </div>
      <button type="button" class="btn small" (click)="s.sheet.set({kind:'review'})">{{ s.t('review_cta') }}</button>
    </section>
  }

  @if (s.unscheduled().length) {
    <section class="card plan-card">
      <div class="pc-head">
        <div class="pc-ic"><ion-icon name="sparkles"></ion-icon></div>
        <div>
          <h3>{{ s.t('plan_day') }}</h3>
          <p class="muted">{{ s.t('plan_sub', {n: s.unscheduled().length}) }}</p>
        </div>
      </div>
      <div class="pc-slots">
        @for (t of s.unscheduled().slice(0, 4); track t.id) {
          <span class="slot"><i [style.background]="s.areaOf(t.area).color"></i>{{ t.title }}</span>
        }
      </div>
      <button type="button" class="btn block" (click)="s.applyPlan()"><ion-icon name="sparkles"></ion-icon>{{ s.t('plan_cta') }}</button>
    </section>
  }

  @if (s.totalToday() === 0 && s.todayEvents().length === 0) {
    <section class="card empty">
      <ion-icon class="emoji" name="sunny-outline"></ion-icon>
      <h3>{{ s.t('nothing_planned') }}</h3>
      <p>{{ s.t('nothing_planned_sub') }}</p>
      <div class="btn-row">
        <button type="button" class="btn grow" (click)="s.sheet.set({kind:'task'})">{{ s.t('add_task') }}</button>
        <button type="button" class="btn ghost grow" (click)="s.sheet.set({kind:'event'})">{{ s.t('add_event') }}</button>
      </div>
    </section>
  }

  @if (s.top3().length) {
    <section class="card">
      <div class="card-h"><h3>{{ s.t('top3') }}</h3><span class="tiny muted">{{ s.t('top3_sub') }}</span></div>
      @for (t of s.top3(); track t.id; let i = $index) {
        <div class="prio-row">
          <button type="button" class="tick" (click)="s.toggleTask(t.id)" [attr.aria-label]="s.t('mark_done')"><ion-icon name="ellipse-outline"></ion-icon></button>
          <button type="button" class="pr-main" (click)="s.sheet.set({kind:'task', id: t.id})">
            <b>{{ t.title }}</b>
            <small>
              <i class="pdot" [style.background]="s.prioOf(t.prio).color"></i>{{ s.prioOf(t.prio)[s.lang()] }}
              · {{ s.areaOf(t.area)[s.lang()] }}
              · {{ s.dur(t.dur) }}
              @if (t.start) { · {{ s.time(t.start) }} }
            </small>
          </button>
          <span class="rank num">{{ i + 1 }}</span>
        </div>
      }
    </section>
  }

  @if (s.timeline().length) {
    <section class="card">
      <div class="card-h"><h3>{{ s.t('timeline') }}</h3><span class="tiny muted">{{ s.dur(s.eventMin()) }} {{ s.t('meetings_time') }}</span></div>
      <div class="tl">
        @for (it of s.timeline(); track it.id) {
          @if (it.kind === 'free') {
            <button type="button" class="tl-free" (click)="addAt(it.from)">
              <span class="tl-time num">{{ s.time(hhmm(it.from)) }}</span>
              <span class="tl-free-line"><i></i>{{ s.t('free_block') }} {{ s.dur(it.to - it.from) }}</span>
            </button>
          } @else {
            <div class="tl-row" [class.now]="it.now">
              <span class="tl-time num">{{ s.time(hhmm(it.from)) }}</span>
              <span class="tl-dot" [style.background]="it.color"></span>
              <button type="button" class="tl-card" [class.done]="it.done" (click)="open(it)">
                <span class="tl-top">
                  <b>{{ it.title }}</b>
                  @if (it.important) { <ion-icon name="flag-outline" class="flag"></ion-icon> }
                </span>
                <small>
                  {{ s.time(hhmm(it.from)) }}–{{ s.time(hhmm(it.to)) }}
                  @if (it.kind === 'event') { · {{ s.t('events_today') }} }
                  @if (it.kind === 'task') { · {{ s.dur(it.to - it.from) }} }
                  @if (it.late) { · {{ s.t('overdue_by', {n: s.dur(s.nowM() - it.to)}) }} }
                  @if (it.now) { · {{ s.t('running') }} }
                </small>
              </button>
            </div>
          }
        }
      </div>
    </section>
  }
  `,
})
export class TodayView {
  s = inject(Store);
  go = output<string>();
  Math = Math;
  C = 2 * Math.PI * 52;
  hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  leftToday = computed(() => this.s.todayTasks().filter(t => !t.done).length + this.s.overdue().length);
  greet = computed(() => { const h = new Date().getHours(); return h < 12 ? this.s.t('greet_morning') : h < 17 ? this.s.t('greet_afternoon') : this.s.t('greet_evening'); });
  longDate = computed(() => {
    const d = new Date();
    return d.toLocaleDateString(this.s.lang() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  });
  inText(m: number) { return m < 60 ? this.s.t('in_min', { n: m }) : this.s.t('in_hour', { n: Math.round(m / 60) }); }
  open(it: { kind: string; id: string }) { this.s.sheet.set(it.kind === 'event' ? { kind: 'event', id: it.id } : { kind: 'task', id: it.id }); }
  addAt(from: number) { this.s.sheet.set({ kind: 'task', date: this.s.today() }); }
}
