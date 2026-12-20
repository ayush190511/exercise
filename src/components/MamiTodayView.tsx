import React, { useMemo } from 'react';
import {
  Play,
  Check,
  Clock,
  Sparkles,
  Sunrise,
  Heart,
  Flower2,
  ChevronRight,
} from 'lucide-react';
import type {
  ComputedWeekContext,
  DayOfWeek,
  MamiDayLog,
  MamiExerciseItem,
  MamiSection,
  PoseId,
} from '../types/fitness';
import { DAYS_ORDER, DAY_META } from '../data/myPlan';
import { MAMI_EXPRESS_PLAN, getMamiDayPlan } from '../data/mamiPlan';
import { formatShortDate, getDateForDayInWeek, toLocalDateString } from '../lib/dateEngine';
import { createEmptyMamiDayLog, computeMamiStreak } from '../lib/storage';
import { MannequinGuide } from './MannequinGuide';

interface MamiTodayViewProps {
  selectedDay: DayOfWeek;
  onSelectDay: (day: DayOfWeek) => void;
  weekCtx: ComputedWeekContext;
  mamiLogs: Record<string, MamiDayLog>;
  expressMode: boolean;
  onToggleExpress: () => void;
  onToggleExercise: (dateStr: string, exercise: MamiExerciseItem) => void;
  onStartFlow: (title: string, exercises: MamiExerciseItem[], startIndex: number, dateStr: string, isExpress: boolean) => void;
  onInspectPose: (poseId: PoseId) => void;
}

const SECTIONS: { key: MamiSection; label: string; icon: React.ReactNode }[] = [
  { key: 'wakeup', label: 'Wake-Up & Mobility', icon: <Sunrise className="h-4.5 w-4.5 text-success" /> },
  { key: 'strength', label: 'Light Mat Strength', icon: <Heart className="h-4.5 w-4.5 text-accent" /> },
  { key: 'yoga', label: 'Yoga & Stretching', icon: <Flower2 className="h-4.5 w-4.5 text-success" /> },
];

export const MamiTodayView: React.FC<MamiTodayViewProps> = ({
  selectedDay,
  onSelectDay,
  weekCtx,
  mamiLogs,
  expressMode,
  onToggleExpress,
  onToggleExercise,
  onStartFlow,
  onInspectPose,
}) => {
  const basePlan = useMemo(() => getMamiDayPlan(selectedDay), [selectedDay]);
  const plan = expressMode ? MAMI_EXPRESS_PLAN : basePlan;

  const selectedDate = useMemo(
    () => getDateForDayInWeek(weekCtx.mondayDate, selectedDay),
    [weekCtx.mondayDate, selectedDay]
  );
  const selectedDateStr = toLocalDateString(selectedDate);
  const dayLog = mamiLogs[selectedDateStr] ?? createEmptyMamiDayLog();

  const completedCount = plan.exercises.filter((e) =>
    dayLog.completedExerciseIds.includes(e.id)
  ).length;
  const totalCount = plan.exercises.length;
  const streak = useMemo(
    () => computeMamiStreak(mamiLogs, weekCtx.todayStr),
    [mamiLogs, weekCtx.todayStr]
  );

  const grouped = useMemo(() => {
    return SECTIONS.map((s) => ({
      ...s,
      items: plan.exercises
        .map((exercise, globalIdx) => ({ exercise, globalIdx }))
        .filter((x) => x.exercise.section === s.key),
    })).filter((g) => g.items.length > 0);
  }, [plan.exercises]);

  return (
    <div className="space-y-5">
      {/* Horizontal Mon–Sun Day Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {DAYS_ORDER.map((day) => {
          const dDate = getDateForDayInWeek(weekCtx.mondayDate, day);
          const dStr = toLocalDateString(dDate);
          const dPlan = getMamiDayPlan(day);
          const dLog = mamiLogs[dStr];
          const dDone = dLog
            ? dPlan.exercises.filter((e) => dLog.completedExerciseIds.includes(e.id)).length
            : 0;
          const allDone =
            Boolean(dLog?.expressCompleted) ||
            (dPlan.exercises.length > 0 && dDone === dPlan.exercises.length);
          const active = day === selectedDay && !expressMode;
          const isToday = day === weekCtx.todayDay;

          return (
            <button
              key={day}
              type="button"
              onClick={() => {
                if (expressMode) onToggleExpress();
                onSelectDay(day);
              }}
              className={`flex min-w-[56px] flex-1 flex-col items-center rounded-2xl border px-2 py-2.5 transition-all ${
                active
                  ? 'border-success bg-success text-white shadow-xs'
                  : isToday
                    ? 'border-success/50 bg-success-soft/65 text-main'
                    : 'border-sand bg-elevated text-main hover:border-sand-strong'
              }`}
            >
              <span className="text-[11px] font-semibold uppercase tracking-wide opacity-85">
                {DAY_META[day].short}
              </span>
              <span className="mt-0.5 text-base font-bold tabular-nums">{dDate.getDate()}</span>
              <span
                className={`mt-1 h-1.5 w-1.5 rounded-full ${
                  active
                    ? allDone
                      ? 'bg-white'
                      : 'bg-white/35'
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

      {/* Prominent 1-Tap "Only have 10 mins?" Toggle */}
      <button
        type="button"
        onClick={onToggleExpress}
        className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left transition-all ${
          expressMode
            ? 'border-accent bg-accent-soft text-main shadow-xs'
            : 'border-sand bg-elevated text-main hover:border-accent/60'
        }`}
      >
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              expressMode ? 'bg-accent text-white' : 'bg-accent-soft text-accent'
            }`}
          >
            <Clock className="h-5 w-5" />
          </span>
          <div>
            <div className="text-base font-bold tracking-tight">
              {expressMode ? 'Showing 10-Minute Express Flow' : 'Only have 10 mins?'}
            </div>
            <div className="text-xs text-muted sm:text-sm">
              {expressMode
                ? `Tap to return to ${basePlan.label}'s ${basePlan.totalMinutes}-min routine`
                : 'Switch to a calm 6-pose mat-only express flow'}
            </div>
          </div>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            expressMode ? 'bg-accent text-white' : 'bg-surface text-main border border-sand'
          }`}
        >
          {expressMode ? 'Active' : 'Use 10m'}
        </span>
      </button>

      {/* Calm Hero Session Card */}
      <section className="rounded-3xl border border-sand bg-elevated p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-success-soft px-3 py-1 text-xs font-semibold text-success">
                100% Mat-Only • {plan.totalMinutes} min
              </span>
              <span className="rounded-full border border-sand bg-surface px-3 py-1 text-xs font-medium text-muted">
                {selectedDateStr === weekCtx.todayStr ? 'Today' : formatShortDate(selectedDate)}
              </span>
              {streak > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
                  <Sparkles className="h-3.5 w-3.5" /> {streak} day gentle streak
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-main sm:text-3xl">
              {plan.title}
            </h1>
            <p className="mt-1.5 text-base text-muted">{plan.subtitle}</p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => {
              const firstIncomplete = plan.exercises.findIndex(
                (e) => !dayLog.completedExerciseIds.includes(e.id)
              );
              onStartFlow(
                plan.title,
                plan.exercises,
                firstIncomplete >= 0 ? firstIncomplete : 0,
                selectedDateStr,
                expressMode
              );
            }}
            className="inline-flex flex-1 items-center justify-center gap-2.5 rounded-2xl bg-success px-6 py-4 text-base font-semibold text-white shadow-xs transition-opacity hover:opacity-95 sm:flex-none sm:min-w-[270px]"
          >
            <Play className="h-5 w-5 fill-current" />
            {completedCount > 0 && completedCount < totalCount
              ? 'Resume Guided Flow'
              : 'Start Guided Morning Flow'}
          </button>

          <div className="text-sm font-medium text-muted tabular-nums">
            {completedCount} of {totalCount} done
          </div>
        </div>
      </section>

      {plan.recoveryNote && (
        <div className="flex items-center gap-3 rounded-2xl border border-success/35 bg-success-soft/60 px-4 py-3.5 text-sm text-main">
          <Sparkles className="h-5 w-5 shrink-0 text-success" />
          <span>{plan.recoveryNote}</span>
        </div>
      )}

      {/* Sections */}
      <div className="space-y-5">
        {grouped.map((group) => (
          <section key={group.key} className="space-y-2.5">
            <div className="flex items-center gap-2 px-1">
              {group.icon}
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
                {group.label}
              </h2>
            </div>

            <div className="space-y-3">
              {group.items.map(({ exercise, globalIdx }) => {
                const done = dayLog.completedExerciseIds.includes(exercise.id);
                return (
                  <article
                    key={exercise.id}
                    className={`flex items-center gap-3.5 rounded-2xl border p-3.5 transition-colors sm:p-4 ${
                      done
                        ? 'border-success/50 bg-success-soft/40'
                        : 'border-sand bg-elevated hover:border-sand-strong'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleExercise(selectedDateStr, exercise)}
                      aria-label={done ? `Uncheck ${exercise.name}` : `Complete ${exercise.name}`}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        done
                          ? 'border-success bg-success text-white'
                          : 'border-sand-strong bg-surface text-transparent hover:border-success'
                      }`}
                    >
                      <Check className="h-5 w-5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onInspectPose(exercise.poseId)}
                      className="hidden w-24 shrink-0 overflow-hidden rounded-xl sm:block"
                      title={`View ${exercise.name} pose guide`}
                    >
                      <MannequinGuide poseId={exercise.poseId} calmMode size="sm" />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onStartFlow(plan.title, plan.exercises, globalIdx, selectedDateStr, expressMode)
                      }
                      className="min-w-0 flex-1 text-left"
                    >
                      <h3
                        className={`text-base font-semibold tracking-tight sm:text-lg ${
                          done ? 'text-success line-through decoration-success/40' : 'text-main'
                        }`}
                      >
                        {exercise.name}
                      </h3>
                      <p className="mt-0.5 text-sm text-muted">{exercise.prescription}</p>
                      {exercise.note && (
                        <p className="mt-1 text-xs leading-relaxed text-muted/90">{exercise.note}</p>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onStartFlow(plan.title, plan.exercises, globalIdx, selectedDateStr, expressMode)
                      }
                      aria-label={`Open ${exercise.name}`}
                      className="flex h-11 shrink-0 items-center gap-1 rounded-xl border border-sand bg-surface px-3.5 text-sm font-semibold text-main hover:border-success hover:bg-success-soft hover:text-success"
                    >
                      <Play className="h-4 w-4" />
                      <ChevronRight className="h-4 w-4 sm:hidden" />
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
