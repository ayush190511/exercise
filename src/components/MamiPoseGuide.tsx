import React, { useMemo, useState } from 'react';
import { Play, Pause, CheckCircle2, Search } from 'lucide-react';
import type { PoseId } from '../types/fitness';
import { ALL_POSES_LIST, POSES } from '../data/poses';
import { MannequinGuide } from './MannequinGuide';

interface MamiPoseGuideProps {
  initialPoseId?: PoseId;
}

export const MamiPoseGuide: React.FC<MamiPoseGuideProps> = ({ initialPoseId }) => {
  const mamiPoses = useMemo(
    () => ALL_POSES_LIST.filter((p) => p.inMamiPlan),
    []
  );

  const [selectedId, setSelectedId] = useState<PoseId>(
    initialPoseId && POSES[initialPoseId]?.inMamiPlan ? initialPoseId : 'cat_cow'
  );
  const [speed, setSpeed] = useState<0.5 | 1>(1);
  const [paused, setPaused] = useState(false);
  const [search, setSearch] = useState('');

  const pose = POSES[selectedId] ?? POSES.cat_cow;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return mamiPoses;
    return mamiPoses.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.zoneLabel.toLowerCase().includes(q)
    );
  }, [mamiPoses, search]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-main sm:text-3xl">
          Pose Guide
        </h1>
        <p className="mt-1 text-base text-muted">
          All {mamiPoses.length} gentle mat-only poses — slow down and follow at your own comfortable pace.
        </p>
      </div>

      {/* Featured Preview */}
      <section className="grid grid-cols-1 gap-5 rounded-3xl border border-sand bg-elevated p-5 sm:p-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <MannequinGuide
            poseId={selectedId}
            calmMode
            speed={speed}
            paused={paused}
            size="lg"
            badgeLabel={paused ? 'Paused' : speed === 0.5 ? 'Slow 0.5x' : 'Gentle Pace'}
          />

          <div className="flex items-center gap-3 rounded-2xl border border-sand bg-surface/70 px-4 py-3">
            <button
              type="button"
              onClick={() => setPaused((v) => !v)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-success px-4 text-sm font-semibold text-white"
            >
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              {paused ? 'Play' : 'Pause'}
            </button>
            <div className="inline-flex rounded-xl border border-sand bg-elevated p-0.5 text-sm font-semibold">
              {([0.5, 1] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`rounded-lg px-3 py-1.5 ${
                    speed === s ? 'bg-success-soft text-success' : 'text-muted'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3 lg:col-span-5">
          <span className="inline-block rounded-full bg-success-soft px-3 py-1 text-xs font-semibold text-success">
            Mat-Only • {pose.zoneLabel}
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-main">{pose.name}</h2>
          <ul className="space-y-3 pt-1">
            {pose.cues.map((cue, idx) => (
              <li key={idx} className="flex items-start gap-2.5 text-base leading-relaxed text-main">
                <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-success" />
                <span>{cue}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-muted" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Find a pose…"
          className="w-full rounded-2xl border border-sand bg-elevated py-2.5 pr-4 pl-10 text-sm text-main outline-none focus:border-success"
        />
      </div>

      {/* Pose Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {filtered.map((item) => {
          const active = item.id === selectedId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedId(item.id);
                setPaused(false);
              }}
              className={`flex flex-col rounded-2xl border p-3 text-left transition-all ${
                active
                  ? 'border-success bg-success-soft/45 ring-1 ring-success/25'
                  : 'border-sand bg-elevated hover:border-sand-strong'
              }`}
            >
              <MannequinGuide poseId={item.id} calmMode size="sm" paused={!active} />
              <div className="mt-2.5 text-sm font-semibold leading-snug text-main">
                {item.name}
              </div>
              <div className="mt-0.5 text-xs text-muted">{item.zoneLabel}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
