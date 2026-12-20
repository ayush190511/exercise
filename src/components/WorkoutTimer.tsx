import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Check,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Sun,
  Plus,
  SkipForward,
  Wind,
} from 'lucide-react';
import type { ExerciseItem, SetLogEntry } from '../types/fitness';
import { MannequinGuide } from './MannequinGuide';
import { formatMMSS, getEffectiveSets } from '../lib/dateEngine';
import { soundCues, unlockAudio } from '../lib/audio';
import { useWakeLock } from '../lib/wakeLock';

interface WorkoutTimerProps {
  exercises: ExerciseItem[];
  initialIndex: number;
  isDeloadWeek: boolean;
  completedIds: string[];
  setLogs: Record<string, SetLogEntry[]>;
  getPreviousSets: (exerciseId: string) => SetLogEntry[];
  audioEnabled: boolean;
  voiceCuesEnabled: boolean;
  onToggleAudio: () => void;
  onToggleVoice: () => void;
  onLogSet: (exerciseId: string, entry: SetLogEntry) => void;
  onMarkComplete: (exerciseId: string, completed: boolean, addMinutes?: number) => void;
  onClose: () => void;
}

type TempoStage = 'lower' | 'hold' | 'lift';

export const WorkoutTimer: React.FC<WorkoutTimerProps> = ({
  exercises,
  initialIndex,
  isDeloadWeek,
  completedIds,
  setLogs,
  getPreviousSets,
  audioEnabled,
  voiceCuesEnabled,
  onToggleAudio,
  onToggleVoice,
  onLogSet,
  onMarkComplete,
  onClose,
}) => {
  const [idx, setIdx] = useState(initialIndex);
  const exercise = exercises[idx] ?? exercises[0];

  const [isRunning, setIsRunning] = useState(false);

  // Run state
  const [runMode, setRunMode] = useState<'countdown' | 'countup'>('countdown');
  const [runElapsedSec, setRunElapsedSec] = useState(0);
  const halfwayFiredRef = useRef(false);
  const lastIntervalIdxRef = useRef<number>(-1);

  // Strength 3-2-1 tempo & rest state
  const [tempoMs, setTempoMs] = useState(0); // cycles 0..6000ms
  const [repCount, setRepCount] = useState(0);
  const lastTempoStageRef = useRef<TempoStage | ''>('');
  const lastTempoSecRef = useRef<number>(-1);
  const [holdElapsedSec, setHoldElapsedSec] = useState(0);
  const [holdSide, setHoldSide] = useState<'left' | 'transition' | 'right'>('left');
  const [resting, setResting] = useState(false);
  const [restRemainingSec, setRestRemainingSec] = useState(exercise?.restSeconds ?? 60);
  const [logValue, setLogValue] = useState<string>('12');
  const [currentSetNum, setCurrentSetNum] = useState(1);

  // Yoga state
  const [yogaElapsedSec, setYogaElapsedSec] = useState(0);
  const [yogaSide, setYogaSide] = useState<'left' | 'transition' | 'right'>('left');
  const [contractRelaxEnabled, setContractRelaxEnabled] = useState(true);
  const [activeCueBanner, setActiveCueBanner] = useState<string | null>(null);
  const cr30FiredRef = useRef(false);
  const cr60FiredRef = useRef(false);

  // Keep phone awake while timer modal is active & running
  const wakeLocked = useWakeLock(isRunning);

  const effectiveSets = getEffectiveSets(exercise, isDeloadWeek) ?? exercise.sets ?? 1;
  const loggedSetsForExercise = setLogs[exercise.id] ?? [];
  const previousSets = useMemo(
    () => getPreviousSets(exercise.id),
    [exercise.id, getPreviousSets]
  );

  // Reset per-exercise state when switching exercises
  useEffect(() => {
    setIsRunning(false);
    setRunElapsedSec(0);
    halfwayFiredRef.current = false;
    lastIntervalIdxRef.current = -1;

    setTempoMs(0);
    setRepCount(0);
    lastTempoStageRef.current = '';
    lastTempoSecRef.current = -1;
    setHoldElapsedSec(0);
    setHoldSide('left');
    setResting(false);
    setRestRemainingSec(exercise.restSeconds ?? 60);

    const existing = setLogs[exercise.id] ?? [];
    setCurrentSetNum(existing.length + 1);
    if (exercise.isStaticHold) {
      setLogValue(String(exercise.holdSeconds ?? 45));
    } else if (exercise.repsLabel) {
      const m = exercise.repsLabel.match(/\d+/);
      setLogValue(m ? m[0] : '10');
    } else {
      setLogValue('10');
    }

    setYogaElapsedSec(0);
    setYogaSide('left');
    setActiveCueBanner(null);
    cr30FiredRef.current = false;
    cr60FiredRef.current = false;
    soundCues.stopSpeech();
  }, [idx, exercise.id]);

  // Run & Interval calculations
  const totalRunSec = useMemo(() => {
    if (exercise.isIntervalRun && exercise.intervals) {
      return exercise.intervals.reduce((acc, s) => acc + s.durationSec, 0);
    }
    return (exercise.runDurationMinutes ?? 20) * 60;
  }, [exercise]);

  const currentIntervalInfo = useMemo(() => {
    if (!exercise.isIntervalRun || !exercise.intervals) return null;
    let cursor = 0;
    for (let i = 0; i < exercise.intervals.length; i++) {
      const seg = exercise.intervals[i];
      if (runElapsedSec < cursor + seg.durationSec) {
        return {
          index: i,
          segment: seg,
          segRemaining: cursor + seg.durationSec - runElapsedSec,
          segElapsed: runElapsedSec - cursor,
        };
      }
      cursor += seg.durationSec;
    }
    return {
      index: exercise.intervals.length - 1,
      segment: exercise.intervals[exercise.intervals.length - 1],
      segRemaining: 0,
      segElapsed: exercise.intervals[exercise.intervals.length - 1].durationSec,
    };
  }, [exercise, runElapsedSec]);

  // Main timer loop (100ms precision for smooth 3-2-1 mannequin tempo sync)
  useEffect(() => {
    if (!isRunning) return;

    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dtMs = Math.min(250, now - last);
      const dtSec = dtMs / 1000;
      last = now;

      // ─── REST TIMER ───
      if (resting) {
        setRestRemainingSec((prev) => {
          const next = prev - dtSec;
          const prevCeil = Math.ceil(prev);
          const nextCeil = Math.ceil(next);
          if (nextCeil !== prevCeil && nextCeil > 0 && nextCeil <= 3) {
            soundCues.countdownBeep(audioEnabled);
            soundCues.speak(String(nextCeil), voiceCuesEnabled);
          }
          if (next <= 0) {
            setResting(false);
            setTempoMs(0);
            setHoldElapsedSec(0);
            setHoldSide('left');
            soundCues.goChime(audioEnabled);
            soundCues.speak('Begin next set', voiceCuesEnabled);
            return exercise.restSeconds ?? 60;
          }
          return next;
        });
        return;
      }

      // ─── RUN / INTERVAL MODE ───
      if (exercise.category === 'run') {
        setRunElapsedSec((prev) => {
          const next = prev + dtSec;

          if (!exercise.isIntervalRun && runMode === 'countdown') {
            if (!halfwayFiredRef.current && next >= totalRunSec / 2) {
              halfwayFiredRef.current = true;
              soundCues.halfwayChime(audioEnabled);
              soundCues.speak('Halfway there', voiceCuesEnabled);
            }
          }

          if (runMode === 'countdown' && next >= totalRunSec) {
            setIsRunning(false);
            soundCues.completeChime(audioEnabled);
            soundCues.speak('Run complete. Great job.', voiceCuesEnabled);
            if (!completedIds.includes(exercise.id)) {
              onMarkComplete(exercise.id, true, exercise.estimatedMinutes);
            }
            return totalRunSec;
          }
          return next;
        });
        return;
      }

      // ─── STRENGTH MODE ───
      if (exercise.category === 'strength') {
        if (exercise.isStaticHold) {
          if (holdSide === 'transition') return;
          const targetHold = exercise.holdSeconds ?? 45;
          setHoldElapsedSec((prev) => {
            const next = prev + dtSec;
            if (next >= targetHold) {
              if (exercise.unilateral && holdSide === 'left') {
                setHoldSide('transition');
                soundCues.halfwayChime(audioEnabled);
                soundCues.speak('Switch sides', voiceCuesEnabled);
                return 0;
              }
              setIsRunning(false);
              soundCues.completeChime(audioEnabled);
              soundCues.speak('Hold complete', voiceCuesEnabled);
              return targetHold;
            }
            return next;
          });
        } else {
          // 3-2-1 Tempo loop: 0..3000 Lower, 3000..5000 Hold, 5000..6000 Lift
          setTempoMs((prev) => {
            const raw = prev + dtMs;
            if (raw >= 6000) {
              setRepCount((r) => r + 1);
            }
            const next = raw % 6000;
            const stage: TempoStage =
              next < 3000 ? 'lower' : next < 5000 ? 'hold' : 'lift';
            const secBucket = Math.floor(next / 1000);

            if (stage !== lastTempoStageRef.current) {
              lastTempoStageRef.current = stage;
              if (stage === 'lower') {
                soundCues.tempoLower(audioEnabled);
                soundCues.speak('Lower', voiceCuesEnabled);
              } else if (stage === 'hold') {
                soundCues.tempoHold(audioEnabled);
                soundCues.speak('Hold', voiceCuesEnabled);
              } else {
                soundCues.tempoLift(audioEnabled);
                soundCues.speak('Lift', voiceCuesEnabled);
              }
            } else if (secBucket !== lastTempoSecRef.current) {
              lastTempoSecRef.current = secBucket;
              soundCues.tick(audioEnabled);
            }

            return next;
          });
        }
        return;
      }

      // ─── YOGA MODE ───
      if (exercise.category === 'yoga') {
        const holdGoal = exercise.holdSeconds ?? 90;
        const limit = yogaSide === 'transition' ? 5 : holdGoal;

        setYogaElapsedSec((prev) => {
          const next = prev + dtSec;

          if (yogaSide !== 'transition' && contractRelaxEnabled) {
            if (!cr30FiredRef.current && holdGoal >= 60 && next >= 30) {
              cr30FiredRef.current = true;
              setActiveCueBanner('Contract-Relax: Press gently into mat for 10s… then exhale & sink deeper.');
              soundCues.contractRelax(audioEnabled);
              soundCues.speak(
                'Press gently into the mat for ten seconds, then exhale and sink deeper.',
                voiceCuesEnabled
              );
            }
            if (!cr60FiredRef.current && holdGoal >= 90 && next >= 60) {
              cr60FiredRef.current = true;
              setActiveCueBanner('Final deepen: Soften jaw, gentle 10s contract… exhale completely.');
              soundCues.contractRelax(audioEnabled);
              soundCues.speak(
                'Final contract and relax. Soften your breath and melt deeper.',
                voiceCuesEnabled
              );
            }
            if (next >= 42 && next < 60 && cr30FiredRef.current) {
              setActiveCueBanner('Exhale slowly and sink deeper into the stretch.');
            }
            if (next >= 72 && cr60FiredRef.current) {
              setActiveCueBanner('Release all effort and rest calmly until the chime.');
            }
          }

          if (next >= limit) {
            if (exercise.unilateral && yogaSide === 'left') {
              setYogaSide('transition');
              setActiveCueBanner('Switch sides slowly — 5 seconds to settle.');
              cr30FiredRef.current = false;
              cr60FiredRef.current = false;
              soundCues.halfwayChime(audioEnabled);
              soundCues.speak('Switch sides', voiceCuesEnabled);
              return 0;
            }
            if (exercise.unilateral && yogaSide === 'transition') {
              setYogaSide('right');
              setActiveCueBanner(null);
              soundCues.goChime(audioEnabled);
              soundCues.speak('Right side begin', voiceCuesEnabled);
              return 0;
            }
            setIsRunning(false);
            soundCues.completeChime(audioEnabled);
            soundCues.speak('Pose complete.', voiceCuesEnabled);
            if (!completedIds.includes(exercise.id)) {
              onMarkComplete(exercise.id, true, exercise.estimatedMinutes);
            }
            return limit;
          }
          return next;
        });
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [
    isRunning,
    resting,
    exercise,
    runMode,
    totalRunSec,
    audioEnabled,
    voiceCuesEnabled,
    holdSide,
    yogaSide,
    contractRelaxEnabled,
    completedIds,
    onMarkComplete,
  ]);

  // Separate effect for unilateral static hold transition countdown (e.g. Side Plank 5s swap)
  useEffect(() => {
    if (!isRunning || exercise.category !== 'strength' || !exercise.isStaticHold) return;
    if (holdSide !== 'transition') return;
    const t = window.setTimeout(() => {
      setHoldSide('right');
      setHoldElapsedSec(0);
      soundCues.goChime(audioEnabled);
      soundCues.speak('Other side begin', voiceCuesEnabled);
    }, 5000);
    return () => window.clearTimeout(t);
  }, [isRunning, exercise, holdSide, audioEnabled, voiceCuesEnabled]);

  // Interval phase-change sound cues
  useEffect(() => {
    if (!currentIntervalInfo || !isRunning) return;
    if (currentIntervalInfo.index !== lastIntervalIdxRef.current) {
      lastIntervalIdxRef.current = currentIntervalInfo.index;
      const seg = currentIntervalInfo.segment;
      if (seg.phase === 'hard') {
        soundCues.intervalHard(audioEnabled);
        soundCues.speak(seg.label, voiceCuesEnabled);
      } else if (seg.phase === 'easy') {
        soundCues.intervalEasy(audioEnabled);
        soundCues.speak('Easy recovery', voiceCuesEnabled);
      } else if (seg.phase === 'cooldown') {
        soundCues.halfwayChime(audioEnabled);
        soundCues.speak('Cool down walk', voiceCuesEnabled);
      } else {
        soundCues.goChime(audioEnabled);
        soundCues.speak('Warm up jog', voiceCuesEnabled);
      }
    }
  }, [currentIntervalInfo, isRunning, audioEnabled, voiceCuesEnabled]);

  const handleTogglePlay = () => {
    unlockAudio();
    setIsRunning((v) => !v);
  };

  const handleFinishSet = () => {
    unlockAudio();
    const numeric = Math.max(0, Number(logValue) || 0);
    onLogSet(exercise.id, {
      setNumber: currentSetNum,
      value: numeric,
      unit: exercise.isStaticHold ? 'sec' : 'reps',
      completedAt: new Date().toISOString(),
    });
    const isFinalSet = currentSetNum >= effectiveSets;
    if (isFinalSet) {
      if (!completedIds.includes(exercise.id)) {
        onMarkComplete(exercise.id, true, exercise.estimatedMinutes);
      }
      setResting(false);
      setIsRunning(false);
      soundCues.completeChime(audioEnabled);
      soundCues.speak('All sets complete!', voiceCuesEnabled);
    } else {
      setCurrentSetNum((s) => s + 1);
      setRestRemainingSec(exercise.restSeconds ?? 60);
      setResting(true);
      setIsRunning(true);
      setRepCount(0);
      setTempoMs(0);
      setHoldElapsedSec(0);
      setHoldSide('left');
      soundCues.halfwayChime(audioEnabled);
    }
  };

  // Compute synced mannequin phase for 3-2-1 Strength tempo
  const tempoStage: TempoStage =
    tempoMs < 3000 ? 'lower' : tempoMs < 5000 ? 'hold' : 'lift';
  const tempoCountdown =
    tempoStage === 'lower'
      ? Math.ceil((3000 - tempoMs) / 1000)
      : tempoStage === 'hold'
        ? Math.ceil((5000 - tempoMs) / 1000)
        : 1;

  const syncedProgress = useMemo(() => {
    if (exercise.category !== 'strength' || exercise.isStaticHold || resting || !isRunning) {
      return undefined;
    }
    if (tempoMs < 3000) {
      return (tempoMs / 3000) * 0.5; // 0 -> 0.5 (top to bottom)
    }
    if (tempoMs < 5000) {
      return 0.5; // hold at peak/bottom
    }
    return 0.5 + ((tempoMs - 5000) / 1000) * 0.5; // 0.5 -> 1 (bottom to top)
  }, [exercise, resting, isRunning, tempoMs]);

  const activePoseId =
    exercise.isIntervalRun && currentIntervalInfo?.segment.phase === 'cooldown'
      ? 'brisk_walk'
      : exercise.isIntervalRun && currentIntervalInfo?.segment.phase === 'easy'
        ? 'easy_jog'
        : exercise.poseId;

  const isHardInterval =
    exercise.isIntervalRun && currentIntervalInfo?.segment.phase === 'hard';
  const isYoga = exercise.category === 'yoga';
  const isDone = completedIds.includes(exercise.id);

  // Visual theme tint for interval phases
  const surfaceAccentClass = isHardInterval
    ? 'border-accent bg-accent-soft/45'
    : resting
      ? 'border-success bg-success-soft/35'
      : 'border-sand bg-elevated';

  const yogaTarget = yogaSide === 'transition' ? 5 : exercise.holdSeconds ?? 90;
  const yogaRemaining = Math.max(0, yogaTarget - yogaElapsedSec);

  const breathSec = yogaElapsedSec % 10;
  const breathLabel = breathSec < 4 ? 'Inhale slowly (4s)' : 'Exhale deeply (6s)';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-app/98 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Workout timer: ${exercise.name}`}
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between border-b border-sand bg-elevated/95 px-4 py-3 sm:px-6">
        <div className="min-w-0 flex-1 pr-3">
          <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-muted">
            <span>
              {idx + 1} / {exercises.length}
            </span>
            <span>•</span>
            <span className="capitalize">{exercise.category}</span>
            {wakeLocked && (
              <>
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-success">
                  <Sun className="h-3 w-3" /> Screen On
                </span>
              </>
            )}
          </div>
          <h2 className="truncate text-base font-semibold tracking-tight text-main sm:text-lg">
            {exercise.name}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={audioEnabled ? 'Mute chimes' : 'Enable chimes'}
            className={`flex h-9 w-9 items-center justify-center rounded-full border ${
              audioEnabled
                ? 'border-sand bg-surface text-main'
                : 'border-sand bg-elevated text-muted'
            }`}
          >
            {audioEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onToggleVoice}
            aria-label={voiceCuesEnabled ? 'Disable voice cues' : 'Enable voice cues'}
            className={`flex h-9 w-9 items-center justify-center rounded-full border ${
              voiceCuesEnabled
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-sand bg-elevated text-muted'
            }`}
          >
            {voiceCuesEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              soundCues.stopSpeech();
              onClose();
            }}
            aria-label="Close timer"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-sand bg-surface text-main hover:border-sand-strong"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          {/* Mannequin Visual */}
          <MannequinGuide
            poseId={activePoseId}
            size="lg"
            calmMode={isYoga}
            controlledProgress={syncedProgress}
            emphasizeHold={
              (exercise.category === 'strength' && !exercise.isStaticHold && isRunning && !resting && tempoStage === 'hold') ||
              (exercise.isStaticHold && isRunning && !resting)
            }
            paused={!isRunning && exercise.category === 'strength' && !exercise.isStaticHold && tempoMs === 0}
            badgeLabel={
              resting
                ? 'Rest & Recover'
                : exercise.category === 'strength' && !exercise.isStaticHold && isRunning
                  ? tempoStage === 'lower'
                    ? `Lower • ${tempoCountdown}s`
                    : tempoStage === 'hold'
                      ? `Pause • ${tempoCountdown}s`
                      : 'Lift • 1s'
                  : exercise.unilateral && (exercise.category === 'yoga' || exercise.isStaticHold)
                    ? `${(exercise.category === 'yoga' ? yogaSide : holdSide).toUpperCase()} SIDE`
                    : undefined
            }
          />

          {/* Mode Panel */}
          <div className={`rounded-3xl border p-5 transition-colors duration-300 ${surfaceAccentClass}`}>
            {/* ─── RUN & INTERVAL PANEL ─── */}
            {exercise.category === 'run' && (
              <div className="space-y-4 text-center">
                {exercise.isIntervalRun && currentIntervalInfo ? (
                  <>
                    <div className="flex items-center justify-center gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${
                          currentIntervalInfo.segment.phase === 'hard'
                            ? 'bg-accent text-white'
                            : currentIntervalInfo.segment.phase === 'easy'
                              ? 'bg-success-soft text-success'
                              : 'bg-surface text-muted'
                        }`}
                      >
                        {currentIntervalInfo.segment.label}
                      </span>
                    </div>
                    <div className="text-6xl font-bold tracking-tight text-main tabular-nums">
                      {formatMMSS(currentIntervalInfo.segRemaining)}
                    </div>
                    <p className="mx-auto max-w-md text-sm text-muted">
                      {currentIntervalInfo.segment.cue}
                    </p>
                    {/* Interval Progress Bar */}
                    <div className="flex items-center gap-1 pt-1">
                      {exercise.intervals?.map((seg, i) => (
                        <div
                          key={i}
                          style={{ flexGrow: seg.durationSec }}
                          className={`h-2 rounded-full transition-colors ${
                            i < currentIntervalInfo.index
                              ? 'bg-success'
                              : i === currentIntervalInfo.index
                                ? seg.phase === 'hard'
                                  ? 'bg-accent'
                                  : 'bg-main'
                                : 'bg-muted'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="text-xs text-muted tabular-nums">
                      Total: {formatMMSS(runElapsedSec)} / {formatMMSS(totalRunSec)}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="inline-flex rounded-full border border-sand bg-surface p-1 text-xs font-medium">
                      <button
                        type="button"
                        onClick={() => setRunMode('countdown')}
                        className={`rounded-full px-3 py-1 ${
                          runMode === 'countdown' ? 'bg-elevated text-main shadow-xs' : 'text-muted'
                        }`}
                      >
                        Countdown
                      </button>
                      <button
                        type="button"
                        onClick={() => setRunMode('countup')}
                        className={`rounded-full px-3 py-1 ${
                          runMode === 'countup' ? 'bg-elevated text-main shadow-xs' : 'text-muted'
                        }`}
                      >
                        Count-Up
                      </button>
                    </div>
                    <div className="text-6xl font-bold tracking-tight text-main tabular-nums">
                      {runMode === 'countdown'
                        ? formatMMSS(Math.max(0, totalRunSec - runElapsedSec))
                        : formatMMSS(runElapsedSec)}
                    </div>
                    <p className="text-sm text-muted">{exercise.prescription}</p>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
                      <div
                        className="h-full rounded-full bg-accent transition-all duration-200"
                        style={{
                          width: `${Math.min(100, (runElapsedSec / Math.max(1, totalRunSec)) * 100)}%`,
                        }}
                      />
                    </div>
                    {exercise.note && (
                      <p className="text-xs text-muted">{exercise.note}</p>
                    )}
                  </>
                )}
              </div>
            )}

            {/* ─── STRENGTH REST PANEL ─── */}
            {exercise.category === 'strength' && resting && (
              <div className="space-y-4 text-center">
                <span className="inline-block rounded-full bg-success-soft px-3 py-1 text-xs font-semibold uppercase tracking-wide text-success">
                  Rest Between Sets • Next: Set {currentSetNum} of {effectiveSets}
                </span>
                <div className="text-6xl font-bold tracking-tight text-main tabular-nums">
                  {formatMMSS(Math.ceil(restRemainingSec))}
                </div>
                <p className="text-xs text-muted">
                  Chime sounds at 3, 2, 1 before your next set starts.
                </p>
                <div className="flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRestRemainingSec((s) => s + 15)}
                    className="inline-flex items-center gap-1 rounded-xl border border-sand bg-surface px-4 py-2 text-xs font-semibold text-main hover:border-sand-strong"
                  >
                    <Plus className="h-3.5 w-3.5" /> 15s
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResting(false);
                      setRestRemainingSec(exercise.restSeconds ?? 60);
                      setTempoMs(0);
                      setHoldElapsedSec(0);
                      soundCues.goChime(audioEnabled);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white"
                  >
                    <SkipForward className="h-3.5 w-3.5" /> Skip Rest
                  </button>
                </div>
              </div>
            )}

            {/* ─── STRENGTH ACTIVE PANEL (3-2-1 or Static Hold) ─── */}
            {exercise.category === 'strength' && !resting && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-main border border-sand">
                    Set {Math.min(currentSetNum, effectiveSets)} of {effectiveSets}
                    {isDeloadWeek && exercise.sets && effectiveSets < exercise.sets && (
                      <span className="ml-1 text-warning">(Deload)</span>
                    )}
                  </span>
                  <span className="text-xs font-medium text-muted">
                    Rest: {exercise.restSeconds ?? 60}s • Target: {exercise.repsLabel}
                  </span>
                </div>

                {exercise.isStaticHold ? (
                  <div className="text-center">
                    {holdSide === 'transition' ? (
                      <>
                        <div className="text-sm font-semibold uppercase tracking-wide text-accent">
                          Switch Sides
                        </div>
                        <div className="my-2 text-4xl font-bold text-main">5s Transition</div>
                      </>
                    ) : (
                      <>
                        <div className="text-6xl font-bold tracking-tight text-main tabular-nums">
                          {formatMMSS(Math.max(0, (exercise.holdSeconds ?? 45) - holdElapsedSec))}
                        </div>
                        <div className="mt-1 text-xs font-medium uppercase tracking-wide text-muted">
                          {exercise.unilateral ? `${holdSide} side hold` : 'Isometric hold'}
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3 text-center">
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'lower', label: 'Lower', sec: '3s' },
                          { id: 'hold', label: 'Pause', sec: '2s' },
                          { id: 'lift', label: 'Lift', sec: '1s' },
                        ] as const
                      ).map((phase) => {
                        const active = isRunning && tempoStage === phase.id;
                        return (
                          <div
                            key={phase.id}
                            className={`rounded-2xl border py-2.5 transition-all ${
                              active
                                ? 'border-accent bg-accent text-white shadow-xs'
                                : 'border-sand bg-surface text-muted'
                            }`}
                          >
                            <div className="text-[11px] font-semibold uppercase tracking-wider">
                              {phase.label}
                            </div>
                            <div className="text-lg font-bold tabular-nums">{phase.sec}</div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-baseline justify-center gap-3 pt-1">
                      <span className="text-5xl font-bold text-main tabular-nums">{repCount}</span>
                      <span className="text-sm font-medium text-muted">
                        reps paced ({isRunning ? `${tempoCountdown}s` : 'paused'})
                      </span>
                    </div>
                  </div>
                )}

                {/* Rep / Hold Logger + Finish Set */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sand bg-surface/70 p-3">
                  <div className="flex items-center gap-2">
                    <label htmlFor="set-log-input" className="text-xs font-medium text-muted">
                      Log {exercise.isStaticHold ? 'sec' : 'reps'}:
                    </label>
                    <input
                      id="set-log-input"
                      type="number"
                      min={0}
                      max={300}
                      value={logValue}
                      onChange={(e) => setLogValue(e.target.value)}
                      className="w-20 rounded-xl border border-sand bg-elevated px-2.5 py-1.5 text-center text-sm font-semibold text-main tabular-nums outline-none focus:border-accent"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleFinishSet}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-success px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {currentSetNum >= effectiveSets ? 'Finish Final Set' : 'Finish Set & Rest'}
                  </button>
                </div>

                {/* Current & Previous session logs */}
                {(loggedSetsForExercise.length > 0 || previousSets.length > 0) && (
                  <div className="flex flex-col gap-1 text-xs text-muted">
                    {loggedSetsForExercise.length > 0 && (
                      <div>
                        <span className="font-semibold text-success">Today: </span>
                        {loggedSetsForExercise
                          .map((s) => `S${s.setNumber}: ${s.value}${s.unit === 'sec' ? 's' : ''}`)
                          .join(' • ')}
                      </div>
                    )}
                    {previousSets.length > 0 && (
                      <div>
                        <span className="font-semibold text-main">Last session: </span>
                        {previousSets
                          .map((s) => `S${s.setNumber}: ${s.value}${s.unit === 'sec' ? 's' : ''}`)
                          .join(' • ')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ─── DEEP YOGA & CONTRACT-RELAX PANEL ─── */}
            {isYoga && (
              <div className="space-y-4 text-center">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {exercise.unilateral && (
                    <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold uppercase tracking-wide text-accent">
                      {yogaSide === 'transition'
                        ? '5s Side Transition'
                        : `${yogaSide} side`}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sand bg-surface px-3 py-1 text-xs font-medium text-muted">
                    <span
                      className={`inline-block h-2.5 w-2.5 rounded-full bg-success ${
                        isRunning ? 'animate-breathe-ring' : 'opacity-45'
                      }`}
                    />
                    <Wind className="h-3 w-3 text-success" />
                    {breathLabel}
                  </span>
                </div>

                <div className="text-6xl font-bold tracking-tight text-main tabular-nums">
                  {formatMMSS(yogaRemaining)}
                </div>

                {/* Subtle breathing pacer bar */}
                <div className="mx-auto flex max-w-xs items-center gap-3">
                  <span className="text-[11px] font-medium text-muted">4s In</span>
                  <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-surface">
                    <div
                      className={`h-full rounded-full bg-accent transition-all duration-300 ${
                        isRunning ? 'opacity-90' : 'opacity-40'
                      }`}
                      style={{
                        width: `${breathSec < 4 ? (breathSec / 4) * 100 : ((10 - breathSec) / 6) * 100}%`,
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-muted">6s Out</span>
                </div>

                {activeCueBanner && (
                  <div className="rounded-2xl border border-accent/40 bg-accent-soft/60 px-4 py-2.5 text-xs font-medium text-main">
                    {activeCueBanner}
                  </div>
                )}

                {exercise.contractRelax && (
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={contractRelaxEnabled}
                      onChange={(e) => setContractRelaxEnabled(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                    Contract-Relax cues at 30s &amp; 60s
                  </label>
                )}
              </div>
            )}
          </div>

          {/* Primary Play / Pause / Reset Controls */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setIsRunning(false);
                setRunElapsedSec(0);
                setTempoMs(0);
                setRepCount(0);
                setHoldElapsedSec(0);
                setHoldSide('left');
                setResting(false);
                setYogaElapsedSec(0);
                setYogaSide('left');
                setActiveCueBanner(null);
                cr30FiredRef.current = false;
                cr60FiredRef.current = false;
                halfwayFiredRef.current = false;
                lastIntervalIdxRef.current = -1;
              }}
              aria-label="Reset timer"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-sand bg-elevated text-main hover:border-sand-strong"
            >
              <RotateCcw className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={handleTogglePlay}
              className="inline-flex h-14 min-w-[168px] items-center justify-center gap-2 rounded-full bg-accent px-8 text-sm font-semibold text-white shadow-sm hover:opacity-95"
            >
              {isRunning ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              {isRunning ? 'Pause' : resting ? 'Resume Rest' : 'Start Timer'}
            </button>

            <button
              type="button"
              onClick={() =>
                onMarkComplete(exercise.id, !isDone, exercise.estimatedMinutes)
              }
              aria-label={isDone ? 'Mark incomplete' : 'Mark complete'}
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition-colors ${
                isDone
                  ? 'border-success bg-success text-white'
                  : 'border-sand bg-elevated text-main hover:border-success hover:text-success'
              }`}
            >
              <Check className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Sequential Exercise Navigation */}
      <footer className="safe-bottom border-t border-sand bg-elevated px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <button
            type="button"
            disabled={idx === 0}
            onClick={() => setIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-sand bg-surface px-3.5 py-2 text-xs font-semibold text-main disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>

          <div className="truncate text-center text-xs font-medium text-muted">
            {idx < exercises.length - 1 ? `Next: ${exercises[idx + 1].name}` : 'Final exercise of today'}
          </div>

          <button
            type="button"
            disabled={idx >= exercises.length - 1}
            onClick={() => setIdx((i) => Math.min(exercises.length - 1, i + 1))}
            className="inline-flex items-center gap-1 rounded-xl bg-main px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40"
            style={{ backgroundColor: 'var(--text)', color: 'var(--bg)' }}
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </footer>
    </div>
  );
};
