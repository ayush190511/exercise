export type ProfileId = 'me' | 'mami';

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

export type MamiSection = 'wakeup' | 'strength' | 'yoga';

export type ProgramPhase = 'Base' | 'Deload' | 'Build' | 'Peak';

/** Complete 50-key 1-to-1 pose dictionary shared by My Plan & Mami's Plan */
export type PoseId =
  // Cardio (3)
  | 'easy_jog'
  | 'interval_run'
  | 'brisk_walk'
  // My Plan Strength (13)
  | 'pushup_slow'
  | 'pike_pushup'
  | 'diamond_pushup'
  | 'doorframe_row'
  | 'reverse_snow_angel'
  | 'prone_ytw'
  | 'bulgarian_split_squat'
  | 'single_leg_glute_bridge'
  | 'hamstring_walkout'
  | 'wall_sit'
  | 'single_leg_calf_raise'
  | 'plank_hollow'
  | 'side_plank'
  // My Plan Yoga (11)
  | 'doorway_chest_stretch'
  | 'pigeon_pose'
  | 'downward_dog'
  | 'crescent_lunge'
  | 'seated_forward_fold'
  | 'deep_squat_hold'
  | 'puppy_pose'
  | 'thoracic_open_book'
  | 'cobra_pose'
  | 'butterfly_fold'
  | 'supine_twist'
  // Mami's Plan Mat-Only Additions (23)
  | 'neck_shoulder_rolls'
  | 'cat_cow'
  | 'surya_namaskar'
  | 'arm_wrist_circles'
  | 'standing_side_bend'
  | 'hip_ankle_circles'
  | 'gentle_standing_fold'
  | 'overhead_arm_sweeps'
  | 'bodyweight_squat'
  | 'glute_bridge'
  | 'glute_bridge_hold'
  | 'knee_pushup'
  | 'seated_cactus_squeeze'
  | 'bird_dog'
  | 'standing_calf_raise'
  | 'seated_clasped_chest_opener'
  | 'childs_pose'
  | 'thread_the_needle'
  | 'knees_to_chest'
  | 'reclined_figure_4'
  | 'seated_spinal_twist'
  | 'reclined_hamstring'
  | 'savasana_breathing';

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
  | 'groin'
  | 'neck';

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
  poseId: PoseId;
  prescription: string;
  estimatedMinutes: number;
  sets?: number;
  repsLabel?: string;
  isStaticHold?: boolean;
  holdSeconds?: number;
  restSeconds?: number;
  tempo?: '3-2-1';
  unilateral?: boolean;
  sideLabel?: string;
  runDurationMinutes?: number;
  isIntervalRun?: boolean;
  intervals?: IntervalSegment[];
  note?: string;
  progressionTrigger?: string;
  nextVariation?: string;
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

export interface MamiExerciseItem {
  id: string;
  name: string;
  section: MamiSection;
  poseId: PoseId;
  prescription: string;
  /** 'timer' = gentle countdown (with optional Left/Right switch); 'reps' = calm tap-to-advance sets */
  mode: 'timer' | 'reps';
  durationSec?: number;
  sets?: number;
  repsLabel?: string;
  unilateral?: boolean;
  sideLabel?: string;
  note?: string;
  /** Estimated minutes contribution */
  estimatedMinutes: number;
}

export interface MamiDayPlan {
  day: DayOfWeek;
  shortLabel: string;
  label: string;
  title: string;
  subtitle: string;
  totalMinutes: number;
  recoveryNote?: string;
  exercises: MamiExerciseItem[];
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
  id: PoseId;
  name: string;
  category: ExerciseCategory;
  /** Used to group poses in Mami's Pose Guide */
  inMamiPlan?: boolean;
  inMyPlan?: boolean;
  prop: PropType;
  targetZones: MuscleZone[];
  zoneLabel: string;
  keyframes: [MannequinFrame, MannequinFrame, MannequinFrame];
  cycleMs: number;
  holdPeak?: boolean;
  cues: string[];
  progressionTrigger?: string;
  nextVariation?: string;
  propConfig?: {
    wallX?: number;
    doorX?: number;
    chairX?: number;
    chairY?: number;
  };
}

export interface SetLogEntry {
  setNumber: number;
  value: number;
  unit: 'reps' | 'sec';
  completedAt: string;
}

export interface DayLog {
  completedExerciseIds: string[];
  runCompleted?: boolean;
  minutesCompleted: number;
  setLogs: Record<string, SetLogEntry[]>;
  notes?: string;
  nutrition: {
    caloriesHit: boolean;
    proteinHit: boolean;
    hydrationMl: number;
    sleepHit: boolean;
  };
  updatedAt: string;
}

export interface MamiDayLog {
  completedExerciseIds: string[];
  expressCompleted?: boolean;
  minutesCompleted: number;
  updatedAt: string;
}

export interface WeighInEntry {
  date: string;
  weightKg: number;
  note?: string;
}

export interface AppSettings {
  programStartDate: string;
  timeSlotOption: TimeSlotOption;
  theme: ThemeMode;
  audioEnabled: boolean;
  voiceCuesEnabled: boolean;
  saturdayOverrides: Record<string, SaturdayMode>;
  /** Optional simulated local date (YYYY-MM-DD) for testing Sat Off/Work, intervals & Deload weeks */
  simulatedDate: string | null;
  targetStartWeightKg: number;
  targetEndWeightKg: number;
  dailyWaterGoalMl: number;
}

export interface FitnessStore {
  version: number;
  activeProfile: ProfileId;
  settings: AppSettings;
  logs: Record<string, DayLog>;
  mamiLogs: Record<string, MamiDayLog>;
  weighIns: WeighInEntry[];
  progressionNotes: Record<string, string>;
}

export interface ComputedWeekContext {
  todayStr: string;
  todayDay: DayOfWeek;
  isSimulated: boolean;
  mondayDate: Date;
  mondayStr: string;
  saturdayDate: Date;
  saturdayStr: string;
  saturdayOrdinal: number;
  saturdayMode: SaturdayMode;
  saturdayIsOverridden: boolean;
  defaultSaturdayMode: SaturdayMode;
  programWeek: number;
  rawProgramWeek: number;
  phase: ProgramPhase;
  isDeloadWeek: boolean;
  extraLongRunMinutes: number;
  daysUntilStart: number;
  programCompleted: boolean;
}
