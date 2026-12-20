import React, { useMemo, useState } from 'react';
import { Play, Pause, Search, TrendingUp, CheckCircle2 } from 'lucide-react';
import type { ExerciseCategory, PoseId } from '../types/fitness';
import { ALL_POSES_LIST, POSES } from '../data/poses';
import { MannequinGuide } from './MannequinGuide';

interface MannequinLabProps {
  initialPoseId?: PoseId;
}

export const MannequinLab: React.FC<MannequinLabProps> = ({ initialPoseId }) => {
  const [selectedId, setSelectedId] = useState<PoseId>(
    initialPoseId && POSES[initialPoseId] ? initialPoseId : 'pushup_slow'
  );
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExerciseCategory>('all');
  const [search, setSearch] = useState('');
  const [speed, setSpeed] = useState<0.5 | 1>(1);
  const [paused, setPaused] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [scrubValue, setScrubValue] = useState(0.5);

  const pose = POSES[selectedId] ?? POSES.pushup_slow;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ALL_POSES_LIST.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.zoneLabel.toLowerCase().includes(q) ||
        p.category.includes(q)
      );
    });
  }, [categoryFilter, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-main sm:text-2xl">
            Mannequin Lab
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            {ALL_POSES_LIST.length} articulated poses — slow down, scrub phases, and check form cues.
          </p>
        </div>
      </div>

      {/* Featured Interactive Inspector */}
      <section className="grid grid-cols-1 gap-5 rounded-3xl border border-sand bg-elevated p-4 sm:p-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <MannequinGuide
            poseId={selectedId}
            size="lg"
            speed={speed}
            paused={paused}
            calmMode={pose.category === 'yoga'}
            controlledProgress={scrubbing ? scrubValue : undefined}
            emphasizeHold={scrubbing && scrubValue > 0.42 && scrubValue < 0.58}
            badgeLabel={
              scrubbing
                ? `Phase ${Math.round(scrubValue * 100)}%`
                : `${speed}x ${paused ? 'Paused' : 'Loop'}`
            }
          />

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-sand bg-surface/70 px-3.5 py-2.5">
            <button
              type="button"
              onClick={() => {
                setScrubbing(false);
                setPaused((v) => !v);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3.5 text-xs font-semibold text-white"
            >
              {paused || scrubbing ? (
                <>
                  <Play className="h-3.5 w-3.5" /> Play
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" /> Pause
                </>
              )}
            </button>

            <div className="inline-flex rounded-xl border border-sand bg-elevated p-0.5 text-xs font-semibold">
              {([0.5, 1] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setScrubbing(false);
                    setSpeed(s);
                  }}
                  className={`rounded-lg px-2.5 py-1 ${
                    !scrubbing && speed === s ? 'bg-accent-soft text-accent' : 'text-muted'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>

            <div className="flex min-w-[140px] flex-1 items-center gap-2">
              <span className="text-[11px] font-medium text-muted">Scrub</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={scrubValue}
                onChange={(e) => {
                  setScrubbing(true);
                  setPaused(true);
                  setScrubValue(Number(e.target.value));
                }}
                aria-label="Scrub animation phase"
                className="solar-slider w-full"
              />
            </div>
          </div>
        </div>

        {/* Form Cues & Progression */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold capitalize text-accent">
                {pose.category}
              </span>
              <span className="rounded-full border border-sand bg-surface px-2.5 py-0.5 text-[11px] font-medium capitalize text-muted">
                Prop: {pose.prop}
              </span>
            </div>

            <h2 className="mt-2 text-xl font-bold tracking-tight text-main">{pose.name}</h2>
            <p className="mt-0.5 text-xs font-medium text-accent">{pose.zoneLabel}</p>

            <ul className="mt-4 space-y-2.5">
              {pose.cues.map((cue, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed text-main">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-success" />
                  <span>{cue}</span>
                </li>
              ))}
            </ul>
          </div>

          {pose.progressionTrigger && (
            <div className="rounded-2xl border border-sand bg-surface/70 p-3.5 text-xs">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-main">
                <TrendingUp className="h-3.5 w-3.5 text-accent" />
                Progression Trigger
              </div>
              <p className="text-muted">
                <strong className="text-main">Hit:</strong> {pose.progressionTrigger}
              </p>
              <p className="mt-0.5 text-muted">
                <strong className="text-accent">Next:</strong> {pose.nextVariation}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-2xl border border-sand bg-elevated p-1 text-xs font-semibold">
          {(
            [
              { id: 'all', label: `All (${ALL_POSES_LIST.length})` },
              { id: 'run', label: 'Runs' },
              { id: 'strength', label: 'Strength' },
              { id: 'yoga', label: 'Yoga' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategoryFilter(tab.id)}
              className={`rounded-xl px-3 py-1.5 transition-colors ${
                categoryFilter === tab.id ? 'bg-accent text-white' : 'text-muted hover:text-main'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search exercise or muscle…"
            className="w-full rounded-xl border border-sand bg-elevated py-2 pr-3 pl-9 text-xs text-main outline-none focus:border-accent"
          />
        </div>
      </div>

      {/* Pose Gallery Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {filtered.map((item) => {
          const active = item.id === selectedId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedId(item.id);
                setScrubbing(false);
                setPaused(false);
              }}
              className={`flex flex-col rounded-2xl border p-2.5 text-left transition-all ${
                active
                  ? 'border-accent bg-accent-soft/45 ring-1 ring-accent/25'
                  : 'border-sand bg-elevated hover:border-sand-strong'
              }`}
            >
              <MannequinGuide poseId={item.id} calmMode={item.category === 'yoga'} size="sm" paused={!active} />
              <div className="mt-2 min-w-0">
                <div className="truncate text-xs font-semibold text-main">{item.name}</div>
                <div className="mt-0.5 flex items-center justify-between text-[10px] text-muted">
                  <span className="capitalize">{item.category}</span>
                  <span className="truncate pl-1">{item.prop}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
