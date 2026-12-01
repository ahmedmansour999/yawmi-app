export type Lang = 'ar' | 'en';
export type Prio = 1 | 2 | 3;

export interface Task {
  id: string;
  title: string;
  date: string;      // YYYY-MM-DD
  start?: string;    // HH:MM (optional; auto-plan fills it)
  dur: number;       // minutes
  prio: Prio;
  area: string;
  done: boolean;
  doneAt?: string;   // ISO timestamp
  note?: string;
  moved?: number;    // times rescheduled
}

export interface Ev {
  id: string;
  title: string;
  date: string;
  start: string;     // HH:MM
  end: string;       // HH:MM
  place?: string;
  important: boolean;
  kind: string;
}

export interface Review {
  date: string;
  planned: number;
  done: number;
  moved: number;
  at: string;
}

export interface Settings {
  lang: Lang;
  dark: boolean;
  workStart: string;
  workEnd: string;
  morning: string;
  review: string;
  lead: number;      // reminder lead minutes
  notif: boolean;
  focusGoal: number; // planned focus minutes per day
}

export interface AppData {
  v: 1;
  settings: Settings;
  tasks: Task[];
  events: Ev[];
  reviews: Review[];
}

export interface Area { id: string; ar: string; en: string; icon: string; color: string; }
export interface Kind { id: string; ar: string; en: string; icon: string; color: string; }

export const AREAS: Area[] = [
  { id: 'work', ar: 'شغل', en: 'Work', icon: 'briefcase', color: '#0ea5e9' },
  { id: 'personal', ar: 'شخصي', en: 'Personal', icon: 'person', color: '#8b5cf6' },
  { id: 'health', ar: 'صحة', en: 'Health', icon: 'fitness', color: '#ef4444' },
  { id: 'learn', ar: 'تعلّم', en: 'Learning', icon: 'school', color: '#0d9488' },
  { id: 'home', ar: 'البيت', en: 'Home', icon: 'home', color: '#f59e0b' },
  { id: 'other', ar: 'أخرى', en: 'Other', icon: 'ellipsis-horizontal', color: '#64748b' },
];

export const KINDS: Kind[] = [
  { id: 'meeting', ar: 'اجتماع', en: 'Meeting', icon: 'people', color: '#0ea5e9' },
  { id: 'call', ar: 'مكالمة', en: 'Call', icon: 'call', color: '#8b5cf6' },
  { id: 'appointment', ar: 'موعد', en: 'Appointment', icon: 'calendar', color: '#f59e0b' },
  { id: 'personal', ar: 'شخصي', en: 'Personal', icon: 'person', color: '#14b8a6' },
  { id: 'other', ar: 'أخرى', en: 'Other', icon: 'ellipsis-horizontal', color: '#64748b' },
];

export const PRIOS: { id: Prio; ar: string; en: string; color: string }[] = [
  { id: 1, ar: 'عالية', en: 'High', color: '#dc2626' },
  { id: 2, ar: 'متوسطة', en: 'Medium', color: '#d97706' },
  { id: 3, ar: 'منخفضة', en: 'Low', color: '#64748b' },
];

export const DEFAULT_SETTINGS: Settings = {
  lang: 'ar', dark: false, workStart: '09:00', workEnd: '18:00',
  morning: '08:00', review: '21:30', lead: 15, notif: false, focusGoal: 240,
};

export const DUR_CHOICES = [15, 30, 45, 60, 90, 120];
