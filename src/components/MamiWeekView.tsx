import React from 'react';
import { Calendar, CheckCircle2, Clock, ArrowRight } from 'lucide-react';
import type { ComputedWeekContext, DayOfWeek, MamiDayLog } from '../types/fitness';
import { DAYS_ORDER } from '../data/myPlan';
import { MAMI_EXPRESS_PLAN, getMamiDayPlan } from '../data/mamiPlan';
import { formatShortDate, getDateForDayInWeek, toLocalDateString } from '../lib/dateEngine';

interface MamiWeekViewProps {
  weekCtx: ComputedWeekContext;
  mamiLogs: Record<string, MamiDayLog>;
  onSelectDay: (day: DayOfWeek) => void;
  onStartExpress: () => void;
}

export const MamiWeekView: React.FC<MamiWeekViewProps> = ({
  weekCtx,
  mamiLogs,
  onSelectDay,
  onStartExpress,
}) => {
  const sundayDate = getDateForDayInWeek(weekCtx.mondayDate, 'sunday');

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-sand bg-elevated p-5 sm:p-6">
        <div className="mb-1.5 flex items-center gap-2 text-xs font-medium text-muted">
          <Calendar className="h-4 w-4 text-success" />
          <span>
            {formatShortDate(weekCtx.mondayDate)} – {formatShortDate(sundayDate)}
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-main sm:text-3xl">
          Weekly Mat Schedule
        </h1>
        <p className="mt-1 text-base text-muted">
          15–18 gentle minutes every morning on a single yoga mat. Zero equipment needed.
        </p>

        <button
          type="button"
          onClick={onStartExpress}
          className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-accent bg-accent-soft px-4 py-2.5 text-sm font-semibold text-accent"
        >
          <Clock className="h-4 w-4" />
          {MAMI_EXPRESS_PLAN.title} (10m)
        </button>
      </section>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {DAYS_ORDER.map((day) => {
          const dDate = getDateForDayInWeek(weekCtx.mondayDate, day);
          const dStr = toLocalDateString(dDate);
          const plan = getMamiDayPlan(day);
          const log = mamiLogs[dStr];
          const done = log
            ? plan.exercises.filter((e) => log.completedExerciseIds.includes(e.id)).length
            : 0;
          const total = plan.exercises.length;
          const completedAll = Boolean(log?.expressCompleted) || done === total;
          const isToday = dStr === weekCtx.todayStr;

          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelectDay(day)}
              className={`group flex flex-col justify-between rounded-2xl border p-5 text-left transition-all ${
                isToday
                  ? 'border-success bg-success-soft/35 ring-1 ring-success/20'
                  : 'border-sand bg-elevated hover:border-sand-strong'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold uppercase tracking-wide text-success">
                      {plan.label}
                    </span>
                    <span className="text-xs text-muted">{formatShortDate(dDate)}</span>
                    {isToday && (
                      <span className="rounded-full bg-success px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        Today
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-medium text-muted tabular-nums">
                    ~{plan.totalMinutes} min
                  </span>
                </div>

                <h2 className="mt-2 text-lg font-semibold tracking-tight text-main">
                  {plan.title}
                </h2>
                <p className="mt-0.5 text-sm text-muted">{plan.subtitle}</p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-sand/60 pt-3 text-sm">
                <span className="inline-flex items-center gap-1.5 font-medium text-main tabular-nums">
                  {completedAll && <CheckCircle2 className="h-4.5 w-4.5 text-success" />}
                  {completedAll
                    ? log?.expressCompleted && done < total
                      ? 'Express completed'
                      : 'Completed'
                    : `${done} of ${total} poses`}
                </span>
                <ArrowRight className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-success" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
