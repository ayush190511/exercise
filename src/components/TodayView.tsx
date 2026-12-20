import React, { useMemo } from 'react';
import {
  Play,
  Check,
  Clock,
  Footprints,
  Dumbbell,
  Flower2,
  AlertTriangle,
  Sparkles,
  ChevronRight,
  CalendarClock,
} from 'lucide-react';
import type {
  ComputedWeekContext,
  DayLog,
  DayOfWeek,
  ExerciseCategory,
  ExerciseItem,
  SaturdayMode,
  TimeSlotOption,
} from '../types/fitness';
import { DAYS_ORDER, DAY_META, getMyDayPlan, getTimeSlotLabel } from '../data/myPlan';
import {
  getDateForDayInWeek,
  getEffectiveSets,
  getOrdinalLabel,
  toLocalDateString,
  formatShortDate,
} from '../lib/dateEngine';
import { MannequinGuide } from './MannequinGuide';
import { NutritionBar } from './NutritionBar';
import { createEmptyDayLog } from '../lib/storage';

interface TodayViewProps {
  selectedDay: DayOfWeek;
  onSelectDay: (day: DayOfWeek) => void;
  weekCtx: ComputedWeekContext;
  timeSlotOption: TimeSlotOption;
  logs: Record<string, DayLog>;
  waterGoalMl: number;
  onToggleExercise: (dateStr: string, exercise: ExerciseItem) => void;
  onUpdateNutrition: (dateStr: string, patch: Partial<DayLog['nutrition']>) => void;
  onOpenTimer: (exercises: ExerciseItem[], startIndex: number, dateStr: string) => void;
  onFlipSaturday: (saturdayStr: string, nextMode: SaturdayMode) => void;
  onOpenPoseInLab: (poseId: ExerciseItem['poseId']) => void;
}

const SECTION_META: { key: ExerciseCategory; label: string; icon: React.ReactNode }[] = [
  { key: 'run', label: 'Run / Cardio', icon: <Footprints className="h-4 w-4 text-accent" /> },
  { key: 'strength', label: 'Strength (3-2-1 Tempo)', icon: <Dumbbell className="h-4 w-4 text-accent" /> },
  { key: 'yoga', label: 'Flexibility & Deep Yoga', icon: <Flower2 className="h-4 w-4 text-accent" /> },
];

export const TodayView: React.FC<TodayViewProps> = ({
  selectedDay,
  onSelectDay,
  weekCtx,
  timeSlotOption,
  logs,
  waterGoalMl,
  onToggleExercise,
  onUpdateNutrition,
  onOpenTimer,
  onFlipSaturday,
  onOpenPoseInLab,
}) => {
  const plan = useMemo(
    () => getMyDayPlan(selectedDay, weekCtx.saturdayMode, weekCtx.extraLongRunMinutes),
    [selectedDay, weekCtx.saturdayMode, weekCtx.extraLongRunMinutes]
  );

  const selectedDate = useMemo(
    () => getDateForDayInWeek(weekCtx.mondayDate, selectedDay),
    [weekCtx.mondayDate, selectedDay]
  );
  const selectedDateStr = toLocalDateString(selectedDate);
  const dayLog = logs[selectedDateStr] ?? createEmptyDayLog();
  const isActuallyToday = selectedDateStr === weekCtx.todayStr;

  const completedCount = plan.exercises.filter((e) =>
    dayLog.completedExerciseIds.includes(e.id)
  ).length;
  const totalCount = plan.exercises.length;
  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const timeSlotLabel = getTimeSlotLabel(selectedDay, timeSlotOption, weekCtx.saturdayMode);

  const grouped = useMemo(() => {
    return SECTION_META.map((sec) => ({
      ...sec,
      items: plan.exercises
        .map((exercise, globalIdx) => ({ exercise, globalIdx }))
        .filter((x) => x.exercise.category === sec.key),
    })).filter((g) => g.items.length > 0);
  }, [plan.exercises]);

  const formatPrescription = (ex: ExerciseItem) => {
    if (ex.category === 'strength' && weekCtx.isDeloadWeek && ex.sets) {
      const eff = getEffectiveSets(ex, true);
      if (eff && eff < ex.sets) {
        return `${eff} × ${ex.repsLabel ?? ''} (deload, was ${ex.sets} sets) • ${ex.restSeconds ?? 60}s rest`;
      }
    }
    return ex.prescription;
  };

  return (
    <div className="space-y-5">
      {/* Quick Day-Switcher Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {DAYS_ORDER.map((day) => {
          const dDate = getDateForDayInWeek(weekCtx.mondayDate, day);
          const dStr = toLocalDateString(dDate);
          const dLog = logs[dStr];
          const dPlan = getMyDayPlan(day, weekCtx.saturdayMode, weekCtx.extraLongRunMinutes);
          const dDone = dLog
            ? dPlan.exercises.filter((e) => dLog.completedExerciseIds.includes(e.id)).length
            : 0;
          const allDone = dPlan.exercises.length > 0 && dDone === dPlan.exercises.length;
          const active = day === selectedDay;
          const isToday = day === weekCtx.todayDay;

          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelectDay(day)}
              className={`flex min-w-[54px] flex-1 flex-col items-center rounded-2xl border px-2 py-2 transition-all ${
                active
                  ? 'border-accent bg-accent text-white shadow-xs'
                  : isToday
                    ? 'border-accent/50 bg-accent-soft/60 text-main'
                    : 'border-sand bg-elevated text-main hover:border-sand-strong'
              }`}
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider opacity-85">
                {DAY_META[day].short}
              </span>
              <span className="mt-0.5 text-sm font-bold tabular-nums">{dDate.getDate()}</span>
              <span
                className={`mt-1 h-1.5 w-1.5 rounded-full ${
                  active
                    ? allDone
                      ? 'bg-white'
                      : dDone > 0
                        ? 'bg-white/75'
                        : 'bg-white/30'
                    : allDone
                      ? 'bg-success'
                      : dDone > 0
                        ? 'bg-accent'
                        : 'bg-sand'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Deload Week Banner */}
      {weekCtx.isDeloadWeek && (
        <div className="flex items-start gap-3 rounded-2xl border border-warning/40 bg-warning-soft/80 px-4 py-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <div className="text-xs leading-relaxed text-main">
            <strong className="font-semibold">Week {weekCtx.programWeek} — Deload Week:</strong>{' '}
            Strength sets are automatically halved to let joints, tendons, and central nervous system absorb your gains. Keep runs relaxed and crisp.
          </div>
        </div>
      )}

      {/* Hero Routine Card */}
      <section className="rounded-3xl border border-sand bg-elevated p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                Week {weekCtx.programWeek} • {weekCtx.phase}
              </span>
              <span className="rounded-full border border-sand bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted">
                {isActuallyToday ? 'Today' : formatShortDate(selectedDate)}
              </span>
              {(selectedDay === 'saturday' || selectedDay === 'sunday') && (
                <button
                  type="button"
                  onClick={() =>
                    onFlipSaturday(
                      weekCtx.saturdayStr,
                      weekCtx.saturdayMode === 'off' ? 'work' : 'off'
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-sand-strong bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-main hover:border-accent hover:text-accent"
                  title="Tap to swap this week between Sat Off and Sat Work"
                >
                  {getOrdinalLabel(weekCtx.saturdayOrdinal)} Sat:{' '}
                  {weekCtx.saturdayMode === 'off' ? 'Sat Off' : 'Sat Work'} ⇄
                </button>
              )}
            </div>

            <h1 className="text-xl font-bold tracking-tight text-main sm:text-2xl">
              {plan.title}
            </h1>
            <p className="mt-1 text-sm text-muted">{plan.subtitle}</p>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5 text-accent" />
                {timeSlotLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-accent" />
                ~{plan.totalMinutes} min total
              </span>
            </div>
          </div>

          <div className="flex w-full items-center gap-3 sm:w-auto sm:flex-col sm:items-end">
            <button
              type="button"
              onClick={() => {
                const firstIncomplete = plan.exercises.findIndex(
                  (e) => !dayLog.completedExerciseIds.includes(e.id)
                );
                onOpenTimer(plan.exercises, firstIncomplete >= 0 ? firstIncomplete : 0, selectedDateStr);
              }}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-3 text-sm font-semibold text-white shadow-xs transition-opacity hover:opacity-95 sm:flex-none"
            >
              <Play className="h-4 w-4 fill-current" />
              {completedCount > 0 && completedCount < totalCount
                ? 'Resume Workout'
                : completedCount === totalCount
                  ? 'Replay Session'
                  : 'Start Workout'}
            </button>
            <div className="text-right text-xs font-medium text-muted tabular-nums">
              {completedCount}/{totalCount} done ({completionPct}%)
            </div>
          </div>
        </div>

        {/* Completion progress bar */}
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-surface">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              completionPct === 100 ? 'bg-success' : 'bg-accent'
            }`}
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </section>

      {/* Daily Nutrition & Recovery Bar */}
      <NutritionBar
        log={dayLog}
        waterGoalMl={waterGoalMl}
        onUpdateNutrition={(patch) => onUpdateNutrition(selectedDateStr, patch)}
      />

      {/* Exercise Sections */}
      <div className="space-y-4">
        {plan.isRecoveryDay && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-success/35 bg-success-soft/60 px-4 py-3 text-xs text-main">
            <Sparkles className="h-4 w-4 shrink-0 text-success" />
            <span>
              <strong>No strength work today.</strong> Dedicated tendon &amp; muscle remodeling day — enjoy your brisk walk and long yoga holds.
            </span>
          </div>
        )}

        {grouped.map((group) => (
          <section key={group.key} className="space-y-2.5">
            <div className="flex items-center gap-2 px-1">
              {group.icon}
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                {group.label}
              </h2>
            </div>

            <div className="space-y-2.5">
              {group.items.map(({ exercise, globalIdx }) => {
                const done = dayLog.completedExerciseIds.includes(exercise.id);
                const loggedSets = dayLog.setLogs[exercise.id] ?? [];

                return (
                  <article
                    key={exercise.id}
                    className={`group flex items-center gap-3 rounded-2xl border p-3 transition-colors sm:p-3.5 ${
                      done
                        ? 'border-success/50 bg-success-soft/35'
                        : 'border-sand bg-elevated hover:border-sand-strong'
                    }`}
                  >
                    {/* Check-in Toggle */}
                    <button
                      type="button"
                      onClick={() => onToggleExercise(selectedDateStr, exercise)}
                      aria-label={done ? `Mark ${exercise.name} incomplete` : `Mark ${exercise.name} complete`}
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        done
                          ? 'border-success bg-success text-white'
                          : 'border-sand-strong bg-surface text-transparent hover:border-accent'
                      }`}
                    >
                      <Check className="h-4 w-4" />
                    </button>

                    {/* Mini Animated SVG Mannequin Thumbnail */}
                    <button
                      type="button"
                      onClick={() => onOpenPoseInLab(exercise.poseId)}
                      className="hidden w-24 shrink-0 overflow-hidden rounded-xl transition-transform hover:scale-[1.02] sm:block"
                      title={`Inspect ${exercise.name} in Mannequin Lab`}
                    >
                      <MannequinGuide poseId={exercise.poseId} calmMode={exercise.category === 'yoga'} size="sm" />
                    </button>

                    {/* Details */}
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onOpenTimer(plan.exercises, globalIdx, selectedDateStr)}
                        className="text-left w-full"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <h3
                            className={`text-sm font-semibold tracking-tight sm:text-[15px] ${
                              done ? 'text-success line-through decoration-success/40' : 'text-main'
                            }`}
                          >
                            {exercise.name}
                          </h3>
                          {exercise.isIntervalRun && (
                            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                              Interval Timer
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                          {formatPrescription(exercise)}
                        </p>
                      </button>

                      {exercise.note && (
                        <p className="mt-1 text-[11px] leading-snug text-muted/90">
                          {exercise.note}
                        </p>
                      )}

                      {loggedSets.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {loggedSets.map((s) => (
                            <span
                              key={s.setNumber}
                              className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-medium text-main tabular-nums border border-sand"
                            >
                              S{s.setNumber}: {s.value}
                              {s.unit === 'sec' ? 's' : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Launch Timer Button */}
                    <button
                      type="button"
                      onClick={() => onOpenTimer(plan.exercises, globalIdx, selectedDateStr)}
                      aria-label={`Launch timer for ${exercise.name}`}
                      className="flex h-10 shrink-0 items-center gap-1 rounded-xl border border-sand bg-surface px-3 text-xs font-semibold text-main transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Timer</span>
                      <ChevronRight className="h-3.5 w-3.5 sm:hidden" />
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
