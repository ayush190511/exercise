import React, { useState } from 'react';
import { Check, Droplets, Flame, Moon, Plus, Minus, Beef, ChevronDown, ChevronUp } from 'lucide-react';
import type { DayLog } from '../types/fitness';
import { NUTRITION_TARGETS } from '../data/schedule';

interface NutritionBarProps {
  log: DayLog;
  waterGoalMl: number;
  onUpdateNutrition: (patch: Partial<DayLog['nutrition']>) => void;
}

export const NutritionBar: React.FC<NutritionBarProps> = ({
  log,
  waterGoalMl,
  onUpdateNutrition,
}) => {
  const [showProteinSources, setShowProteinSources] = useState(false);
  const { caloriesHit, proteinHit, hydrationMl, sleepHit } = log.nutrition;
  const waterL = (hydrationMl / 1000).toFixed(2).replace(/\.00$/, '');
  const goalL = (waterGoalMl / 1000).toFixed(1);
  const waterPct = Math.min(100, Math.round((hydrationMl / Math.max(1, waterGoalMl)) * 100));
  const hydrationHit = hydrationMl >= waterGoalMl;

  const doneCount =
    (caloriesHit ? 1 : 0) +
    (proteinHit ? 1 : 0) +
    (hydrationHit ? 1 : 0) +
    (sleepHit ? 1 : 0);

  return (
    <section className="rounded-2xl border border-sand bg-elevated p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-main">
            Daily Nutrition & Recovery
          </h3>
          <p className="text-xs text-muted">
            Goal pace: 80.0 → 71.0 kg (~0.56 kg/wk)
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${
            doneCount === 4
              ? 'bg-success-soft text-success'
              : 'bg-surface text-muted'
          }`}
        >
          {doneCount}/4 targets
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Calories */}
        <button
          type="button"
          onClick={() => onUpdateNutrition({ caloriesHit: !caloriesHit })}
          className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-colors ${
            caloriesHit
              ? 'border-success bg-success-soft/70 text-success'
              : 'border-sand bg-surface/60 text-main hover:border-sand-strong'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                caloriesHit ? 'bg-success text-white' : 'bg-elevated text-accent border border-sand'
              }`}
            >
              {caloriesHit ? <Check className="h-4 w-4" /> : <Flame className="h-4 w-4" />}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold">Calories</div>
              <div className="truncate text-[11px] opacity-80">2,150–2,250 kcal</div>
            </div>
          </div>
        </button>

        {/* Protein */}
        <div
          className={`rounded-xl border px-3 py-2.5 transition-colors ${
            proteinHit
              ? 'border-success bg-success-soft/70 text-success'
              : 'border-sand bg-surface/60 text-main'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onUpdateNutrition({ proteinHit: !proteinHit })}
              className="flex flex-1 items-center gap-2.5 text-left min-w-0"
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  proteinHit ? 'bg-success text-white' : 'bg-elevated text-accent border border-sand'
                }`}
              >
                {proteinHit ? <Check className="h-4 w-4" /> : <Beef className="h-4 w-4" />}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold">Protein</div>
                <div className="truncate text-[11px] opacity-80">130–140 g/day</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setShowProteinSources((v) => !v)}
              aria-label="Toggle protein food ideas"
              className="rounded-md p-1 opacity-70 hover:opacity-100"
            >
              {showProteinSources ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
          {showProteinSources && (
            <p className="mt-2 border-t border-sand/70 pt-2 text-[11px] leading-relaxed text-muted">
              {NUTRITION_TARGETS.proteinSources.join(' • ')}
            </p>
          )}
        </div>

        {/* Hydration interactive */}
        <div
          className={`rounded-xl border px-3 py-2.5 transition-colors ${
            hydrationHit
              ? 'border-success bg-success-soft/70'
              : 'border-sand bg-surface/60'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  hydrationHit
                    ? 'bg-success text-white'
                    : 'bg-elevated text-accent border border-sand'
                }`}
              >
                <Droplets className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-main">Water</div>
                <div className="text-[11px] text-muted tabular-nums">
                  {waterL} / {goalL} L
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Remove 250ml water"
                onClick={() =>
                  onUpdateNutrition({
                    hydrationMl: Math.max(0, hydrationMl - 250),
                  })
                }
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-sand bg-elevated text-main hover:border-sand-strong"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Add 250ml water"
                onClick={() =>
                  onUpdateNutrition({
                    hydrationMl: Math.min(6000, hydrationMl + 250),
                  })
                }
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-white hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-elevated">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                hydrationHit ? 'bg-success' : 'bg-accent'
              }`}
              style={{ width: `${waterPct}%` }}
            />
          </div>
        </div>

        {/* Sleep */}
        <button
          type="button"
          onClick={() => onUpdateNutrition({ sleepHit: !sleepHit })}
          className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-colors ${
            sleepHit
              ? 'border-success bg-success-soft/70 text-success'
              : 'border-sand bg-surface/60 text-main hover:border-sand-strong'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                sleepHit ? 'bg-success text-white' : 'bg-elevated text-accent border border-sand'
              }`}
            >
              {sleepHit ? <Check className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold">Sleep</div>
              <div className="truncate text-[11px] opacity-80">7–8 hrs / night</div>
            </div>
          </div>
        </button>
      </div>
    </section>
  );
};
