import React from 'react';
import { Calendar, Clock, CheckCircle2, ArrowRight, RefreshCw, AlertTriangle } from 'lucide-react';
import type {
  ComputedWeekContext,
  DayLog,
  DayOfWeek,
  SaturdayMode,
  TimeSlotOption,
} from '../types/fitness';
import { DAYS_ORDER, getMyDayPlan, getTimeSlotLabel } from '../data/myPlan';
import {
  formatShortDate,
  getDateForDayInWeek,
  getOrdinalLabel,
  toLocalDateString,
} from '../lib/dateEngine';

interface WeekViewProps {
  weekCtx: ComputedWeekContext;
  timeSlotOption: TimeSlotOption;
  logs: Record<string, DayLog>;
  onSelectDay: (day: DayOfWeek) => void;
  onFlipSaturday: (saturdayStr: string, nextMode: SaturdayMode) => void;
  onChangeTimeSlot: (option: TimeSlotOption) => void;
}

export const WeekView: React.FC<WeekViewProps> = ({
  weekCtx,
  timeSlotOption,
  logs,
  onSelectDay,
  onFlipSaturday,
  onChangeTimeSlot,
}) => {
  const sundayDate = getDateForDayInWeek(weekCtx.mondayDate, 'sunday');

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <section className="rounded-3xl border border-sand bg-elevated p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-1.5 flex items-center gap-2 text-xs font-medium text-muted">
              <Calendar className="h-3.5 w-3.5 text-accent" />
              <span>
                {formatShortDate(weekCtx.mondayDate)} – {formatShortDate(sundayDate)}
              </span>
              <span>•</span>
              <span className="font-semibold text-accent">
                Week {weekCtx.programWeek} ({weekCtx.phase})
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-main sm:text-2xl">
              Weekly Schedule
            </h1>
            <p className="mt-1 text-xs text-muted">
              {getOrdinalLabel(weekCtx.saturdayOrdinal)} Saturday of the month ({formatShortDate(weekCtx.saturdayDate)}) auto-detected as{' '}
              <strong className="text-main">
                {weekCtx.saturdayMode === 'off' ? 'Sat Off (Long Run Sat)' : 'Sat Work (45m Compact)'}
              </strong>
              {weekCtx.saturdayIsOverridden ? ' (custom override)' : ''}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onFlipSaturday(
                  weekCtx.saturdayStr,
                  weekCtx.saturdayMode === 'off' ? 'work' : 'off'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-sand bg-surface px-3.5 py-2 text-xs font-semibold text-main hover:border-accent hover:text-accent"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Flip to {weekCtx.saturdayMode === 'off' ? 'Sat Work' : 'Sat Off'}
            </button>

            <div className="inline-flex rounded-xl border border-sand bg-surface p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => onChangeTimeSlot('A')}
                className={`rounded-lg px-2.5 py-1.5 ${
                  timeSlotOption === 'A' ? 'bg-elevated text-accent shadow-xs' : 'text-muted'
                }`}
              >
                Option A (AM)
              </button>
              <button
                type="button"
                onClick={() => onChangeTimeSlot('B')}
                className={`rounded-lg px-2.5 py-1.5 ${
                  timeSlotOption === 'B' ? 'bg-elevated text-accent shadow-xs' : 'text-muted'
                }`}
              >
                Option B (Split)
              </button>
            </div>
          </div>
        </div>

        {weekCtx.isDeloadWeek && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-warning/40 bg-warning-soft/75 px-3.5 py-2.5 text-xs text-main">
            <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
            <span>
              <strong>Deload Week active:</strong> All displayed strength sets are halved automatically.
            </span>
          </div>
        )}
      </section>

      {/* Mon-Sun Grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {DAYS_ORDER.map((day) => {
          const dDate = getDateForDayInWeek(weekCtx.mondayDate, day);
          const dStr = toLocalDateString(dDate);
          const plan = getMyDayPlan(day, weekCtx.saturdayMode, weekCtx.extraLongRunMinutes);
          const log = logs[dStr];
          const done = log
            ? plan.exercises.filter((e) => log.completedExerciseIds.includes(e.id)).length
            : 0;
          const total = plan.exercises.length;
          const pct = total > 0 ? Math.round((done / total) * 100) : 0;
          const isToday = dStr === weekCtx.todayStr;
          const slot = getTimeSlotLabel(day, timeSlotOption, weekCtx.saturdayMode);

          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelectDay(day)}
              className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                isToday
                  ? 'border-accent bg-accent-soft/30 ring-1 ring-accent/20'
                  : 'border-sand bg-elevated hover:border-sand-strong'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-accent">
                      {plan.label}
                    </span>
                    <span className="text-xs text-muted">{formatShortDate(dDate)}</span>
                    {isToday && (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-white">
                        Today
                      </span>
                    )}
                  </div>
                  <span className="rounded-full border border-sand bg-surface px-2 py-0.5 text-[10px] font-semibold text-muted">
                    {plan.focusTag}
                  </span>
                </div>

                <h2 className="mt-2 text-base font-semibold tracking-tight text-main">
                  {plan.title}
                </h2>
                <p className="mt-0.5 text-xs text-muted">{plan.subtitle}</p>
              </div>

              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 text-accent" />
                    {slot}
                  </span>
                  <span className="font-medium tabular-nums">~{plan.totalMinutes} min</span>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface">
                    <div
                      className={`h-full rounded-full transition-all ${
                        pct === 100 ? 'bg-success' : 'bg-accent'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-main tabular-nums">
                    {pct === 100 && <CheckCircle2 className="h-3.5 w-3.5 text-success" />}
                    {done}/{total}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Alternate-Saturday explanation card */}
      <div className="rounded-2xl border border-sand bg-surface/65 p-4 text-xs leading-relaxed text-muted">
        <strong className="text-main">How Alternate-Saturday Detection works:</strong>{' '}
        Each week computes the Saturday calendar ordinal (<code className="rounded bg-elevated px-1 py-0.5 text-[11px]">Math.ceil(date / 7)</code>).{' '}
        <strong className="text-main">1st &amp; 3rd</strong> Saturdays trigger <em>Sat Off</em> (Long Run Saturday + Recovery Sunday).{' '}
        <strong className="text-main">2nd, 4th &amp; 5th</strong> Saturdays default to <em>Sat Work</em> (45m compact Saturday before 9–5 work + Long Run shifted to Sunday). Use &ldquo;Flip&rdquo; anytime for holidays or swaps.
      </div>
    </div>
  );
};
