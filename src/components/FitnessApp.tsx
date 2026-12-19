import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Sun,
  Moon,
  CalendarDays,
  CalendarRange,
  Accessibility,
  TrendingUp,
  Settings,
} from 'lucide-react';
import type {
  AppSettings,
  DayLog,
  DayOfWeek,
  ExerciseItem,
  FitnessStore,
  NavTab,
  PoseKey,
  SaturdayMode,
  SetLogEntry,
  WeighInEntry,
} from '../types/fitness';
import {
  createDefaultStore,
  createEmptyDayLog,
  getPreviousSetLogs,
  loadStore,
  saveStore,
} from '../lib/storage';
import { computeWeekContext, getOrdinalLabel } from '../lib/dateEngine';
import { TodayView } from './TodayView';
import { WeekView } from './WeekView';
import { MannequinLab } from './MannequinLab';
import { ProgressTracker } from './ProgressTracker';
import { SettingsModal } from './SettingsModal';
import { WorkoutTimer } from './WorkoutTimer';

const NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  { id: 'today', label: 'Today', shortLabel: 'Today', icon: <CalendarDays className="h-5 w-5" /> },
  { id: 'week', label: 'Week', shortLabel: 'Week', icon: <CalendarRange className="h-5 w-5" /> },
  { id: 'lab', label: 'Mannequin Lab', shortLabel: 'Lab', icon: <Accessibility className="h-5 w-5" /> },
  { id: 'tracker', label: '16-Week Tracker', shortLabel: 'Tracker', icon: <TrendingUp className="h-5 w-5" /> },
];

export const FitnessApp: React.FC = () => {
  const [store, setStore] = useState<FitnessStore>(() => createDefaultStore());
  const [hydrated, setHydrated] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [labInitialPose, setLabInitialPose] = useState<PoseKey | undefined>(undefined);

  const [timerSession, setTimerSession] = useState<{
    exercises: ExerciseItem[];
    startIndex: number;
    dateStr: string;
  } | null>(null);

  // Hydrate from localStorage on client mount
  useEffect(() => {
    const loaded = loadStore();
    setStore(loaded);
    setHydrated(true);
  }, []);

  // Persist to localStorage & sync dark class
  useEffect(() => {
    if (!hydrated) return;
    saveStore(store);
    const root = document.documentElement;
    if (store.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [store, hydrated]);

  // Compute live local date, Saturday ordinal, 16-week phase & deload status
  const weekCtx = useMemo(
    () => computeWeekContext(store.settings),
    [store.settings]
  );

  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(() =>
    computeWeekContext(createDefaultStore().settings).todayDay
  );

  useEffect(() => {
    if (hydrated) {
      setSelectedDay(weekCtx.todayDay);
    }
  }, [hydrated]);

  // State updaters
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setStore((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const handleToggleSaturdayOverride = useCallback(
    (saturdayStr: string, mode: SaturdayMode | null) => {
      setStore((prev) => {
        const nextOverrides = { ...prev.settings.saturdayOverrides };
        if (mode === null) {
          delete nextOverrides[saturdayStr];
        } else {
          nextOverrides[saturdayStr] = mode;
        }
        return {
          ...prev,
          settings: {
            ...prev.settings,
            saturdayOverrides: nextOverrides,
          },
        };
      });
    },
    []
  );

  const handleFlipSaturday = useCallback(
    (saturdayStr: string, nextMode: SaturdayMode) => {
      handleToggleSaturdayOverride(
        saturdayStr,
        nextMode === weekCtx.defaultSaturdayMode ? null : nextMode
      );
    },
    [handleToggleSaturdayOverride, weekCtx.defaultSaturdayMode]
  );

  const handleToggleExercise = useCallback((dateStr: string, exercise: ExerciseItem) => {
    setStore((prev) => {
      const existing = prev.logs[dateStr] ?? createEmptyDayLog();
      const alreadyDone = existing.completedExerciseIds.includes(exercise.id);
      const nextIds = alreadyDone
        ? existing.completedExerciseIds.filter((id) => id !== exercise.id)
        : [...existing.completedExerciseIds, exercise.id];
      const nextMinutes = Math.max(
        0,
        existing.minutesCompleted + (alreadyDone ? -exercise.estimatedMinutes : exercise.estimatedMinutes)
      );

      return {
        ...prev,
        logs: {
          ...prev.logs,
          [dateStr]: {
            ...existing,
            completedExerciseIds: nextIds,
            minutesCompleted: nextMinutes,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const handleMarkExerciseFromTimer = useCallback(
    (dateStr: string, exerciseId: string, completed: boolean, addMinutes = 0) => {
      setStore((prev) => {
        const existing = prev.logs[dateStr] ?? createEmptyDayLog();
        const has = existing.completedExerciseIds.includes(exerciseId);
        if (has === completed) return prev;

        const nextIds = completed
          ? [...existing.completedExerciseIds, exerciseId]
          : existing.completedExerciseIds.filter((id) => id !== exerciseId);
        const nextMinutes = Math.max(
          0,
          existing.minutesCompleted + (completed ? addMinutes : -addMinutes)
        );

        return {
          ...prev,
          logs: {
            ...prev.logs,
            [dateStr]: {
              ...existing,
              completedExerciseIds: nextIds,
              minutesCompleted: nextMinutes,
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    []
  );

  const handleLogSet = useCallback((dateStr: string, exerciseId: string, entry: SetLogEntry) => {
    setStore((prev) => {
      const existing = prev.logs[dateStr] ?? createEmptyDayLog();
      const prevSets = existing.setLogs[exerciseId] ?? [];
      const nextSets = [
        ...prevSets.filter((s) => s.setNumber !== entry.setNumber),
        entry,
      ].sort((a, b) => a.setNumber - b.setNumber);

      return {
        ...prev,
        logs: {
          ...prev.logs,
          [dateStr]: {
            ...existing,
            setLogs: {
              ...existing.setLogs,
              [exerciseId]: nextSets,
            },
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const handleUpdateNutrition = useCallback(
    (dateStr: string, patch: Partial<DayLog['nutrition']>) => {
      setStore((prev) => {
        const existing = prev.logs[dateStr] ?? createEmptyDayLog();
        return {
          ...prev,
          logs: {
            ...prev.logs,
            [dateStr]: {
              ...existing,
              nutrition: {
                ...existing.nutrition,
                ...patch,
              },
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    []
  );

  const handleAddWeighIn = useCallback((entry: WeighInEntry) => {
    setStore((prev) => {
      const filtered = prev.weighIns.filter((w) => w.date !== entry.date);
      return {
        ...prev,
        weighIns: [...filtered, entry].sort((a, b) => a.date.localeCompare(b.date)),
      };
    });
  }, []);

  const handleDeleteWeighIn = useCallback((date: string) => {
    setStore((prev) => ({
      ...prev,
      weighIns: prev.weighIns.filter((w) => w.date !== date),
    }));
  }, []);

  const handleUpdateProgressionNote = useCallback((exercise: string, note: string) => {
    setStore((prev) => ({
      ...prev,
      progressionNotes: {
        ...prev.progressionNotes,
        [exercise]: note,
      },
    }));
  }, []);

  const handleResetAll = useCallback(() => {
    const fresh = createDefaultStore();
    setStore(fresh);
    saveStore(fresh);
  }, []);

  return (
    <div className="min-h-dvh bg-app text-main lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-sand lg:bg-elevated lg:p-5">
        <div className="space-y-6">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-sand bg-app">
              <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none">
                <circle cx="16" cy="18" r="9.5" fill="var(--accent-soft)" />
                <ellipse cx="19.2" cy="9.2" rx="2.1" ry="2.3" transform="rotate(14 19.2 9.2)" fill="var(--text)" />
                <path d="M18 12l-2.6 7.4" stroke="var(--text)" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M18.2 13l3.2 2 2-1.8" stroke="var(--text)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M17.2 13.4l-3.1 2.2-1.6-1.8" stroke="var(--accent)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M15.8 19l4.2 1.6-.4 4.2" stroke="var(--text)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M15 19.2l-2.8 4-3.1 1.6" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M6 27h20" stroke="var(--text)" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M10.5 27h6.5" stroke="var(--success)" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-main">Amber Run</div>
              <div className="text-[11px] text-muted">Bandless 16-Week Plan</div>
            </div>
          </div>

          {/* Nav Links */}
          <nav className="space-y-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-accent-soft text-accent font-semibold'
                      : 'text-muted hover:bg-surface hover:text-main'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Status & Actions */}
        <div className="space-y-3 border-t border-sand pt-4">
          <div className="rounded-2xl border border-sand bg-surface/70 p-3 text-xs">
            <div className="flex items-center justify-between font-semibold text-main">
              <span>Week {weekCtx.programWeek}</span>
              <span className={weekCtx.isDeloadWeek ? 'text-warning' : 'text-accent'}>
                {weekCtx.phase}
              </span>
            </div>
            <div className="mt-1 text-[11px] text-muted">
              {getOrdinalLabel(weekCtx.saturdayOrdinal)} Sat:{' '}
              <strong className="text-main">
                {weekCtx.saturdayMode === 'off' ? 'Sat Off' : 'Sat Work'}
              </strong>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: store.settings.theme === 'dark' ? 'light' : 'dark' })
              }
              aria-label="Toggle color theme"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-sand bg-surface px-3 py-2 text-xs font-semibold text-main hover:border-sand-strong"
            >
              {store.settings.theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-accent" /> Light
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-accent" /> Dark
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-sand bg-surface text-main hover:border-sand-strong"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-dvh flex-1 flex-col">
        {/* Mobile Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-sand bg-elevated/92 px-4 py-3 backdrop-blur-sm lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-sand bg-app">
              <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none">
                <circle cx="16" cy="18" r="9.5" fill="var(--accent-soft)" />
                <ellipse cx="19.2" cy="9.2" rx="2.1" ry="2.3" transform="rotate(14 19.2 9.2)" fill="var(--text)" />
                <path d="M18 12l-2.6 7.4" stroke="var(--text)" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M18.2 13l3.2 2 2-1.8" stroke="var(--text)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M17.2 13.4l-3.1 2.2-1.6-1.8" stroke="var(--accent)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M15.8 19l4.2 1.6-.4 4.2" stroke="var(--text)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M15 19.2l-2.8 4-3.1 1.6" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M6 27h20" stroke="var(--text)" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M10.5 27h6.5" stroke="var(--success)" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-main leading-none">
                Amber Run
              </div>
              <div className="mt-0.5 text-[10px] font-medium text-muted">
                W{weekCtx.programWeek} {weekCtx.phase} •{' '}
                {weekCtx.saturdayMode === 'off' ? 'Sat Off' : 'Sat Work'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: store.settings.theme === 'dark' ? 'light' : 'dark' })
              }
              aria-label="Toggle color theme"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-sand bg-surface text-main"
            >
              {store.settings.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-accent" />
              ) : (
                <Moon className="h-4 w-4 text-accent" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open settings"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-sand bg-surface text-main"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Active View */}
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-5 pb-28 sm:px-6 lg:py-8 lg:pb-12">
          {activeTab === 'today' && (
            <TodayView
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              weekCtx={weekCtx}
              timeSlotOption={store.settings.timeSlotOption}
              logs={store.logs}
              waterGoalMl={store.settings.dailyWaterGoalMl}
              onToggleExercise={handleToggleExercise}
              onUpdateNutrition={handleUpdateNutrition}
              onOpenTimer={(exercises, startIndex, dateStr) =>
                setTimerSession({ exercises, startIndex, dateStr })
              }
              onFlipSaturday={handleFlipSaturday}
              onOpenPoseInLab={(poseKey) => {
                setLabInitialPose(poseKey);
                setActiveTab('lab');
              }}
            />
          )}

          {activeTab === 'week' && (
            <WeekView
              weekCtx={weekCtx}
              timeSlotOption={store.settings.timeSlotOption}
              logs={store.logs}
              onSelectDay={(day) => {
                setSelectedDay(day);
                setActiveTab('today');
              }}
              onFlipSaturday={handleFlipSaturday}
              onChangeTimeSlot={(opt) => updateSettings({ timeSlotOption: opt })}
            />
          )}

          {activeTab === 'lab' && (
            <MannequinLab key={labInitialPose ?? 'lab'} initialPoseKey={labInitialPose} />
          )}

          {activeTab === 'tracker' && (
            <ProgressTracker
              store={store}
              weekCtx={weekCtx}
              onAddWeighIn={handleAddWeighIn}
              onDeleteWeighIn={handleDeleteWeighIn}
              onUpdateProgressionNote={handleUpdateProgressionNote}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Mobile navigation"
          className="safe-bottom fixed right-0 bottom-0 left-0 z-30 border-t border-sand bg-elevated/95 px-2 pt-1.5 backdrop-blur-md lg:hidden"
        >
          <div className="mx-auto grid max-w-lg grid-cols-4 gap-1">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-col items-center justify-center rounded-xl py-1.5 transition-colors ${
                    active ? 'bg-accent-soft/75 text-accent' : 'text-muted'
                  }`}
                >
                  {item.icon}
                  <span className="mt-0.5 text-[10px] font-semibold">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Settings & Backup Modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        store={store}
        weekCtx={weekCtx}
        onUpdateSettings={updateSettings}
        onToggleSaturdayOverride={handleToggleSaturdayOverride}
        onImportStore={(imported) => setStore(imported)}
        onResetAll={handleResetAll}
      />

      {/* Fullscreen Multi-Mode Workout Timer */}
      {timerSession && (
        <WorkoutTimer
          exercises={timerSession.exercises}
          initialIndex={timerSession.startIndex}
          isDeloadWeek={weekCtx.isDeloadWeek}
          completedIds={store.logs[timerSession.dateStr]?.completedExerciseIds ?? []}
          setLogs={store.logs[timerSession.dateStr]?.setLogs ?? {}}
          getPreviousSets={(exerciseId) =>
            getPreviousSetLogs(store.logs, exerciseId, timerSession.dateStr)
          }
          audioEnabled={store.settings.audioEnabled}
          voiceCuesEnabled={store.settings.voiceCuesEnabled}
          onToggleAudio={() =>
            updateSettings({ audioEnabled: !store.settings.audioEnabled })
          }
          onToggleVoice={() =>
            updateSettings({ voiceCuesEnabled: !store.settings.voiceCuesEnabled })
          }
          onLogSet={(exerciseId, entry) =>
            handleLogSet(timerSession.dateStr, exerciseId, entry)
          }
          onMarkComplete={(exerciseId, completed, addMinutes) =>
            handleMarkExerciseFromTimer(timerSession.dateStr, exerciseId, completed, addMinutes)
          }
          onClose={() => setTimerSession(null)}
        />
      )}
    </div>
  );
};
