import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { Store } from './store';

@Component({
  selector: 'app-reports', changeDetection: ChangeDetectionStrategy.OnPush, imports: [IonIcon],
  template: `
  <section class="card hero report-hero">
    <div class="hero-head">
      <div>
        <div class="greet">{{ s.t('week_report') }}</div>
        <div class="hdate">{{ weekLabel() }}</div>
      </div>
      @if (diff() !== 0) {
        <span class="delta" [class.up]="diff() > 0" [class.down]="diff() < 0">{{ diff() > 0 ? '+' : '' }}{{ diff() }}%</span>
      }
    </div>
    <div class="hero-mid">
      <div class="ring-wrap">
        <svg viewBox="0 0 120 120" class="ring" aria-hidden="true">
          <circle cx="60" cy="60" r="52" class="ring-bg"/>
          <circle cx="60" cy="60" r="52" class="ring-fg" [attr.stroke-dasharray]="C" [attr.stroke-dashoffset]="C * (1 - Math.min(1, w().pct / 100))" transform="rotate(-90 60 60)"/>
        </svg>
        <div class="ring-text"><b class="num">{{ Math.round(w().pct) }}%</b><small>{{ s.t('completion') }}</small></div>
      </div>
      <div class="hero-next">
        <small class="lbl">{{ s.t('completed') }}</small>
        <b class="nx-title num ltr">{{ w().doneCount }} / {{ w().planned }}</b>
        <span class="nx-sub"><ion-icon name="time-outline"></ion-icon>{{ s.t('focus_time') }}: {{ s.dur(w().doneMin) }}</span>
      </div>
    </div>
    <div class="mini">
      <span><b class="num">{{ s.dur(w().eventMin) }}</b> {{ s.t('meetings_time') }}</span>
      <span><b class="num">{{ w().movedTasks }}</b> {{ s.t('reschedules') }}</span>
      <span><b class="num">{{ s.streak() }}</b> {{ s.t('streak') }}</span>
    </div>
  </section>

  @if (w().planned === 0) {
    <section class="card empty">
      <ion-icon class="emoji" name="bar-chart-outline"></ion-icon>
      <h3>{{ s.t('no_data') }}</h3>
      <p>{{ s.t('no_data_sub') }}</p>
    </section>
  } @else {
    <section class="card">
      <div class="card-h"><h3>{{ s.t('daily_done') }}</h3><span class="tiny muted">{{ s.t('last_week') }} · <b class="num ltr">{{ Math.round(last().pct) }}%</b></span></div>
      <div class="chart">
        @for (d of w().days; track d.date) {
          <div class="ch-col">
            <span class="ch-v num ltr">{{ d.planned ? d.done + '/' + d.planned : '' }}</span>
            <div class="ch-track"><i [style.height.%]="barH(d.done, d.planned)" [class.zero]="!d.planned" [class.full]="d.planned > 0 && d.done === d.planned"></i></div>
            <small>{{ wdShort(d.date) }}</small>
          </div>
        }
      </div>
    </section>

    <section class="card">
      <div class="card-h"><h3>{{ s.t('by_area') }}</h3></div>
      @for (a of w().byArea; track a.area.id) {
        <div class="area-row">
          <span class="cat-name"><i class="cat-ic" [style.background]="a.area.color + '22'" [style.color]="a.area.color"><ion-icon [name]="a.area.icon"></ion-icon></i>{{ a.area[s.lang()] }}</span>
          <div class="meter"><i [style.width.%]="a.planned ? a.done / a.planned * 100 : 0" [style.background]="a.area.color"></i></div>
          <span class="num tiny muted ltr">{{ a.done }}/{{ a.planned }}</span>
        </div>
      }
    </section>

    <section class="card">
      <div class="card-h"><h3>{{ s.t('tips') }}</h3></div>
      @for (t of s.tips(); track t.text) {
        <div class="sug"><i><ion-icon [name]="t.icon"></ion-icon></i><p>{{ t.text }}</p></div>
      }
    </section>

    <section class="card">
      <div class="card-h"><h3>{{ s.t('weekly_trend') }}</h3></div>
      <div class="trend">
        @for (b of s.trend(); track b.label) {
          <div class="tr-col">
            <span class="num tiny">{{ Math.round(b.pct) }}%</span>
            <div class="tr-track"><i [style.height.%]="b.pct"></i></div>
            <small>{{ b.label }}</small>
          </div>
        }
      </div>
    </section>
  }
  `,
})
export class ReportsView {
  s = inject(Store);
  Math = Math;
  C = 2 * Math.PI * 52;
  w = computed(() => this.s.week());
  last = computed(() => this.s.lastWeek());
  diff = computed(() => this.last().planned ? Math.round(this.w().pct - this.last().pct) : 0);
  weekLabel = computed(() => `${this.s.short(this.w().from)} – ${this.s.short(this.w().to)}`);
  barH(done: number, planned: number) { return planned ? Math.max(6, done / planned * 100) : 4; }
  wdShort(date: string) { const d = new Date(date + 'T00:00:00'); return d.toLocaleDateString(this.s.lang() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'short' }); }
}
