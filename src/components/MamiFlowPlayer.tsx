import React, { useEffect, useState } from 'react';
import {
  X,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Check,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  Sun,
  Wind,
  RotateCcw,
} from 'lucide-react';
import type { MamiExerciseItem, MamiSection } from '../types/fitness';
import { MannequinGuide } from './MannequinGuide';
import { formatMMSS } from '../lib/dateEngine';
import { soundCues, unlockAudio } from '../lib/audio';
import { useWakeLock } from '../lib/wakeLock';

interface MamiFlowPlayerProps {
  title: string;
  exercises: MamiExerciseItem[];
  initialIndex: number;
  completedIds: string[];
  audioEnabled: boolean;
  voiceCuesEnabled: boolean;
  onToggleAudio: () => void;
  onToggleVoice: () => void;
  onMarkComplete: (exerciseId: string, completed: boolean, minutes: number) => void;
  onFinishSession: () => void;
  onClose: () => void;
}

const SECTION_LABEL: Record<MamiSection, string> = {
  wakeup: 'Gentle Wake-Up',
  strength: 'Light Mat Strength',
  yoga: 'Yoga & Stretching',
};

const POSE_TRANSITION_SEC = 8;
const SIDE_SWITCH_SEC = 5;

export const MamiFlowPlayer: React.FC<MamiFlowPlayerProps> = ({
  title,
  exercises,
  initialIndex,
  completedIds,
  audioEnabled,
  voiceCuesEnabled,
  onToggleAudio,
  onToggleVoice,
  onMarkComplete,
  onFinishSession,
  onClose,
}) => {
  const [idx, setIdx] = useState(initialIndex);
  const exercise = exercises[idx] ?? exercises[0];

  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [side, setSide] = useState<'left' | 'switch' | 'right'>('left');
  const [betweenPoseSec, setBetweenPoseSec] = useState<number | null>(null);
  const [repsSetDone, setRepsSetDone] = useState(0);
  const [sessionDone, setSessionDone] = useState(false);

  const wakeLocked = useWakeLock(isRunning || betweenPoseSec !== null);

  const totalSets = exercise.sets ?? 1;

  // Reset when changing pose
  useEffect(() => {
    setElapsedSec(0);
    setSide('left');
    setRepsSetDone(0);
    soundCues.stopSpeech();
  }, [idx, exercise.id]);

  // Auto-advance between poses (8s gentle transition)
  useEffect(() => {
    if (betweenPoseSec === null) return;
    if (betweenPoseSec <= 0) {
      setBetweenPoseSec(null);
      if (idx < exercises.length - 1) {
        setIdx((i) => i + 1);
        setIsRunning(true);
        const nextEx = exercises[idx + 1];
        soundCues.goChime(audioEnabled);
        soundCues.speak(`Begin ${nextEx.name}`, voiceCuesEnabled, 'female');
      } else {
        setSessionDone(true);
        onFinishSession();
        soundCues.completeChime(audioEnabled);
        soundCues.speak('Morning flow complete. Well done.', voiceCuesEnabled, 'female');
      }
      return;
    }

    const t = window.setTimeout(() => {
      setBetweenPoseSec((s) => (s !== null ? s - 1 : null));
    }, 1000);
    return () => window.clearTimeout(t);
  }, [betweenPoseSec, idx, exercises, audioEnabled, voiceCuesEnabled, onFinishSession]);

  // Timed pose loop
  useEffect(() => {
    if (!isRunning || betweenPoseSec !== null || exercise.mode !== 'timer') return;

    const holdGoal = exercise.durationSec ?? 60;
    const limit = side === 'switch' ? SIDE_SWITCH_SEC : holdGoal;

    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 0.25;
        if (next >= limit) {
          if (exercise.unilateral && side === 'left') {
            setSide('switch');
            soundCues.halfwayChime(audioEnabled);
            soundCues.speak('Gently switch sides', voiceCuesEnabled, 'female');
            return 0;
          }
          if (exercise.unilateral && side === 'switch') {
            setSide('right');
            soundCues.goChime(audioEnabled);
            soundCues.speak('Other side, breathe softly', voiceCuesEnabled, 'female');
            return 0;
          }
          // Exercise complete!
          setIsRunning(false);
          if (!completedIds.includes(exercise.id)) {
            onMarkComplete(exercise.id, true, exercise.estimatedMinutes);
          }
          if (idx < exercises.length - 1) {
            soundCues.halfwayChime(audioEnabled);
            soundCues.speak(
              `Great. Eight seconds to move into ${exercises[idx + 1].name}`,
              voiceCuesEnabled,
              'female'
            );
            setBetweenPoseSec(POSE_TRANSITION_SEC);
          } else {
            setSessionDone(true);
            onFinishSession();
            soundCues.completeChime(audioEnabled);
            soundCues.speak('Wonderful session complete.', voiceCuesEnabled, 'female');
          }
          return limit;
        }
        return next;
      });
    }, 250);

    return () => window.clearInterval(timer);
  }, [
    isRunning,
    betweenPoseSec,
    exercise,
    side,
    idx,
    exercises,
    completedIds,
    audioEnabled,
    voiceCuesEnabled,
    onMarkComplete,
    onFinishSession,
  ]);

  const handleCompleteRepSet = () => {
    unlockAudio();
    const nextCount = repsSetDone + 1;
    setRepsSetDone(nextCount);
    if (nextCount >= totalSets) {
      if (!completedIds.includes(exercise.id)) {
        onMarkComplete(exercise.id, true, exercise.estimatedMinutes);
      }
      if (idx < exercises.length - 1) {
        soundCues.halfwayChime(audioEnabled);
        soundCues.speak(`Lovely. Eight seconds to rest before ${exercises[idx + 1].name}`, voiceCuesEnabled, 'female');
        setBetweenPoseSec(POSE_TRANSITION_SEC);
      } else {
        setSessionDone(true);
        onFinishSession();
        soundCues.completeChime(audioEnabled);
        soundCues.speak('Wonderful session complete.', voiceCuesEnabled);
      }
    } else {
      soundCues.tick(audioEnabled);
      soundCues.speak(`Set ${nextCount} complete. Take a gentle breath.`, voiceCuesEnabled, 'female');
    }
  };

  const handleJumpNext = () => {
    setBetweenPoseSec(null);
    setIsRunning(false);
    if (idx < exercises.length - 1) {
      setIdx((i) => i + 1);
    } else {
      setSessionDone(true);
      onFinishSession();
    }
  };

  const holdGoal = side === 'switch' ? SIDE_SWITCH_SEC : exercise.durationSec ?? 60;
  const remainingSec = Math.max(0, holdGoal - elapsedSec);
  const progressPct = Math.min(100, (elapsedSec / Math.max(1, holdGoal)) * 100);
  const breathSec = elapsedSec % 10;
  const breathText = breathSec < 4 ? 'Inhale gently…' : 'Exhale slowly…';
  const nextPose = idx < exercises.length - 1 ? exercises[idx + 1] : null;
  const isDone = completedIds.includes(exercise.id);

  if (sessionDone) {
    return (
      <div
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-app px-6 text-center"
        role="dialog"
        aria-modal="true"
      >
        <div className="max-w-sm space-y-5 rounded-3xl border border-success/40 bg-elevated p-8 shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success-soft text-success">
            <Check className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-main">Well Done</h2>
          <p className="text-base leading-relaxed text-muted">
            You completed <strong className="text-main">{title}</strong>. Take a sip of water and enjoy the calm warmth in your body.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl bg-success px-6 py-4 text-base font-semibold text-white"
          >
            Back to Today
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-app"
      role="dialog"
      aria-modal="true"
      aria-label={`Guided flow: ${exercise.name}`}
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between border-b border-sand bg-elevated px-4 py-3.5 sm:px-6">
        <div className="min-w-0 flex-1 pr-3">
          <div className="flex items-center gap-2 text-xs font-medium text-success">
            <span>{SECTION_LABEL[exercise.section]}</span>
            <span>•</span>
            <span>
              {idx + 1} of {exercises.length}
            </span>
            {wakeLocked && (
              <>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Sun className="h-3.5 w-3.5" /> On
                </span>
              </>
            )}
          </div>
          <h2 className="truncate text-lg font-bold tracking-tight text-main sm:text-xl">
            {betweenPoseSec !== null ? 'Gentle Transition' : exercise.name}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={audioEnabled ? 'Mute gentle chimes' : 'Enable gentle chimes'}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-sand bg-surface text-main"
          >
            {audioEnabled ? <Volume2 className="h-4.5 w-4.5" /> : <VolumeX className="h-4.5 w-4.5 text-muted" />}
          </button>
          <button
            type="button"
            onClick={onToggleVoice}
            aria-label={voiceCuesEnabled ? 'Disable voice cues' : 'Enable voice cues'}
            className={`flex h-10 w-10 items-center justify-center rounded-full border ${
              voiceCuesEnabled ? 'border-success bg-success-soft text-success' : 'border-sand bg-surface text-muted'
            }`}
          >
            {voiceCuesEnabled ? <Mic className="h-4.5 w-4.5" /> : <MicOff className="h-4.5 w-4.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              soundCues.stopSpeech();
              onClose();
            }}
            aria-label="Close guided flow"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-sand bg-surface text-main"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-5">
          {betweenPoseSec !== null && nextPose ? (
            <div className="space-y-5 text-center">
              <div className="rounded-3xl border border-success/40 bg-success-soft/45 p-8">
                <p className="text-sm font-semibold uppercase tracking-wide text-success">
                  Next Pose in
                </p>
                <div className="my-3 text-7xl font-bold text-main tabular-nums">
                  {betweenPoseSec}s
                </div>
                <h3 className="text-2xl font-bold text-main">{nextPose.name}</h3>
                <p className="mt-1 text-base text-muted">{nextPose.prescription}</p>
              </div>
              <MannequinGuide poseId={nextPose.poseId} calmMode size="md" badgeLabel="Preview" />
              <button
                type="button"
                onClick={() => setBetweenPoseSec(0)}
                className="rounded-2xl bg-success px-8 py-4 text-base font-semibold text-white"
              >
                Start Next Pose Now
              </button>
            </div>
          ) : (
            <>
              <MannequinGuide
                poseId={exercise.poseId}
                calmMode
                size="lg"
                paused={!isRunning && exercise.mode === 'timer' && elapsedSec === 0}
                badgeLabel={
                  exercise.unilateral && exercise.mode === 'timer'
                    ? side === 'switch'
                      ? 'Switch Sides'
                      : `${side.toUpperCase()} SIDE`
                    : SECTION_LABEL[exercise.section]
                }
              />

              <div className="rounded-3xl border border-sand bg-elevated p-6 text-center shadow-xs">
                {exercise.mode === 'timer' ? (
                  <div className="space-y-4">
                    {/* Calming nasal breathing visual ring */}
                    <div className="flex items-center justify-center gap-3">
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-success ${
                          isRunning ? 'animate-breathe-ring' : 'opacity-45'
                        }`}
                      />
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
                        <Wind className="h-4 w-4" />
                        {side === 'switch' ? 'Settle gently on the other side' : breathText}
                      </span>
                    </div>

                    <div className="text-6xl font-bold tracking-tight text-main tabular-nums sm:text-7xl">
                      {formatMMSS(Math.ceil(remainingSec))}
                    </div>

                    <p className="text-base text-muted">{exercise.prescription}</p>

                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface">
                      <div
                        className="h-full rounded-full bg-success transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="text-sm font-semibold uppercase tracking-wide text-accent">
                      Take your time • No countdown pressure
                    </div>
                    <div className="text-4xl font-bold text-main sm:text-5xl">
                      {exercise.repsLabel ?? 'Gentle Reps'}
                    </div>
                    <p className="text-base text-muted">
                      Set {Math.min(repsSetDone + 1, totalSets)} of {totalSets}
                    </p>

                    <div className="flex justify-center gap-2.5 py-1">
                      {Array.from({ length: totalSets }, (_, i) => (
                        <span
                          key={i}
                          className={`h-3 w-12 rounded-full transition-colors ${
                            i < repsSetDone ? 'bg-success' : 'bg-surface border border-sand-strong'
                          }`}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleCompleteRepSet}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-success px-6 py-4 text-base font-semibold text-white shadow-xs hover:opacity-95 sm:w-auto sm:min-w-[260px]"
                    >
                      <Check className="h-5 w-5" />
                      {repsSetDone + 1 >= totalSets ? 'Done with This Move' : `Finished Set ${repsSetDone + 1}`}
                    </button>
                  </div>
                )}

                {exercise.note && (
                  <p className="mt-4 border-t border-sand pt-3 text-sm leading-relaxed text-muted">
                    {exercise.note}
                  </p>
                )}
              </div>

              {/* Controls for timed poses */}
              {exercise.mode === 'timer' && (
                <div className="flex items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setIsRunning(false);
                      setElapsedSec(0);
                      setSide('left');
                    }}
                    aria-label="Restart pose"
                    className="flex h-13 w-13 items-center justify-center rounded-full border border-sand bg-elevated text-main"
                  >
                    <RotateCcw className="h-5 w-5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      unlockAudio();
                      setIsRunning((v) => !v);
                    }}
                    className="inline-flex h-15 min-w-[190px] items-center justify-center gap-2.5 rounded-full bg-success px-8 text-base font-semibold text-white shadow-xs"
                  >
                    {isRunning ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                    {isRunning ? 'Pause' : 'Start Timer'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onMarkComplete(exercise.id, !isDone, exercise.estimatedMinutes)
                    }
                    aria-label={isDone ? 'Mark incomplete' : 'Mark complete'}
                    className={`flex h-13 w-13 items-center justify-center rounded-full border ${
                      isDone
                        ? 'border-success bg-success text-white'
                        : 'border-sand bg-elevated text-main'
                    }`}
                  >
                    <Check className="h-5 w-5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Generous Bottom Pose Stepper */}
      <footer className="safe-bottom border-t border-sand bg-elevated px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <button
            type="button"
            disabled={idx === 0}
            onClick={() => {
              setBetweenPoseSec(null);
              setIsRunning(false);
              setIdx((i) => Math.max(0, i - 1));
            }}
            className="inline-flex items-center gap-1 rounded-2xl border border-sand bg-surface px-4 py-3 text-sm font-semibold text-main disabled:opacity-35"
          >
            <ChevronLeft className="h-5 w-5" /> Back
          </button>

          <span className="truncate text-center text-xs font-medium text-muted">
            {nextPose ? `Next: ${nextPose.name}` : 'Last pose of today'}
          </span>

          <button
            type="button"
            onClick={handleJumpNext}
            className="inline-flex items-center gap-1 rounded-2xl px-4 py-3 text-sm font-semibold"
            style={{ backgroundColor: 'var(--text)', color: 'var(--bg)' }}
          >
            {nextPose ? 'Next' : 'Finish'} <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </footer>
    </div>
  );
};
