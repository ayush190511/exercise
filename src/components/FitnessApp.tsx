import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Sun,
  Moon,
  CalendarDays,
  CalendarRange,
  Accessibility,
  TrendingUp,
  Settings,
  FlaskConical,
  Flower2,
} from 'lucide-react';
import type {
  AppSettings,
  DayLog,
  DayOfWeek,
  ExerciseItem,
  FitnessStore,
  MamiExerciseItem,
  NavTab,
  PoseId,
  ProfileId,
  SaturdayMode,
  SetLogEntry,
  WeighInEntry,
} from '../types/fitness';
import {
  createDefaultStore,
  createEmptyDayLog,
  createEmptyMamiDayLog,
  getPreviousSetLogs,
  loadStore,
  saveStore,
} from '../lib/storage';
import { computeWeekContext, getOrdinalLabel } from '../lib/dateEngine';
import { MAMI_EXPRESS_PLAN } from '../data/mamiPlan';
import { TodayView } from './TodayView';
import { WeekView } from './WeekView';
import { MannequinLab } from './MannequinLab';
import { ProgressTracker } from './ProgressTracker';
import { MamiTodayView } from './MamiTodayView';
import { MamiWeekView } from './MamiWeekView';
import { MamiPoseGuide } from './MamiPoseGuide';
import { MamiFlowPlayer } from './MamiFlowPlayer';
import { SettingsModal } from './SettingsModal';
import { WorkoutTimer } from './WorkoutTimer';

const MY_NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  { id: 'today', label: 'Today', shortLabel: 'Today', icon: <CalendarDays className="h-5 w-5" /> },
  { id: 'week', label: 'Week', shortLabel: 'Week', icon: <CalendarRange className="h-5 w-5" /> },
  { id: 'lab', label: 'Mannequin Lab', shortLabel: 'Lab', icon: <Accessibility className="h-5 w-5" /> },
  { id: 'tracker', label: '16-Week Tracker', shortLabel: 'Tracker', icon: <TrendingUp className="h-5 w-5" /> },
];

const MAMI_NAV_ITEMS: { id: Exclude<NavTab, 'tracker'>; label: string; shortLabel: string; icon: React.ReactNode }[] = [
  { id: 'today', label: 'Today', shortLabel: 'Today', icon: <CalendarDays className="h-5 w-5" /> },
  { id: 'week', label: 'Week', shortLabel: 'Week', icon: <CalendarRange className="h-5 w-5" /> },
  { id: 'lab', label: 'Pose Guide', shortLabel: 'Poses', icon: <Flower2 className="h-5 w-5" /> },
];

export const FitnessApp: React.FC = () => {
  const [store, setStore] = useState<FitnessStore>(() => createDefaultStore());
  const [hydrated, setHydrated] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [labInitialPose, setLabInitialPose] = useState<PoseId | undefined>(undefined);
  const [mamiExpressMode, setMamiExpressMode] = useState(false);

  const [timerSession, setTimerSession] = useState<{
    exercises: ExerciseItem[];
    startIndex: number;
    dateStr: string;
  } | null>(null);

  const [mamiFlowSession, setMamiFlowSession] = useState<{
    title: string;
    exercises: MamiExerciseItem[];
    startIndex: number;
    dateStr: string;
    isExpress: boolean;
  } | null>(null);

  useEffect(() => {
    const loaded = loadStore();
    setStore(loaded);
    setHydrated(true);
  }, []);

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

  const weekCtx = useMemo(() => computeWeekContext(store.settings), [store.settings]);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(() =>
    computeWeekContext(createDefaultStore().settings).todayDay
  );

  // Sync selectedDay when hydrating or when Simulate Date changes
  useEffect(() => {
    if (hydrated) {
      setSelectedDay(weekCtx.todayDay);
    }
  }, [hydrated, store.settings.simulatedDate]);

  const isMami = store.activeProfile === 'mami';
  const navItems = isMami ? MAMI_NAV_ITEMS : MY_NAV_ITEMS;

  // Ensure tracker tab can't remain active when switching to Mami
  useEffect(() => {
    if (isMami && activeTab === 'tracker') {
      setActiveTab('today');
    }
  }, [isMami, activeTab]);

  const handleSwitchProfile = useCallback((profile: ProfileId) => {
    setStore((prev) => ({ ...prev, activeProfile: profile }));
    setTimerSession(null);
    setMamiFlowSession(null);
    setActiveTab('today');
    setLabInitialPose(undefined);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('profile', profile);
        window.history.replaceState({}, '', url.toString());
      } catch {
        // ignore
      }
    }
  }, []);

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
        if (mode === null) delete nextOverrides[saturdayStr];
        else nextOverrides[saturdayStr] = mode;
        return {
          ...prev,
          settings: { ...prev.settings, saturdayOverrides: nextOverrides },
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

  // My Plan updaters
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
        const nextMinutes = Math.max(0, existing.minutesCompleted + (completed ? addMinutes : -addMinutes));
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
            setLogs: { ...existing.setLogs, [exerciseId]: nextSets },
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
              nutrition: { ...existing.nutrition, ...patch },
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    []
  );

  // Mami Plan updaters
  const handleToggleMamiExercise = useCallback((dateStr: string, exercise: MamiExerciseItem) => {
    setStore((prev) => {
      const existing = prev.mamiLogs[dateStr] ?? createEmptyMamiDayLog();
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
        mamiLogs: {
          ...prev.mamiLogs,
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

  const handleMarkMamiFromFlow = useCallback(
    (dateStr: string, exerciseId: string, completed: boolean, minutes = 0) => {
      setStore((prev) => {
        const existing = prev.mamiLogs[dateStr] ?? createEmptyMamiDayLog();
        const has = existing.completedExerciseIds.includes(exerciseId);
        if (has === completed) return prev;
        const nextIds = completed
          ? [...existing.completedExerciseIds, exerciseId]
          : existing.completedExerciseIds.filter((id) => id !== exerciseId);
        return {
          ...prev,
          mamiLogs: {
            ...prev.mamiLogs,
            [dateStr]: {
              ...existing,
              completedExerciseIds: nextIds,
              minutesCompleted: Math.max(0, existing.minutesCompleted + (completed ? minutes : -minutes)),
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
    },
    []
  );

  const handleFinishMamiSession = useCallback((dateStr: string, isExpress: boolean) => {
    if (!isExpress) return;
    setStore((prev) => {
      const existing = prev.mamiLogs[dateStr] ?? createEmptyMamiDayLog();
      return {
        ...prev,
        mamiLogs: {
          ...prev.mamiLogs,
          [dateStr]: {
            ...existing,
            expressCompleted: true,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  }, []);

  const handleAddWeighIn = useCallback((entry: WeighInEntry) => {
    setStore((prev) => ({
      ...prev,
      weighIns: [...prev.weighIns.filter((w) => w.date !== entry.date), entry].sort((a, b) =>
        a.date.localeCompare(b.date)
      ),
    }));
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
      progressionNotes: { ...prev.progressionNotes, [exercise]: note },
    }));
  }, []);

  const handleResetAll = useCallback(() => {
    const fresh = createDefaultStore();
    setStore(fresh);
    saveStore(fresh);
  }, []);

  const ProfileSwitcher = ({ compact = false }: { compact?: boolean }) => (
    <div
      className={`inline-flex rounded-xl border border-sand bg-surface p-0.5 ${
        compact ? 'text-[11px]' : 'w-full text-xs'
      }`}
      role="tablist"
      aria-label="Select profile"
    >
      <button
        type="button"
        role="tab"
        aria-selected={!isMami}
        onClick={() => handleSwitchProfile('me')}
        className={`rounded-lg font-semibold transition-all ${compact ? 'px-2.5 py-1' : 'flex-1 py-1.5'} ${
          !isMami ? 'bg-elevated text-accent shadow-xs' : 'text-muted hover:text-main'
        }`}
      >
        My Plan
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={isMami}
        onClick={() => handleSwitchProfile('mami')}
        className={`rounded-lg font-semibold transition-all ${compact ? 'px-2.5 py-1' : 'flex-1 py-1.5'} ${
          isMami ? 'bg-elevated text-success shadow-xs' : 'text-muted hover:text-main'
        }`}
      >
        Mami&apos;s Plan
      </button>
    </div>
  );

  const BrandMark = ({ size = 'md' }: { size?: 'sm' | 'md' }) => (
    <div
      className={`flex items-center justify-center border border-sand bg-app ${
        size === 'sm' ? 'h-8 w-8 rounded-xl' : 'h-10 w-10 rounded-2xl'
      }`}
    >
      <svg viewBox="0 0 192 192" className={size === 'sm' ? 'h-6 w-6' : 'h-8 w-8'} fill="none">
        <circle cx="116" cy="68" r="24" fill="var(--accent)" />
        <path d="M30 144 L78 78 L118 128 L138 104 L164 144 Z" fill="var(--text)" />
        <path d="M30 144 L86 108 L130 144 Z" fill="var(--success)" fillOpacity="0.92" />
        <line x1="30" y1="154" x2="162" y2="154" stroke="var(--text)" strokeWidth="7" strokeLinecap="round" />
      </svg>
    </div>
  );

  return (
    <div className="min-h-dvh bg-app text-main lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-sand lg:bg-elevated lg:p-5">
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <BrandMark />
            <div>
              <div className="text-base font-bold tracking-tight text-main">Amber Run</div>
              <div className="text-[11px] text-muted">
                {isMami ? 'Mat-Only Gentle Yoga' : 'Bandless 16-Week Plan'}
              </div>
            </div>
          </div>

          <ProfileSwitcher />

          <nav className="space-y-1" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? isMami
                        ? 'bg-success-soft text-success font-semibold'
                        : 'bg-accent-soft text-accent font-semibold'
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

        <div className="space-y-3 border-t border-sand pt-4">
          {!isMami && (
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
          )}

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

      {/* Main Content */}
      <div className="flex min-h-dvh flex-1 flex-col">
        {/* Mobile Top Bar with Profile Switcher */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-sand bg-elevated/95 px-3 py-2.5 backdrop-blur-sm lg:hidden">
          <div className="flex items-center gap-2">
            <BrandMark size="sm" />
            <span className="hidden text-sm font-bold tracking-tight text-main sm:inline">
              Amber Run
            </span>
          </div>

          <ProfileSwitcher compact />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: store.settings.theme === 'dark' ? 'light' : 'dark' })
              }
              aria-label="Toggle color theme"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-sand bg-surface text-main"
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
              className="flex h-8 w-8 items-center justify-center rounded-full border border-sand bg-surface text-main"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Simulated Date Banner (only visible when testing dates in Settings) */}
        {weekCtx.isSimulated && (
          <div className="flex items-center justify-between border-b border-warning/35 bg-warning-soft px-4 py-2 text-xs text-main lg:px-6">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <FlaskConical className="h-3.5 w-3.5 text-warning" />
              Simulating <strong>{weekCtx.todayStr}</strong>
              {!isMami && ` • Week ${weekCtx.programWeek} (${weekCtx.phase})`}
            </span>
            <button
              type="button"
              onClick={() => updateSettings({ simulatedDate: null })}
              className="font-semibold text-accent underline"
            >
              Reset to Today
            </button>
          </div>
        )}

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-5 pb-28 sm:px-6 lg:py-8 lg:pb-12">
          {/* ─── MAMI'S PLAN VIEWS ─── */}
          {isMami && activeTab === 'today' && (
            <MamiTodayView
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              weekCtx={weekCtx}
              mamiLogs={store.mamiLogs}
              expressMode={mamiExpressMode}
              onToggleExpress={() => setMamiExpressMode((v) => !v)}
              onToggleExercise={handleToggleMamiExercise}
              onStartFlow={(title, exercises, startIndex, dateStr, isExpress) =>
                setMamiFlowSession({ title, exercises, startIndex, dateStr, isExpress })
              }
              onInspectPose={(poseId) => {
                setLabInitialPose(poseId);
                setActiveTab('lab');
              }}
            />
          )}

          {isMami && activeTab === 'week' && (
            <MamiWeekView
              weekCtx={weekCtx}
              mamiLogs={store.mamiLogs}
              onSelectDay={(day) => {
                setMamiExpressMode(false);
                setSelectedDay(day);
                setActiveTab('today');
              }}
              onStartExpress={() => {
                setMamiExpressMode(true);
                setMamiFlowSession({
                  title: MAMI_EXPRESS_PLAN.title,
                  exercises: MAMI_EXPRESS_PLAN.exercises,
                  startIndex: 0,
                  dateStr: weekCtx.todayStr,
                  isExpress: true,
                });
              }}
            />
          )}

          {isMami && activeTab === 'lab' && (
            <MamiPoseGuide key={labInitialPose ?? 'mami-guide'} initialPoseId={labInitialPose} />
          )}

          {/* ─── MY PLAN VIEWS ─── */}
          {!isMami && activeTab === 'today' && (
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
              onOpenPoseInLab={(poseId) => {
                setLabInitialPose(poseId);
                setActiveTab('lab');
              }}
            />
          )}

          {!isMami && activeTab === 'week' && (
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

          {!isMami && activeTab === 'lab' && (
            <MannequinLab key={labInitialPose ?? 'lab'} initialPoseId={labInitialPose} />
          )}

          {!isMami && activeTab === 'tracker' && (
            <ProgressTracker
              store={store}
              weekCtx={weekCtx}
              onAddWeighIn={handleAddWeighIn}
              onDeleteWeighIn={handleDeleteWeighIn}
              onUpdateProgressionNote={handleUpdateProgressionNote}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation Bar (3 tabs for Mami's Plan, 4 tabs for My Plan) */}
        <nav
          aria-label="Mobile navigation"
          className="safe-bottom fixed right-0 bottom-0 left-0 z-30 border-t border-sand bg-elevated/95 px-2 pt-1.5 backdrop-blur-md lg:hidden"
        >
          <div
            className={`mx-auto grid max-w-lg gap-1 ${
              isMami ? 'grid-cols-3' : 'grid-cols-4'
            }`}
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-col items-center justify-center rounded-xl py-1.5 transition-colors ${
                    active
                      ? isMami
                        ? 'bg-success-soft/85 text-success'
                        : 'bg-accent-soft/80 text-accent'
                      : 'text-muted'
                  }`}
                >
                  {item.icon}
                  <span className="mt-0.5 text-[11px] font-semibold">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Settings & Simulate Date Modal */}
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

      {/* My Plan Fullscreen Multi-Mode Workout Timer */}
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
          onToggleAudio={() => updateSettings({ audioEnabled: !store.settings.audioEnabled })}
          onToggleVoice={() => updateSettings({ voiceCuesEnabled: !store.settings.voiceCuesEnabled })}
          onLogSet={(exerciseId, entry) => handleLogSet(timerSession.dateStr, exerciseId, entry)}
          onMarkComplete={(exerciseId, completed, addMinutes) =>
            handleMarkExerciseFromTimer(timerSession.dateStr, exerciseId, completed, addMinutes)
          }
          onClose={() => setTimerSession(null)}
        />
      )}

      {/* Mami's Plan Calm Guided Morning Flow Player */}
      {mamiFlowSession && (
        <MamiFlowPlayer
          title={mamiFlowSession.title}
          exercises={mamiFlowSession.exercises}
          initialIndex={mamiFlowSession.startIndex}
          completedIds={store.mamiLogs[mamiFlowSession.dateStr]?.completedExerciseIds ?? []}
          audioEnabled={store.settings.audioEnabled}
          voiceCuesEnabled={store.settings.voiceCuesEnabled}
          onToggleAudio={() => updateSettings({ audioEnabled: !store.settings.audioEnabled })}
          onToggleVoice={() => updateSettings({ voiceCuesEnabled: !store.settings.voiceCuesEnabled })}
          onMarkComplete={(exerciseId, completed, minutes) =>
            handleMarkMamiFromFlow(mamiFlowSession.dateStr, exerciseId, completed, minutes)
          }
          onFinishSession={() =>
            handleFinishMamiSession(mamiFlowSession.dateStr, mamiFlowSession.isExpress)
          }
          onClose={() => setMamiFlowSession(null)}
        />
      )}
    </div>
  );
};
