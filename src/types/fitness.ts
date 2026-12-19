export type DayOfWeek =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export type NavTab = 'today' | 'week' | 'lab' | 'tracker';

export type ThemeMode = 'light' | 'dark';

export type TimeSlotOption = 'A' | 'B';

export type SaturdayMode = 'off' | 'work';

export type ExerciseCategory = 'run' | 'strength' | 'yoga';

export type ProgramPhase = 'Base' | 'Deload' | 'Build' | 'Peak';

export type PoseKey =
  // Runs & Cardio (3)
  | 'steady-jog'
  | 'fast-interval-stride'
  | 'brisk-walk'
  // Strength (14)
  | 'slow-tempo-pushup'
  | 'pike-pushup'
  | 'diamond-pushup'
  | 'doorframe-row'
  | 'reverse-snow-angel'
  | 'prone-ytw'
  | 'bulgarian-split-squat'
  | 'single-leg-glute-bridge'
  | 'single-leg-hamstring-walkout'
  | 'isometric-wall-sit'
  | 'single-leg-calf-raise'
  | 'plank'
  | 'hollow-body-hold'
  | 'side-plank'
  // Yoga / Flexibility (12)
  | 'doorway-chest-stretch'
  | 'pigeon-pose'
  | 'downward-dog'
  | 'downward-dog-heel-pedals'
  | 'crescent-lunge-reach'
  | 'seated-forward-fold'
  | 'deep-resting-squat'
  | 'puppy-pose'
  | 'thoracic-open-book'
  | 'cobra-pose'
  | 'butterfly-fold'
  | 'supine-twist';

export type PropType = 'mat' | 'chair' | 'doorframe' | 'wall' | 'ground';

export type MuscleZone =
  | 'chest'
  | 'shoulders'
  | 'triceps'
  | 'wrists'
  | 'upper-back'
  | 'lats'
  | 'core'
  | 'obliques'
  | 'glutes'
  | 'hips'
  | 'quads'
  | 'knees'
  | 'hamstrings'
  | 'calves'
  | 'achilles'
  | 'spine'
  | 'groin';

export interface IntervalSegment {
  label: string;
  phase: 'warmup' | 'hard' | 'easy' | 'cooldown';
  durationSec: number;
  cue: string;
}

export interface ExerciseItem {
  id: string;
  name: string;
  category: ExerciseCategory;
  poseKey: PoseKey;
  /** Human-readable prescription shown in cards */
  prescription: string;
  /** Estimated minutes for this exercise */
  estimatedMinutes: number;
  /** For strength exercises */
  sets?: number;
  repsLabel?: string;
  isStaticHold?: boolean;
  holdSeconds?: number;
  restSeconds?: number;
  tempo?: '3-2-1';
  /** For yoga & unilateral movements */
  unilateral?: boolean;
  sideLabel?: string;
  /** For run / cardio */
  runDurationMinutes?: number;
  isIntervalRun?: boolean;
  intervals?: IntervalSegment[];
  /** Optional contextual tip */
  note?: string;
  /** Progression hint when top reps are achieved */
  progressionTrigger?: string;
  nextVariation?: string;
  /** Whether contract-relax cue applies (yoga) */
  contractRelax?: boolean;
}

export interface DayPlan {
  day: DayOfWeek;
  shortLabel: string;
  label: string;
  variant?: SaturdayMode;
  title: string;
  subtitle: string;
  focusTag: string;
  totalMinutes: number;
  isRecoveryDay?: boolean;
  cardioNote?: string;
  exercises: ExerciseItem[];
}

export interface JointPoint {
  x: number;
  y: number;
}

export interface MannequinFrame {
  head: JointPoint;
  neck: JointPoint;
  shoulderL: JointPoint;
  shoulderR: JointPoint;
  elbowL: JointPoint;
  elbowR: JointPoint;
  handL: JointPoint;
  handR: JointPoint;
  hip: JointPoint;
  kneeL: JointPoint;
  kneeR: JointPoint;
  ankleL: JointPoint;
  ankleR: JointPoint;
  footL: JointPoint;
  footR: JointPoint;
}

export interface PoseDefinition {
  key: PoseKey;
  name: string;
  category: ExerciseCategory;
  prop: PropType;
  targetZones: MuscleZone[];
  zoneLabel: string;
  /** 0 = start/top, 0.5 = bottom/peak, 1 = end/return (or cyclic for locomotion) */
  keyframes: [MannequinFrame, MannequinFrame, MannequinFrame];
  /** Default animation cycle duration in ms at 1x speed */
  cycleMs: number;
  /** Whether to hold briefly at keyframe[1] (bottom/peak) in free preview */
  holdPeak?: boolean;
  /** Optional highlight joint coordinates mapped from frame */
  highlightPoints: (keyof MannequinFrame | 'torsoMid' | 'pelvis')[];
  cues: string[];
  progressionTrigger?: string;
  nextVariation?: string;
  /** Optional prop rendering tweak */
  propConfig?: {
    wallX?: number;
    doorX?: number;
    chairX?: number;
    chairY?: number;
  };
}

export interface SetLogEntry {
  setNumber: number;
  value: number; // reps or seconds held
  unit: 'reps' | 'sec';
  completedAt: string;
}

export interface DayLog {
  completedExerciseIds: string[];
  runCompleted?: boolean;
  minutesCompleted: number;
  /** exerciseId -> logged sets */
  setLogs: Record<string, SetLogEntry[]>;
  notes?: string;
  nutrition: {
    caloriesHit: boolean;
    proteinHit: boolean;
    hydrationMl: number; // goal 3500
    sleepHit: boolean;
  };
  updatedAt: string;
}

export interface WeighInEntry {
  date: string; // YYYY-MM-DD local
  weightKg: number;
  note?: string;
}

export interface AppSettings {
  programStartDate: string; // YYYY-MM-DD (Monday of Week 1)
  timeSlotOption: TimeSlotOption;
  theme: ThemeMode;
  audioEnabled: boolean;
  voiceCuesEnabled: boolean;
  /** Keyed by Saturday's YYYY-MM-DD date -> override mode */
  saturdayOverrides: Record<string, SaturdayMode>;
  targetStartWeightKg: number;
  targetEndWeightKg: number;
  dailyWaterGoalMl: number;
}

export interface FitnessStore {
  version: number;
  settings: AppSettings;
  /** Keyed by local YYYY-MM-DD */
  logs: Record<string, DayLog>;
  weighIns: WeighInEntry[];
  /** Keyed by exercise name or poseKey */
  progressionNotes: Record<string, string>;
}

export interface ComputedWeekContext {
  todayStr: string;
  todayDay: DayOfWeek;
  mondayDate: Date;
  mondayStr: string;
  saturdayDate: Date;
  saturdayStr: string;
  saturdayOrdinal: number; // 1..5
  saturdayMode: SaturdayMode;
  saturdayIsOverridden: boolean;
  defaultSaturdayMode: SaturdayMode;
  programWeek: number; // 1..16 (clamped)
  rawProgramWeek: number;
  phase: ProgramPhase;
  isDeloadWeek: boolean;
  extraLongRunMinutes: number; // +5 min every 2 weeks toward 40 min
  daysUntilStart: number;
  programCompleted: boolean;
}
