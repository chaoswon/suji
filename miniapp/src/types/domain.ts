export type WeightUnit = 'kg' | 'lb';

export type AppMode = 'demo' | 'account';

export type GoalPhase = 'cut' | 'bulk' | 'maintain';

export type MuscleGroup = '胸' | '背' | '腿' | '肩' | '核心' | '手臂';

export type BodyMetricKey = 'weightKg' | 'bodyFatPct' | 'waistCm' | 'chestCm';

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
  exercises: PlanExerciseTemplate[];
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
  bodyFatPct: number;
  waistCm: number;
  chestCm: number;
  hipCm: number;
  armCm: number;
  thighCm: number;
  note: string;
}

export interface AppPreferences {
  weightUnit: WeightUnit;
  restSeconds: number;
  autoStartRest: boolean;
  vibrateOnComplete: boolean;
}
