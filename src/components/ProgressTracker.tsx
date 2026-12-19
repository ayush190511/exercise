import React, { useMemo, useState } from 'react';
import {
  Scale,
  TrendingDown,
  Flame,
  Target,
  Clock,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Download,
  Award,
} from 'lucide-react';
import type { ComputedWeekContext, FitnessStore, WeighInEntry } from '../types/fitness';
import { PROGRESSION_RULES } from '../data/schedule';
import {
  diffInDays,
  parseLocalDate,
  targetWeightForWeek,
  formatShortDate,
} from '../lib/dateEngine';
import { computeCurrentStreak, computeWeeklyMinutes, exportStoreJson } from '../lib/storage';

interface ProgressTrackerProps {
  store: FitnessStore;
  weekCtx: ComputedWeekContext;
  onAddWeighIn: (entry: WeighInEntry) => void;
  onDeleteWeighIn: (date: string) => void;
  onUpdateProgressionNote: (exercise: string, note: string) => void;
}

export const ProgressTracker: React.FC<ProgressTrackerProps> = ({
  store,
  weekCtx,
  onAddWeighIn,
  onDeleteWeighIn,
  onUpdateProgressionNote,
}) => {
  const { settings, logs, weighIns, progressionNotes } = store;
  const startKg = settings.targetStartWeightKg;
  const endKg = settings.targetEndWeightKg;

  const [weightInput, setWeightInput] = useState<string>(() => {
    const latest = [...weighIns].sort((a, b) => a.date.localeCompare(b.date)).pop();
    return latest ? latest.weightKg.toFixed(1) : startKg.toFixed(1);
  });
  const [dateInput, setDateInput] = useState<string>(weekCtx.todayStr);
  const [noteInput, setNoteInput] = useState<string>('');
  const [showProgressions, setShowProgressions] = useState<boolean>(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const sortedWeighIns = useMemo(
    () => [...weighIns].sort((a, b) => a.date.localeCompare(b.date)),
    [weighIns]
  );

  const latestWeight = sortedWeighIns[sortedWeighIns.length - 1]?.weightKg ?? startKg;
  const totalLost = Math.max(0, startKg - latestWeight);
  const goalSpan = Math.max(0.1, startKg - endKg);
  const goalPct = Math.min(100, Math.max(0, Math.round(((startKg - latestWeight) / goalSpan) * 100)));
  const currentStreak = useMemo(
    () => computeCurrentStreak(logs, weekCtx.todayStr),
    [logs, weekCtx.todayStr]
  );
  const weeklyMinutes = useMemo(
    () => computeWeeklyMinutes(logs, weekCtx.mondayDate),
    [logs, weekCtx.mondayDate]
  );

  // Chart dimensions
  const W = 680;
  const H = 260;
  const padL = 44;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const allWeights = [
    startKg,
    endKg,
    ...sortedWeighIns.map((w) => w.weightKg),
  ];
  const minY = Math.floor((Math.min(...allWeights) - 1) * 2) / 2;
  const maxY = Math.ceil((Math.max(...allWeights) + 0.5) * 2) / 2;
  const spanY = Math.max(2, maxY - minY);

  const xForWeek = (wk: number) => padL + (Math.max(0, Math.min(16, wk)) / 16) * plotW;
  const yForKg = (kg: number) => padT + ((maxY - kg) / spanY) * plotH;

  const startDateObj = parseLocalDate(settings.programStartDate);

  const actualPoints = useMemo(() => {
    return sortedWeighIns.map((entry) => {
      const days = diffInDays(parseLocalDate(entry.date), startDateObj);
      const wk = Math.max(0, Math.min(16, days / 7));
      return {
        ...entry,
        week: wk,
        x: xForWeek(wk),
        y: yForKg(entry.weightKg),
      };
    });
  }, [sortedWeighIns, startDateObj, minY, maxY]);

  const targetPolyline = useMemo(() => {
    return Array.from({ length: 17 }, (_, wk) => {
      const tKg = targetWeightForWeek(wk, startKg, endKg);
      return `${xForWeek(wk)},${yForKg(tKg)}`;
    }).join(' ');
  }, [startKg, endKg, minY, maxY]);

  const actualPolyline = actualPoints.map((pt) => `${pt.x},${pt.y}`).join(' ');

  const yTicks = useMemo(() => {
    const steps = 4;
    return Array.from({ length: steps + 1 }, (_, i) => {
      const kg = minY + ((maxY - minY) * i) / steps;
      return { kg: Math.round(kg * 10) / 10, y: yForKg(kg) };
    });
  }, [minY, maxY]);

  const handleSubmitWeighIn = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const val = parseFloat(weightInput);
    if (Number.isNaN(val) || val < 30 || val > 250 || !dateInput) return;
    onAddWeighIn({
      date: dateInput,
      weightKg: Math.round(val * 10) / 10,
      note: noteInput.trim() || undefined,
    });
    setNoteInput('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
            Week {weekCtx.programWeek} of 16 • {weekCtx.phase} Phase
          </span>
          <h1 className="mt-1.5 text-xl font-bold tracking-tight text-main sm:text-2xl">
            16-Week Tracker
          </h1>
          <p className="text-sm text-muted">
            Target trajectory: {startKg.toFixed(1)} kg → {endKg.toFixed(1)} kg (~0.56 kg/week).
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportStoreJson(store)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-sand bg-elevated px-3.5 py-2 text-xs font-semibold text-main hover:border-accent hover:text-accent"
        >
          <Download className="h-3.5 w-3.5" />
          Backup JSON
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-sand bg-elevated p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
            <Scale className="h-3.5 w-3.5 text-accent" /> Latest Weight
          </div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-main tabular-nums">
            {latestWeight.toFixed(1)} <span className="text-xs font-medium text-muted">kg</span>
          </div>
        </div>

        <div className="rounded-2xl border border-sand bg-elevated p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
            <TrendingDown className="h-3.5 w-3.5 text-success" /> Total Lost
          </div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-success tabular-nums">
            {totalLost.toFixed(1)} <span className="text-xs font-medium opacity-75">kg</span>
          </div>
        </div>

        <div className="rounded-2xl border border-sand bg-elevated p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
            <Target className="h-3.5 w-3.5 text-accent" /> Goal Progress
          </div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-main tabular-nums">
            {goalPct}%
          </div>
        </div>

        <div className="rounded-2xl border border-sand bg-elevated p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
            <Flame className="h-3.5 w-3.5 text-accent" /> Current Streak
          </div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-main tabular-nums">
            {currentStreak} <span className="text-xs font-medium text-muted">days</span>
          </div>
        </div>

        <div className="col-span-2 rounded-2xl border border-sand bg-elevated p-3.5 lg:col-span-1">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
            <Clock className="h-3.5 w-3.5 text-accent" /> Weekly Minutes
          </div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight text-main tabular-nums">
            {weeklyMinutes} <span className="text-xs font-medium text-muted">min</span>
          </div>
        </div>
      </div>

      {/* 16-Week SVG Line Chart */}
      <section className="rounded-3xl border border-sand bg-elevated p-4 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-main">Weight Trajectory (16 Weeks)</h2>
            <p className="text-xs text-muted">Sunday weigh-in trend vs planned linear descent</p>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-medium">
            <span className="inline-flex items-center gap-1.5 text-muted">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-[var(--border-strong)]" />
              Target
            </span>
            <span className="inline-flex items-center gap-1.5 text-main">
              <span className="h-2.5 w-2.5 rounded-full bg-accent" />
              Actual
            </span>
          </div>
        </div>

        <div className="relative w-full overflow-x-auto">
          <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[320px]">
            {/* Horizontal grid & Y labels */}
            {yTicks.map((tick) => (
              <g key={tick.kg}>
                <line
                  x1={padL}
                  y1={tick.y}
                  x2={W - padR}
                  y2={tick.y}
                  stroke="var(--border)"
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--text-muted)"
                >
                  {tick.kg.toFixed(1)}
                </text>
              </g>
            ))}

            {/* Deload week vertical bands (Weeks 5 & 11) */}
            {[5, 11].map((deloadWk) => (
              <g key={deloadWk}>
                <rect
                  x={xForWeek(deloadWk - 0.5)}
                  y={padT}
                  width={plotW / 16}
                  height={plotH}
                  fill="var(--warning-soft)"
                  opacity="0.45"
                />
                <text
                  x={xForWeek(deloadWk)}
                  y={padT + 10}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="600"
                  fill="var(--warning)"
                >
                  DL
                </text>
              </g>
            ))}

            {/* X-axis week ticks */}
            {[0, 4, 8, 12, 16].map((wk) => (
              <text
                key={wk}
                x={xForWeek(wk)}
                y={H - 10}
                textAnchor="middle"
                fontSize="10"
                fill="var(--text-muted)"
              >
                {wk === 0 ? 'Start' : `W${wk}`}
              </text>
            ))}

            {/* Current week marker */}
            <line
              x1={xForWeek(weekCtx.programWeek)}
              y1={padT}
              x2={xForWeek(weekCtx.programWeek)}
              y2={padT + plotH}
              stroke="var(--success)"
              strokeWidth="1.2"
              strokeDasharray="3 3"
              opacity="0.55"
            />

            {/* Target trajectory dashed line */}
            <polyline
              fill="none"
              stroke="var(--border-strong)"
              strokeWidth="2"
              strokeDasharray="6 5"
              points={targetPolyline}
            />

            {/* Actual weigh-in line */}
            {actualPoints.length > 1 && (
              <polyline
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={actualPolyline}
              />
            )}

            {/* Actual weigh-in dots */}
            {actualPoints.map((pt, i) => (
              <g
                key={pt.date}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => setHoveredIdx(hoveredIdx === i ? null : i)}
              >
                <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredIdx === i ? 6 : 4.5}
                  fill="var(--accent)"
                  stroke="var(--surface-elevated)"
                  strokeWidth="2"
                />
              </g>
            ))}
          </svg>

          {hoveredIdx !== null && actualPoints[hoveredIdx] && (
            <div className="mt-2 flex items-center justify-center gap-3 rounded-xl border border-sand bg-surface px-3 py-1.5 text-xs">
              <strong className="text-main">
                {formatShortDate(parseLocalDate(actualPoints[hoveredIdx].date))}
              </strong>
              <span className="font-bold text-accent tabular-nums">
                {actualPoints[hoveredIdx].weightKg.toFixed(1)} kg
              </span>
              <span className="text-muted">
                Target: {targetWeightForWeek(actualPoints[hoveredIdx].week, startKg, endKg).toFixed(1)} kg
              </span>
              {actualPoints[hoveredIdx].note && (
                <span className="text-muted italic">&ldquo;{actualPoints[hoveredIdx].note}&rdquo;</span>
              )}
            </div>
          )}
        </div>

        {/* Phase Ribbon */}
        <div className="mt-4 grid grid-cols-5 gap-1.5 text-center text-[10px] font-semibold">
          {[
            { label: 'Base', wks: 'W1–4', active: weekCtx.programWeek <= 4, col: 'col-span-1' },
            { label: 'Deload', wks: 'W5', active: weekCtx.programWeek === 5, col: 'col-span-1' },
            { label: 'Build', wks: 'W6–10', active: weekCtx.programWeek >= 6 && weekCtx.programWeek <= 10, col: 'col-span-1' },
            { label: 'Deload', wks: 'W11', active: weekCtx.programWeek === 11, col: 'col-span-1' },
            { label: 'Peak', wks: 'W12–16', active: weekCtx.programWeek >= 12, col: 'col-span-1' },
          ].map((p, idx) => (
            <div
              key={idx}
              className={`rounded-xl border px-1 py-1.5 ${
                p.active
                  ? p.label === 'Deload'
                    ? 'border-warning bg-warning-soft text-warning'
                    : 'border-accent bg-accent-soft text-accent'
                  : 'border-sand bg-surface/60 text-muted'
              }`}
            >
              <div>{p.label}</div>
              <div className="opacity-75">{p.wks}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Sunday Weigh-In Logger + History */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <form
          onSubmit={handleSubmitWeighIn}
          className="space-y-3 rounded-3xl border border-sand bg-elevated p-5 lg:col-span-5"
        >
          <h2 className="text-sm font-semibold text-main">Log Sunday Weigh-In</h2>
          <p className="text-xs text-muted">
            Best logged Sunday morning after waking up for consistent weekly trends.
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="weighin-kg" className="mb-1 block text-[11px] font-medium text-muted">
                Weight (kg)
              </label>
              <input
                id="weighin-kg"
                type="number"
                step="0.1"
                min="30"
                max="250"
                required
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                className="w-full rounded-xl border border-sand bg-surface px-3 py-2 text-sm font-semibold text-main tabular-nums outline-none focus:border-accent"
              />
            </div>
            <div>
              <label htmlFor="weighin-date" className="mb-1 block text-[11px] font-medium text-muted">
                Date
              </label>
              <input
                id="weighin-date"
                type="date"
                required
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="w-full rounded-xl border border-sand bg-surface px-3 py-2 text-sm text-main outline-none focus:border-accent"
              />
            </div>
          </div>

          <div>
            <label htmlFor="weighin-note" className="mb-1 block text-[11px] font-medium text-muted">
              Optional note
            </label>
            <input
              id="weighin-note"
              type="text"
              placeholder="e.g. Felt light after Saturday long run"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              className="w-full rounded-xl border border-sand bg-surface px-3 py-2 text-xs text-main outline-none focus:border-accent"
            />
          </div>

          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white hover:opacity-95"
          >
            <Plus className="h-4 w-4" /> Save Weigh-In
          </button>
        </form>

        <div className="rounded-3xl border border-sand bg-elevated p-5 lg:col-span-7">
          <h2 className="mb-3 text-sm font-semibold text-main">
            Weigh-In History ({sortedWeighIns.length})
          </h2>
          {sortedWeighIns.length === 0 ? (
            <p className="text-xs text-muted">No weigh-ins logged yet.</p>
          ) : (
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {[...sortedWeighIns].reverse().map((w) => (
                <div
                  key={w.date}
                  className="flex items-center justify-between gap-2 rounded-xl border border-sand bg-surface/60 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-main">
                      {formatShortDate(parseLocalDate(w.date))}
                    </span>
                    {w.note && <span className="ml-2 text-muted">— {w.note}</span>}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-bold text-accent tabular-nums">
                      {w.weightKg.toFixed(1)} kg
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteWeighIn(w.date)}
                      aria-label={`Delete weigh-in for ${w.date}`}
                      className="text-muted hover:text-accent"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Collapsible Progression Rules & Personal Notes */}
      <section className="rounded-3xl border border-sand bg-elevated p-5">
        <button
          type="button"
          onClick={() => setShowProgressions((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-accent" />
            <div>
              <h2 className="text-sm font-semibold text-main">
                Bodyweight Progression Rules &amp; Notes
              </h2>
              <p className="text-xs text-muted">
                Level up to the next variation once you hit the top rep range cleanly.
              </p>
            </div>
          </div>
          {showProgressions ? (
            <ChevronUp className="h-4 w-4 text-muted" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted" />
          )}
        </button>

        {showProgressions && (
          <div className="mt-4 divide-y divide-[var(--border)]">
            {PROGRESSION_RULES.map((rule) => (
              <div key={rule.exercise} className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-12 sm:items-center">
                <div className="sm:col-span-4">
                  <div className="text-xs font-semibold text-main">{rule.exercise}</div>
                  <div className="text-[11px] text-muted">{rule.focus}</div>
                </div>
                <div className="text-[11px] text-muted sm:col-span-5">
                  <div>
                    <strong className="text-main">When:</strong> {rule.trigger}
                  </div>
                  <div>
                    <strong className="text-accent">Next:</strong> {rule.nextVariation}
                  </div>
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    placeholder="Personal note…"
                    value={progressionNotes[rule.exercise] ?? ''}
                    onChange={(e) => onUpdateProgressionNote(rule.exercise, e.target.value)}
                    className="w-full rounded-lg border border-sand bg-surface px-2.5 py-1.5 text-[11px] text-main outline-none focus:border-accent"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
