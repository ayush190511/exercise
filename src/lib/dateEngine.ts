import type {
  AppSettings,
  ComputedWeekContext,
  DayOfWeek,
  ExerciseItem,
  ProgramPhase,
  SaturdayMode,
} from '../types/fitness';
import { DAYS_ORDER } from '../data/schedule';

/** Format a local Date as YYYY-MM-DD without UTC drift */
export function toLocalDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parse YYYY-MM-DD as a local midnight Date */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  next.setHours(0, 0, 0, 0);
  return next;
}

/** Returns Monday (00:00 local) of the Monday–Sunday week containing `date` */
export function getMondayOfWeek(date: Date): Date {
  const jsDay = date.getDay(); // 0=Sun, 1=Mon...6=Sat
  const diff = jsDay === 0 ? -6 : 1 - jsDay;
  return addDays(date, diff);
}

export function getDayOfWeekFromDate(date: Date): DayOfWeek {
  const jsDay = date.getDay(); // 0=Sun, 1=Mon...6=Sat
  const idx = jsDay === 0 ? 6 : jsDay - 1;
  return DAYS_ORDER[idx];
}

export function getDateForDayInWeek(mondayDate: Date, day: DayOfWeek): Date {
  const idx = DAYS_ORDER.indexOf(day);
  return addDays(mondayDate, idx);
}

/** Difference in whole calendar days: a - b */
export function diffInDays(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcA - utcB) / 86_400_000);
}

export function getPhaseForWeek(week: number): { phase: ProgramPhase; isDeloadWeek: boolean } {
  if (week === 5 || week === 11) {
    return { phase: 'Deload', isDeloadWeek: true };
  }
  if (week <= 4) return { phase: 'Base', isDeloadWeek: false };
  if (week <= 10) return { phase: 'Build', isDeloadWeek: false };
  return { phase: 'Peak', isDeloadWeek: false };
}

export function computeSaturdayOrdinal(saturdayDate: Date): number {
  return Math.ceil(saturdayDate.getDate() / 7);
}

export function getDefaultSaturdayMode(saturdayOrdinal: number): SaturdayMode {
  // 1st & 3rd Saturday -> Off; 2nd, 4th, & 5th Saturday -> Work
  return saturdayOrdinal === 1 || saturdayOrdinal === 3 ? 'off' : 'work';
}

export function computeWeekContext(
  settings: AppSettings,
  referenceDate: Date = new Date()
): ComputedWeekContext {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const todayStr = toLocalDateString(today);
  const todayDay = getDayOfWeekFromDate(today);

  const mondayDate = getMondayOfWeek(today);
  const mondayStr = toLocalDateString(mondayDate);
  const saturdayDate = addDays(mondayDate, 5);
  const saturdayStr = toLocalDateString(saturdayDate);

  const saturdayOrdinal = computeSaturdayOrdinal(saturdayDate);
  const defaultSaturdayMode = getDefaultSaturdayMode(saturdayOrdinal);
  const override = settings.saturdayOverrides[saturdayStr];
  const saturdayMode: SaturdayMode = override ?? defaultSaturdayMode;
  const saturdayIsOverridden = Boolean(override);

  const startDate = parseLocalDate(settings.programStartDate || mondayStr);
  const daysSinceStart = diffInDays(today, startDate);
  const rawProgramWeek = Math.floor(daysSinceStart / 7) + 1;
  const daysUntilStart = daysSinceStart < 0 ? Math.abs(daysSinceStart) : 0;
  const programCompleted = rawProgramWeek > 16;
  const programWeek = Math.max(1, Math.min(16, rawProgramWeek));

  const { phase, isDeloadWeek } = getPhaseForWeek(programWeek);

  // Add 5 min every 2 weeks toward 40 min cap (starting from Week 1-2 = +0, Week 3-4 = +5, etc.)
  const extraLongRunMinutes = Math.min(15, Math.floor((programWeek - 1) / 2) * 5);

  return {
    todayStr,
    todayDay,
    mondayDate,
    mondayStr,
    saturdayDate,
    saturdayStr,
    saturdayOrdinal,
    saturdayMode,
    saturdayIsOverridden,
    defaultSaturdayMode,
    programWeek,
    rawProgramWeek,
    phase,
    isDeloadWeek,
    extraLongRunMinutes,
    daysUntilStart,
    programCompleted,
  };
}

/** Halve displayed strength sets on Deload Weeks (Weeks 5 & 11) */
export function getEffectiveSets(exercise: ExerciseItem, isDeloadWeek: boolean): number | undefined {
  if (!exercise.sets) return undefined;
  if (exercise.category === 'strength' && isDeloadWeek) {
    return Math.max(1, Math.ceil(exercise.sets / 2));
  }
  return exercise.sets;
}

export function getOrdinalLabel(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function formatShortDate(date: Date): string {
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatLongDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

export function targetWeightForWeek(
  week: number,
  startKg = 80.0,
  endKg = 71.0
): number {
  const clamped = Math.max(0, Math.min(16, week));
  const value = startKg - ((startKg - endKg) * clamped) / 16;
  return Math.round(value * 10) / 10;
}

export function formatMMSS(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
