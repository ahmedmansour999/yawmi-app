import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { IonApp, IonContent, IonIcon } from '@ionic/angular';
import { Store } from './store';
import { registerIcons } from './icons';
import { TodayView } from './today';
import { TasksView } from './tasks';
import { WeekView } from './week';
import { ReportsView } from './reports';
import { SettingsView } from './settings';
import { SheetsHost } from './sheets';

type Tab = 'today' | 'tasks' | 'week' | 'reports' | 'settings';

@Component({
  selector: 'app-root', changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonApp, IonContent, IonIcon, TodayView, TasksView, WeekView, ReportsView, SettingsView, SheetsHost],
  template: `
  <ion-app>
    <header class="top">
      <div class="brand">
        <span class="logo">ي</span>
        <div><b>{{ s.t('app') }}</b><small>{{ tabTitle() }}</small></div>
      </div>
      <div class="top-a">
        <button type="button" class="icon-btn" (click)="s.setSettings({lang: s.lang() === 'ar' ? 'en' : 'ar'})" [attr.aria-label]="s.lang() === 'ar' ? 'English' : 'العربية'">
          <span class="lang-b">{{ s.lang() === 'ar' ? 'EN' : 'ع' }}</span>
        </button>
        <button type="button" class="icon-btn" [class.on]="tab() === 'settings'" (click)="tab.set('settings')" [attr.aria-label]="s.t('settings')"><ion-icon name="settings-outline"></ion-icon></button>
      </div>
    </header>

    <ion-content [fullscreen]="true">
      <main class="view">
        @switch (tab()) {
          @case ('today') { <app-today (go)="tab.set($any($event))" /> }
          @case ('tasks') { <app-tasks /> }
          @case ('week') { <app-week (go)="tab.set($any($event))" /> }
          @case ('reports') { <app-reports /> }
          @case ('settings') { <app-settings /> }
        }
      </main>
    </ion-content>

    <nav class="tabbar" aria-label="main">
      <button type="button" [class.on]="tab() === 'today'" (click)="tab.set('today')"><ion-icon name="today-outline"></ion-icon><span>{{ s.t('tab_today') }}</span></button>
      <button type="button" [class.on]="tab() === 'tasks'" (click)="tab.set('tasks')"><ion-icon name="list-outline"></ion-icon><span>{{ s.t('tab_tasks') }}</span></button>
      <button type="button" class="fab" (click)="s.sheet.set({kind:'quick'})" [attr.aria-label]="s.t('quick_add')"><ion-icon name="add-outline"></ion-icon></button>
      <button type="button" [class.on]="tab() === 'week'" (click)="tab.set('week')"><ion-icon name="calendar-outline"></ion-icon><span>{{ s.t('tab_week') }}</span></button>
      <button type="button" [class.on]="tab() === 'reports'" (click)="tab.set('reports')"><ion-icon name="bar-chart-outline"></ion-icon><span>{{ s.t('tab_reports') }}</span></button>
    </nav>

    @if (s.reminder(); as r) {
      <div class="reminder" role="status" (click)="s.reminder.set(null)">
        <ion-icon name="notifications-outline"></ion-icon>
        <div><b>{{ r.title }}</b><small>{{ r.sub }}</small></div>
      </div>
    }
    @if (s.toast(); as t) {
      <div class="toast" role="status"><span>{{ t.text }}</span>@if (t.undo) { <button type="button" (click)="undo()">{{ s.t('undo') }}</button> }</div>
    }
    <app-sheets />
  </ion-app>
  `,
})
export class App {
  s = inject(Store);
  tab = signal<Tab>('today');
  constructor() { registerIcons(); }
  tabTitle(): string {
    const m: Record<Tab, string> = { today: 'tab_today', tasks: 'tab_tasks', week: 'tab_week', reports: 'tab_reports', settings: 'settings' };
    return this.s.t(m[this.tab()]);
  }
  undo() { const t = this.s.toast(); t?.undo?.(); this.s.toast.set(null); }
}
