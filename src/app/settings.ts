import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { Store } from './store';
import { DUR_CHOICES } from './models';

@Component({
  selector: 'app-settings', changeDetection: ChangeDetectionStrategy.OnPush, imports: [IonIcon],
  template: `
  <section class="card">
    <div class="card-h"><h3>{{ s.t('lang') }}</h3></div>
    <div class="seg">
      <button type="button" [class.on]="s.lang() === 'ar'" (click)="s.setSettings({lang:'ar'})">العربية</button>
      <button type="button" [class.on]="s.lang() === 'en'" (click)="s.setSettings({lang:'en'})">English</button>
    </div>
    <div class="field inline" style="margin-top:18px">
      <label>{{ s.t('dark_mode') }}</label>
      <button type="button" class="switch" [class.on]="s.settings().dark" (click)="s.setSettings({dark: !s.settings().dark})" [attr.aria-label]="s.t('dark_mode')"><i></i></button>
    </div>
  </section>

  <section class="card">
    <div class="card-h"><h3>{{ s.t('work_hours') }}</h3></div>
    <p class="muted tiny" style="margin:-8px 0 16px">{{ s.t('work_hours_sub') }}</p>
    <div class="two-col">
      <div class="field"><label>{{ s.t('start_time') }}</label><input type="time" [value]="s.settings().workStart" (change)="s.setSettings({workStart: $any($event.target).value})" /></div>
      <div class="field"><label>{{ s.t('end_time') }}</label><input type="time" [value]="s.settings().workEnd" (change)="s.setSettings({workEnd: $any($event.target).value})" /></div>
    </div>
    <div class="two-col">
      <div class="field"><label>{{ s.t('morning_plan_time') }}</label><input type="time" [value]="s.settings().morning" (change)="s.setSettings({morning: $any($event.target).value})" /></div>
      <div class="field"><label>{{ s.t('review_time') }}</label><input type="time" [value]="s.settings().review" (change)="s.setSettings({review: $any($event.target).value})" /></div>
    </div>
    <div class="field">
      <label>{{ s.t('focus_goal') }} — {{ s.dur(s.settings().focusGoal) }}</label>
      <div class="chips wrap">
        @for (m of goals; track m) {
          <button type="button" class="chip" [class.on]="s.settings().focusGoal === m" (click)="s.setSettings({focusGoal: m})">{{ s.dur(m) }}</button>
        }
      </div>
    </div>
  </section>

  <section class="card">
    <div class="card-h"><h3>{{ s.t('notif') }}</h3></div>
    <div class="field inline">
      <label>{{ s.t('notif') }}<br><span class="tiny muted">{{ s.t('notif_sub') }}</span></label>
      <button type="button" class="switch" [class.on]="s.settings().notif" (click)="toggleNotif()" [attr.aria-label]="s.t('notif')"><i></i></button>
    </div>
    <div class="field">
      <label>{{ s.t('reminder_lead') }}</label>
      <div class="chips wrap">
        @for (m of leads; track m) {
          <button type="button" class="chip" [class.on]="s.settings().lead === m" (click)="s.setSettings({lead: m})">{{ leadLabel(m) }}</button>
        }
      </div>
    </div>
  </section>

  <section class="card">
    <div class="card-h"><h3>{{ s.t('data') }}</h3></div>
    <p class="muted tiny" style="margin:-8px 0 16px">{{ s.t('data_sub') }}</p>
    <div class="btn-col">
      <button type="button" class="btn ghost" (click)="exportJson()"><ion-icon name="download-outline"></ion-icon>{{ s.t('export_json') }}</button>
      <label class="btn ghost file"><ion-icon name="cloud-upload-outline"></ion-icon>{{ s.t('import_json') }}
        <input type="file" accept="application/json,.json" hidden (change)="importJson($event)" />
      </label>
      <button type="button" class="btn ghost" (click)="exportIcs()"><ion-icon name="calendar-outline"></ion-icon>{{ s.t('export_ics') }}</button>
      <label class="btn ghost file"><ion-icon name="calendar-outline"></ion-icon>{{ s.t('import_ics') }}
        <input type="file" accept="text/calendar,.ics" hidden (change)="importIcs($event)" />
      </label>
      <p class="muted tiny" style="margin:0">{{ s.t('import_ics_sub') }}</p>
      <button type="button" class="btn ghost" (click)="s.loadSample()">{{ s.t('sample') }}</button>
      <p class="muted tiny" style="margin:0">{{ s.t('sample_sub') }}</p>
      <button type="button" class="btn bad" (click)="wipe()">{{ s.t('wipe') }}</button>
    </div>
  </section>

  <section class="card about">
    <div class="card-h"><h3>{{ s.t('about') }}</h3></div>
    <p class="muted">{{ s.t('about_text') }}</p>
    <p class="tiny muted">v1.0 · 2026</p>
  </section>
  `,
})
export class SettingsView {
  s = inject(Store);
  goals = [120, 180, 240, 300, 360];
  leads = [5, 10, 15, 30, 60];
  leadLabel(m: number) { return m === 60 ? this.s.t('lead_60') : this.s.t('lead_' + m); }

  async toggleNotif() {
    if (this.s.settings().notif) { this.s.setSettings({ notif: false }); return; }
    await this.s.enableNotifications();
  }
  private download(name: string, text: string, type: string) {
    const blob = new Blob([text], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    this.s.showToast(this.s.t('exported'));
  }
  exportJson() { this.download(`yawmi-${this.s.today()}.json`, this.s.exportJson(), 'application/json'); }
  exportIcs() { this.download(`yawmi-${this.s.today()}.ics`, this.s.exportIcs(), 'text/calendar'); }
  importJson(ev: Event) {
    const f = (ev.target as HTMLInputElement).files?.[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { const ok = this.s.importJson(String(r.result || '')); this.s.showToast(ok ? this.s.t('saved') : this.s.t('import_fail')); };
    r.readAsText(f);
  }
  importIcs(ev: Event) {
    const f = (ev.target as HTMLInputElement).files?.[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => { const n = this.s.importIcs(String(r.result || '')); this.s.showToast(this.s.t('imported', { n })); };
    r.readAsText(f);
    (ev.target as HTMLInputElement).value = '';
  }
  wipe() { if (confirm(this.s.t('wipe_confirm'))) this.s.wipe(); }
}
