import type {
  DayLog,
  FitnessStore,
  MamiDayLog,
  ProfileId,
  SetLogEntry,
} from '../types/fitness';
import { addDays, getMondayOfWeek, parseLocalDate, toLocalDateString } from './dateEngine';

export const STORAGE_KEY = 'amber_run_store_v2';
const LEGACY_STORAGE_KEYS = [
  'amber_run_store_v1',
  'terra_pace_store_v1',
  'solar_stride_store_v1',
];

export function createEmptyDayLog(): DayLog {
  return {
    completedExerciseIds: [],
    minutesCompleted: 0,
    setLogs: {},
    nutrition: {
      caloriesHit: false,
      proteinHit: false,
      hydrationMl: 0,
      sleepHit: false,
    },
    updatedAt: new Date().toISOString(),
  };
}

export function createEmptyMamiDayLog(): MamiDayLog {
  return {
    completedExerciseIds: [],
    expressCompleted: false,
    minutesCompleted: 0,
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultStore(): FitnessStore {
  const monday = getMondayOfWeek(new Date());
  const mondayStr = toLocalDateString(monday);
  return {
    version: 2,
    activeProfile: 'me',
    settings: {
      programStartDate: mondayStr,
      timeSlotOption: 'A',
      theme: 'light',
      audioEnabled: true,
      voiceCuesEnabled: false,
      saturdayOverrides: {},
      simulatedDate: null,
      targetStartWeightKg: 80.0,
      targetEndWeightKg: 71.0,
      dailyWaterGoalMl: 3500,
    },
    logs: {},
    mamiLogs: {},
    weighIns: [
      {
        date: mondayStr,
        weightKg: 80.0,
        note: 'Starting baseline',
      },
    ],
    progressionNotes: {},
  };
}

/** Read `?profile=mami` or `?profile=me` query parameter for direct bookmarkable links */
export function getProfileFromUrl(): ProfileId | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('profile')?.toLowerCase();
    if (val === 'mami') return 'mami';
    if (val === 'me') return 'me';
    return null;
  } catch {
    return null;
  }
}

export function loadStore(): FitnessStore {
  if (typeof window === 'undefined') return createDefaultStore();
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      LEGACY_STORAGE_KEYS.map((k) => window.localStorage.getItem(k)).find(Boolean) ??
      null;

    const defaults = createDefaultStore();
    if (!raw) {
      const urlProfile = getProfileFromUrl();
      return urlProfile ? { ...defaults, activeProfile: urlProfile } : defaults;
    }

    const parsed = JSON.parse(raw) as Partial<FitnessStore>;
    const urlProfile = getProfileFromUrl();
    const resolvedProfile: ProfileId =
      urlProfile ?? (parsed.activeProfile === 'mami' ? 'mami' : 'me');

    return {
      version: 2,
      activeProfile: resolvedProfile,
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
        saturdayOverrides: parsed.settings?.saturdayOverrides ?? {},
        simulatedDate: parsed.settings?.simulatedDate ?? null,
      },
      logs: parsed.logs ?? {},
      mamiLogs: parsed.mamiLogs ?? {},
      weighIns: Array.isArray(parsed.weighIns) ? parsed.weighIns : defaults.weighIns,
      progressionNotes: parsed.progressionNotes ?? {},
    };
  } catch {
    return createDefaultStore();
  }
}

export function saveStore(store: FitnessStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Storage quota or private mode
  }
}

export function exportStoreJson(store: FitnessStore): void {
  const payload = JSON.stringify(store, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const todayStr = toLocalDateString(new Date());
  a.href = url;
  a.download = `amber-run-backup-${todayStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedStore(jsonText: string): FitnessStore | null {
  try {
    const parsed = JSON.parse(jsonText) as Partial<FitnessStore>;
    if (!parsed || typeof parsed !== 'object' || !parsed.settings || !parsed.logs) {
      return null;
    }
    const defaults = createDefaultStore();
    return {
      version: 2,
      activeProfile: parsed.activeProfile === 'mami' ? 'mami' : 'me',
      settings: {
        ...defaults.settings,
        ...parsed.settings,
        saturdayOverrides: parsed.settings.saturdayOverrides ?? {},
        simulatedDate: parsed.settings.simulatedDate ?? null,
      },
      logs: parsed.logs,
      mamiLogs: parsed.mamiLogs ?? {},
      weighIns: Array.isArray(parsed.weighIns) ? parsed.weighIns : [],
      progressionNotes: parsed.progressionNotes ?? {},
    };
  } catch {
    return null;
  }
}

export function getPreviousSetLogs(
  logs: Record<string, DayLog>,
  exerciseId: string,
  beforeDateStr: string
): SetLogEntry[] {
  const dates = Object.keys(logs)
    .filter((d) => d < beforeDateStr && logs[d]?.setLogs?.[exerciseId]?.length > 0)
    .sort()
    .reverse();

  if (dates.length === 0) return [];
  return logs[dates[0]].setLogs[exerciseId] ?? [];
}

export function computeCurrentStreak(logs: Record<string, DayLog>, todayStr: string): number {
  const today = parseLocalDate(todayStr);
  let streak = 0;

  let cursor = today;
  const todayLog = logs[todayStr];
  if (!todayLog || todayLog.completedExerciseIds.length === 0) {
    cursor = addDays(today, -1);
  }

  for (let i = 0; i < 365; i++) {
    const key = toLocalDateString(cursor);
    const entry = logs[key];
    if (entry && entry.completedExerciseIds.length > 0) {
      streak++;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export function computeMamiStreak(mamiLogs: Record<string, MamiDayLog>, todayStr: string): number {
  const today = parseLocalDate(todayStr);
  let streak = 0;
  let cursor = today;
  const todayLog = mamiLogs[todayStr];
  const hasToday = todayLog && (todayLog.completedExerciseIds.length > 0 || todayLog.expressCompleted);
  if (!hasToday) {
    cursor = addDays(today, -1);
  }

  for (let i = 0; i < 365; i++) {
    const key = toLocalDateString(cursor);
    const entry = mamiLogs[key];
    if (entry && (entry.completedExerciseIds.length > 0 || entry.expressCompleted)) {
      streak++;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export function computeWeeklyMinutes(
  logs: Record<string, DayLog>,
  mondayDate: Date
): number {
  let total = 0;
  for (let i = 0; i < 7; i++) {
    const key = toLocalDateString(addDays(mondayDate, i));
    total += logs[key]?.minutesCompleted ?? 0;
  }
  return total;
}
