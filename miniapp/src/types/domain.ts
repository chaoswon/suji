export type WeightUnit = 'kg' | 'lb';

export type AppMode = 'demo' | 'account';

export type GoalPhase = 'cut' | 'bulk' | 'maintain';

export type MuscleGroup = '胸' | '背' | '腿' | '肩' | '核心' | '手臂';

export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type BodyMetricKey = 'weightKg' | 'bodyFatPct' | 'waistCm' | 'chestCm';

export interface AuthSession {
  isLoggedIn: boolean;
  wechatCode?: string;
  loggedInAt?: number;
}

export interface UserProfile {
  nickname: string;
  avatarInitials: string;
  gender: '男' | '女' | '保密';
  heightCm: number;
  age: number;
  experience: string;
  isWechatLinked: boolean;
  phoneMasked: string;
}

export interface StageGoal {
  phase: GoalPhase;
  startWeightKg: number;
  targetWeightKg: number;
  targetBodyFatPct: number;
  weeklySessions: number;
}

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: string;
  cue: string;
  isCustom?: boolean;
}

export interface PlanExerciseTemplate {
  exerciseId: string;
  targetSets: number;
  targetReps: string;
  defaultWeightKg: number;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  subtitle: string;
  focus: MuscleGroup[];
  estimatedMinutes: number;
  weekdays: Weekday[];
  exercises: PlanExerciseTemplate[];
}

export interface SplitBlueprintDay {
  name: string;
  subtitle: string;
  estimatedMinutes: number;
  weekdays: Weekday[];
  exercises: PlanExerciseTemplate[];
}

export interface SplitBlueprint {
  id: string;
  name: string;
  summary: string;
  daysPerWeek: number;
  plans: SplitBlueprintDay[];
}

export interface WorkoutSet {
  id: string;
  weightKg: number;
  reps: number;
  completed: boolean;
}

export interface SessionExercise {
  id: string;
  exerciseId: string;
  name: string;
  muscleGroup: MuscleGroup;
  sets: WorkoutSet[];
}

export interface PrAchievement {
  exerciseId: string;
  exerciseName: string;
  weightKg: number;
  reps: number;
  previousWeightKg: number | null;
  previousReps: number | null;
}

export interface WorkoutSession {
  id: string;
  title: string;
  planId: string | null;
  dateKey: string;
  startedAt: number;
  finishedAt: number;
  durationSec: number;
  totalVolumeKg: number;
  completedSets: number;
  exercises: SessionExercise[];
  newPrs: PrAchievement[];
  note: string;
}

export interface ActiveWorkout {
  id: string;
  title: string;
  planId: string | null;
  startedAt: number;
  exercises: SessionExercise[];
  restEndMs: number | null;
}

export interface BodyRecord {
  id: string;
  date: string;
  weightKg: number;
  bodyFatPct: number | null;
  waistCm: number | null;
  chestCm: number | null;
  hipCm: number | null;
  armCm: number | null;
  thighCm: number | null;
  note: string;
}

export interface AppPreferences {
  weightUnit: WeightUnit;
  restSeconds: number;
  autoStartRest: boolean;
  vibrateOnComplete: boolean;
}
