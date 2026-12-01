import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { IonIcon, IonModal } from '@ionic/angular';
import { Store } from './store';
import { AREAS, DUR_CHOICES, Ev, KINDS, PRIOS, Prio, Task } from './models';
import { addDays, diffDays, hhmm, mins } from './util';
import { parseQuick } from './voice-parse';

interface TaskForm { title: string; date: string; start: string; dur: number; prio: Prio; area: string; note: string; }
interface EvForm { title: string; date: string; start: string; end: string; kind: string; place: string; important: boolean; }

@Component({
  selector: 'app-sheets', changeDetection: ChangeDetectionStrategy.OnPush, imports: [IonModal, IonIcon],
  template: `
  <ion-modal class="sheet-modal" [isOpen]="!!s.sheet()" (didDismiss)="close()">
    <ng-template>
      <div class="sheet">
        @switch (kind()) {
          @case ('quick') {
            <div class="sheet-h">
              <h3>{{ s.t('quick_add') }}</h3>
              <button type="button" class="icon-btn" (click)="close()" [attr.aria-label]="s.t('close')"><ion-icon name="close"></ion-icon></button>
            </div>
            <div class="voice">
              <label>{{ s.t('voice_hint') }}</label>
              <div class="voice-row">
                <input [value]="qText()" (input)="qText.set($any($event.target).value)" (keyup.enter)="quickSave()" [placeholder]="s.t('title')" />
                <button type="button" class="mic" [class.on]="listening()" (click)="toggleVoice()" [attr.aria-label]="s.t('voice_listen')">
                  <ion-icon [name]="listening() ? 'mic-off' : 'mic'"></ion-icon>
                </button>
              </div>
              @if (qPreview(); as p) {
                <div class="q-prev">
                  <span class="qchip"><ion-icon name="calendar-outline"></ion-icon>{{ s.dayLabel(p.date) }}</span>
                  @if (p.start) { <span class="qchip"><ion-icon name="time-outline"></ion-icon>{{ s.time(p.start) }}</span> }
                  @if (p.dur) { <span class="qchip"><ion-icon name="timer"></ion-icon>{{ s.dur(p.dur) }}</span> }
                  <span class="qchip"><ion-icon name="flag-outline"></ion-icon>{{ s.prioOf(p.prio || 2)[s.lang()] }}</span>
                </div>
              }
              @if (voiceMsg()) { <p class="voice-msg" [class.err]="voiceErr()">{{ voiceMsg() }}</p> }
            </div>
            <div class="btn-row">
              <button type="button" class="btn grow" (click)="quickSave()">{{ s.t('save') }}</button>
              <button type="button" class="btn ghost grow" (click)="toFull()">{{ s.t('edit') }}</button>
            </div>
            <div class="btn-row">
              <button type="button" class="btn ghost grow" (click)="newEvent()"><ion-icon name="calendar-outline"></ion-icon>{{ s.t('add_event') }}</button>
            </div>
          }

          @case ('task') {
            <div class="sheet-h">
              <h3>{{ taskId() ? s.t('edit') : s.t('add_task') }}</h3>
              <button type="button" class="icon-btn" (click)="close()" [attr.aria-label]="s.t('close')"><ion-icon name="close"></ion-icon></button>
            </div>
            <div class="field">
              <label>{{ s.t('title') }}</label>
              <input [value]="tf().title" (input)="setT('title', $any($event.target).value)" [placeholder]="s.t('title')" />
            </div>
            <div class="two-col">
              <div class="field"><label>{{ s.t('date') }}</label><input type="date" [value]="tf().date" (change)="setT('date', $any($event.target).value)" /></div>
              <div class="field"><label>{{ s.t('start_time') }} <span class="tiny muted">({{ s.t('optional') }})</span></label><input type="time" [value]="tf().start" (change)="setT('start', $any($event.target).value)" /></div>
            </div>
            <div class="field">
              <label>{{ s.t('duration') }}</label>
              <div class="chips wrap">
                @for (d of durs; track d) {
                  <button type="button" class="chip" [class.on]="tf().dur === d" (click)="setT('dur', d)">{{ s.dur(d) }}</button>
                }
              </div>
            </div>
            <div class="field">
              <label>{{ s.t('prio') }}</label>
              <div class="seg small">
                @for (p of prios; track p.id) {
                  <button type="button" [class.on]="tf().prio === p.id" (click)="setT('prio', p.id)">
                    <i class="pdot" [style.background]="p.color"></i>{{ p[s.lang()] }}
                  </button>
                }
              </div>
            </div>
            <div class="field">
              <label>{{ s.t('area') }}</label>
              <div class="chips wrap">
                @for (a of areas; track a.id) {
                  <button type="button" class="chip" [class.on]="tf().area === a.id" (click)="setT('area', a.id)">
                    <ion-icon [name]="a.icon" [style.color]="tf().area === a.id ? '' : a.color"></ion-icon>{{ a[s.lang()] }}
                  </button>
                }
              </div>
            </div>
            <div class="field">
              <label>{{ s.t('notes') }} <span class="tiny muted">({{ s.t('optional') }})</span></label>
              <input [value]="tf().note" (input)="setT('note', $any($event.target).value)" />
            </div>
            <button type="button" class="btn block" (click)="saveTask()">{{ s.t('save') }}</button>
            @if (taskId()) {
              <div class="btn-row">
                <button type="button" class="btn ghost grow" (click)="moveTomorrow()">{{ s.t('to_tomorrow') }}</button>
                <button type="button" class="btn bad grow" (click)="removeTask()">{{ s.t('delete') }}</button>
              </div>
            }
          }

          @case ('event') {
            <div class="sheet-h">
              <h3>{{ evId() ? s.t('edit') : s.t('add_event') }}</h3>
              <button type="button" class="icon-btn" (click)="close()" [attr.aria-label]="s.t('close')"><ion-icon name="close"></ion-icon></button>
            </div>
            <div class="field">
              <label>{{ s.t('title') }}</label>
              <input [value]="ef().title" (input)="setE('title', $any($event.target).value)" [placeholder]="s.t('title')" />
            </div>
            <div class="field"><label>{{ s.t('date') }}</label><input type="date" [value]="ef().date" (change)="setE('date', $any($event.target).value)" /></div>
            <div class="two-col">
              <div class="field"><label>{{ s.t('start_time') }}</label><input type="time" [value]="ef().start" (change)="setE('start', $any($event.target).value)" /></div>
              <div class="field"><label>{{ s.t('end_time') }}</label><input type="time" [value]="ef().end" (change)="setE('end', $any($event.target).value)" /></div>
            </div>
            <div class="field">
              <label>{{ s.t('kind') }}</label>
              <div class="chips wrap">
                @for (k of kinds; track k.id) {
                  <button type="button" class="chip" [class.on]="ef().kind === k.id" (click)="setE('kind', k.id)">
                    <ion-icon [name]="k.icon" [style.color]="ef().kind === k.id ? '' : k.color"></ion-icon>{{ k[s.lang()] }}
                  </button>
                }
              </div>
            </div>
            <div class="field"><label>{{ s.t('place') }} <span class="tiny muted">({{ s.t('optional') }})</span></label><input [value]="ef().place" (input)="setE('place', $any($event.target).value)" /></div>
            <div class="field inline">
              <label>{{ s.t('important') }}</label>
              <button type="button" class="switch" [class.on]="ef().important" (click)="setE('important', !ef().important)"><i></i></button>
            </div>
            <button type="button" class="btn block" (click)="saveEvent()">{{ s.t('save') }}</button>
            @if (evId()) {
              <div class="btn-row"><button type="button" class="btn bad grow" (click)="removeEvent()">{{ s.t('delete') }}</button></div>
            }
          }

          @case ('review') {
            <div class="sheet-h">
              <h3>{{ s.t('review_title') }}</h3>
              <button type="button" class="icon-btn" (click)="close()" [attr.aria-label]="s.t('close')"><ion-icon name="close"></ion-icon></button>
            </div>
            <p class="muted">{{ s.t('review_head', {a: s.doneToday(), b: s.totalToday()}) }}</p>
            @if (reviewList().length) {
              <div class="rv-list">
                @for (t of reviewList(); track t.id) {
                  <div class="rv-row">
                    <span class="rv-main"><b>{{ t.title }}</b><small>{{ s.dayLabel(t.date) }} · {{ s.dur(t.dur) }}@if (diff(t.date) < 0) { · {{ s.t('group_overdue') }} }</small></span>
                    <button type="button" class="btn small ghost" (click)="toTomorrow(t.id)">{{ s.t('to_tomorrow') }}</button>
                    <button type="button" class="icon-btn mini" (click)="drop(t.id)" [attr.aria-label]="s.t('delete')"><ion-icon name="trash"></ion-icon></button>
                  </div>
                }
              </div>
            } @else {
              <div class="alert ok"><ion-icon name="checkmark-circle"></ion-icon><span>{{ s.t('review_empty') }}</span></div>
            }
            <div class="btn-col" style="margin-top:16px">
              @if (reviewList().length) {
                <button type="button" class="btn" (click)="moveAll()">{{ s.t('review_move_all') }}</button>
              }
              <button type="button" class="btn ghost" (click)="finishReview()">{{ s.t('review_keep') }}</button>
            </div>
          }
        }
      </div>
    </ng-template>
  </ion-modal>
  `,
})
export class SheetsHost {
  s = inject(Store);
  areas = AREAS; kinds = KINDS; prios = PRIOS; durs = DUR_CHOICES;
  tf = signal<TaskForm>({ title: '', date: '', start: '', dur: 30, prio: 2, area: 'work', note: '' });
  ef = signal<EvForm>({ title: '', date: '', start: '09:00', end: '10:00', kind: 'meeting', place: '', important: false });
  qText = signal('');
  listening = signal(false);
  voiceMsg = signal('');
  voiceErr = signal(false);
  private rec: any = null;
  private movedCount = 0;

  kind = computed(() => this.s.sheet()?.kind);
  taskId = computed(() => (this.s.sheet()?.kind === 'task' ? this.s.sheet()?.id : undefined));
  evId = computed(() => (this.s.sheet()?.kind === 'event' ? this.s.sheet()?.id : undefined));
  qPreview = computed(() => {
    const t = this.qText().trim();
    if (!t) return null;
    return parseQuick(t, this.s.today(), this.s.lang());
  });
  reviewList = computed(() => [...this.s.todayTasks().filter(t => !t.done), ...this.s.overdue()]);

  constructor() {
    effect(() => {
      const sh = this.s.sheet();
      if (!sh) return;
      this.voiceMsg.set(''); this.listening.set(false); this.qText.set(''); this.movedCount = 0;
      if (sh.kind === 'task') {
        const t = this.s.task(sh.id);
        this.tf.set(t
          ? { title: t.title, date: t.date, start: t.start || '', dur: t.dur, prio: t.prio, area: t.area, note: t.note || '' }
          : { title: '', date: sh.date || this.s.today(), start: sh.start || '', dur: 30, prio: 2, area: 'work', note: '' });
      }
      if (sh.kind === 'event') {
        const e = this.s.event(sh.id);
        this.ef.set(e
          ? { title: e.title, date: e.date, start: e.start, end: e.end, kind: e.kind, place: e.place || '', important: e.important }
          : { title: '', date: sh.date || this.s.today(), start: '09:00', end: '10:00', kind: 'meeting', place: '', important: false });
      }
    });
  }

  close() { this.stopVoice(); this.s.sheet.set(null); }
  diff(date: string) { return diffDays(date, this.s.today()); }

  setT<K extends keyof TaskForm>(k: K, v: TaskForm[K]) { this.tf.update(f => ({ ...f, [k]: v })); }
  setE<K extends keyof EvForm>(k: K, v: EvForm[K]) { this.ef.update(f => ({ ...f, [k]: v })); }

  saveTask() {
    const f = this.tf();
    if (!f.title.trim()) return;
    this.s.saveTask({ ...f, id: this.taskId(), start: f.start || undefined });
    this.close();
  }
  removeTask() { const id = this.taskId(); if (id) this.s.deleteTask(id); this.close(); }
  moveTomorrow() { const id = this.taskId(); if (id) this.s.moveTask(id, addDays(this.s.today(), 1)); this.close(); }
  saveEvent() {
    const f = this.ef();
    if (!f.title.trim()) return;
    this.s.saveEvent({ ...f, id: this.evId() });
    this.close();
  }
  removeEvent() { const id = this.evId(); if (id) this.s.deleteEvent(id); this.close(); }
  newEvent() { this.s.sheet.set({ kind: 'event' }); }

  toFull() {
    const p = this.qPreview();
    if (!p) return;
    this.s.sheet.set({ kind: 'task' });
    this.tf.set({ title: p.title, date: p.date, start: p.start || '', dur: p.dur || 30, prio: p.prio || 2, area: p.area || 'work', note: '' });
  }
  quickSave() {
    const text = this.qText().trim();
    if (!text) return;
    const p = parseQuick(text, this.s.today(), this.s.lang());
    this.s.saveTask({ title: p.title, date: p.date, start: p.start, dur: p.dur || 30, prio: p.prio || 2, area: p.area || 'work' });
    this.s.showToast(this.s.t('voice_parsed', { t: `${p.title} · ${this.s.dayLabel(p.date)}${p.start ? ' · ' + this.s.time(p.start) : ''}` }));
    this.close();
  }

  toggleVoice() {
    if (this.listening()) { this.stopVoice(); return; }
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) { this.voiceMsg.set(this.s.t('voice_unsupported')); this.voiceErr.set(true); return; }
    try {
      const r = new SR();
      r.lang = this.s.lang() === 'ar' ? 'ar-EG' : 'en-US';
      r.interimResults = true;
      r.continuous = false;
      r.onresult = (e: any) => {
        const txt = Array.from(e.results).map((x: any) => x[0].transcript).join(' ');
        this.qText.set(txt);
        this.voiceMsg.set(this.s.t('voice_listen'));
        this.voiceErr.set(false);
      };
      r.onerror = () => { this.voiceMsg.set(this.s.t('voice_fail')); this.voiceErr.set(true); this.listening.set(false); };
      r.onend = () => { this.listening.set(false); };
      r.start();
      this.rec = r;
      this.listening.set(true);
      this.voiceMsg.set(this.s.t('voice_listen'));
    } catch {
      this.voiceMsg.set(this.s.t('voice_unsupported')); this.voiceErr.set(true);
    }
  }
  stopVoice() { try { this.rec?.stop(); } catch { /* noop */ } this.rec = null; this.listening.set(false); }

  toTomorrow(id: string) { this.s.moveTask(id, addDays(this.s.today(), 1)); this.movedCount++; }
  drop(id: string) { this.s.deleteTask(id); }
  moveAll() { for (const t of this.reviewList()) this.s.moveTask(t.id, addDays(this.s.today(), 1)); this.s.saveReview(this.reviewList().length); this.close(); }
  finishReview() { this.s.saveReview(this.movedCount); this.close(); }
}
