import type {
  AppPreferences,
  BodyRecord,
  Exercise,
  MuscleGroup,
  PrAchievement,
  SessionExercise,
  StageGoal,
  UserProfile,
  WorkoutPlan,
  WorkoutSession,
  WorkoutSet,
} from '../types/domain'
import { daysAgoDateKey, parseDateKey, toDateKey } from '../utils/format'

export interface SeedData {
  profile: UserProfile
  goal: StageGoal
  preferences: AppPreferences
  exercises: Exercise[]
  plans: WorkoutPlan[]
  sessions: WorkoutSession[]
  bodyRecords: BodyRecord[]
}

interface SeedSetSpec {
  weightKg: number
  reps: number
  completed?: boolean
}

interface SeedExerciseSpec {
  exerciseId: string
  sets: SeedSetSpec[]
}

interface SeedSessionSpec {
  daysAgo: number
  hour: number
  title: string
  planId: string | null
  durationSec: number
  exercises: SeedExerciseSpec[]
}

const EXERCISES: Exercise[] = [
  {
    id: 'ex-bench-barbell',
    name: '杠铃卧推',
    muscleGroup: '胸',
    equipment: '杠铃',
    cue: '肩胛下沉收紧，杠铃落至下胸位置，肘部与躯干约呈 45 度。',
  },
  {
    id: 'ex-incline-db-press',
    name: '上斜哑铃卧推',
    muscleGroup: '胸',
    equipment: '哑铃',
    cue: '靠背调至 30 度，推起时呼气，下放时保持三秒离心控制。',
  },
  {
    id: 'ex-cable-fly',
    name: '绳索夹胸',
    muscleGroup: '胸',
    equipment: '绳索',
    cue: '手肘微屈保持固定，用胸肌内侧完成夹合，顶峰停顿一秒。',
  },
  {
    id: 'ex-lat-pulldown',
    name: '高位下拉',
    muscleGroup: '背',
    equipment: '绳索',
    cue: '先沉肩再屈肘，拉至锁骨上方，避免身体后仰借力。',
  },
  {
    id: 'ex-barbell-row',
    name: '俯身杠铃划船',
    muscleGroup: '背',
    equipment: '杠铃',
    cue: '髋部折叠保持背部平直，杠铃沿大腿拉向肚脐方向。',
  },
  {
    id: 'ex-seated-row',
    name: '坐姿器械划船',
    muscleGroup: '背',
    equipment: '器械',
    cue: '胸口贴紧支撑垫，向后拉时肩胛骨主动向脊柱靠拢。',
  },
  {
    id: 'ex-back-squat',
    name: '杠铃深蹲',
    muscleGroup: '腿',
    equipment: '杠铃',
    cue: '双脚略宽于肩，膝盖与脚尖同向，蹲至大腿与地面平行。',
  },
  {
    id: 'ex-romanian-deadlift',
    name: '罗马尼亚硬拉',
    muscleGroup: '腿',
    equipment: '杠铃',
    cue: '保持小腿垂直，臀部向后推，感受腘绳肌拉伸后发力起身。',
  },
  {
    id: 'ex-leg-press',
    name: '腿举',
    muscleGroup: '腿',
    equipment: '器械',
    cue: '下放至髋部允许的最大幅度，脚掌全掌发力推回，膝盖不锁死。',
  },
  {
    id: 'ex-walking-lunge',
    name: '行走弓步',
    muscleGroup: '腿',
    equipment: '哑铃',
    cue: '前脚踩稳后垂直下蹲，后膝轻触地面后蹬起向前。',
  },
  {
    id: 'ex-seated-ohp',
    name: '坐姿哑铃推举',
    muscleGroup: '肩',
    equipment: '哑铃',
    cue: '核心收紧贴住靠背，推起至头顶正上方，下放至耳侧。',
  },
  {
    id: 'ex-lateral-raise',
    name: '哑铃侧平举',
    muscleGroup: '肩',
    equipment: '哑铃',
    cue: '肘部微屈领先抬起，抬至与肩同高，避免耸肩。',
  },
  {
    id: 'ex-face-pull',
    name: '绳索面拉',
    muscleGroup: '肩',
    equipment: '绳索',
    cue: '绳索拉向面部两侧，手肘高于手腕，强化后束与肩袖。',
  },
  {
    id: 'ex-plank',
    name: '平板支撑',
    muscleGroup: '核心',
    equipment: '自重',
    cue: '手肘位于肩正下方，头背臀呈一条直线，保持自然呼吸。',
  },
  {
    id: 'ex-hanging-leg-raise',
    name: '悬垂举腿',
    muscleGroup: '核心',
    equipment: '自重',
    cue: '身体避免摆动，卷动骨盆将双腿抬至水平以上。',
  },
  {
    id: 'ex-cable-crunch',
    name: '绳索卷腹',
    muscleGroup: '核心',
    equipment: '绳索',
    cue: '固定髋部，用腹肌带动脊柱逐节弯曲，下放时充分伸展。',
  },
  {
    id: 'ex-barbell-curl',
    name: '杠铃弯举',
    muscleGroup: '手臂',
    equipment: '杠铃',
    cue: '大臂夹紧身体两侧，顶峰收缩一秒，下放全程控制。',
  },
  {
    id: 'ex-tricep-pushdown',
    name: '绳索下压',
    muscleGroup: '手臂',
    equipment: '绳索',
    cue: '手肘固定在身体两侧，下压至手臂完全伸直并向外展开绳索。',
  },
]

const PLANS: WorkoutPlan[] = [
  {
    id: 'plan-lower',
    name: '下肢力量',
    subtitle: '臀腿复合动作，稳固下肢动力链',
    focus: ['腿', '核心'],
    estimatedMinutes: 50,
    exercises: [
      { exerciseId: 'ex-back-squat', targetSets: 4, targetReps: '8', defaultWeightKg: 60 },
      { exerciseId: 'ex-romanian-deadlift', targetSets: 4, targetReps: '10', defaultWeightKg: 55 },
      { exerciseId: 'ex-leg-press', targetSets: 3, targetReps: '12', defaultWeightKg: 100 },
      { exerciseId: 'ex-walking-lunge', targetSets: 3, targetReps: '10', defaultWeightKg: 12 },
    ],
  },
  {
    id: 'plan-push',
    name: '推日塑形',
    subtitle: '胸部与肩部推举，雕刻上肢线条',
    focus: ['胸', '肩', '手臂'],
    estimatedMinutes: 48,
    exercises: [
      { exerciseId: 'ex-bench-barbell', targetSets: 4, targetReps: '8', defaultWeightKg: 50 },
      { exerciseId: 'ex-incline-db-press', targetSets: 4, targetReps: '10', defaultWeightKg: 18 },
      { exerciseId: 'ex-seated-ohp', targetSets: 3, targetReps: '10', defaultWeightKg: 14 },
      { exerciseId: 'ex-lateral-raise', targetSets: 4, targetReps: '12', defaultWeightKg: 8 },
      { exerciseId: 'ex-tricep-pushdown', targetSets: 3, targetReps: '12', defaultWeightKg: 20 },
    ],
  },
  {
    id: 'plan-pull',
    name: '拉日强化',
    subtitle: '背部主导拉类动作，改善体态轮廓',
    focus: ['背', '肩', '手臂'],
    estimatedMinutes: 50,
    exercises: [
      { exerciseId: 'ex-lat-pulldown', targetSets: 4, targetReps: '10', defaultWeightKg: 45 },
      { exerciseId: 'ex-barbell-row', targetSets: 4, targetReps: '8', defaultWeightKg: 45 },
      { exerciseId: 'ex-seated-row', targetSets: 3, targetReps: '12', defaultWeightKg: 40 },
      { exerciseId: 'ex-face-pull', targetSets: 3, targetReps: '15', defaultWeightKg: 15 },
      { exerciseId: 'ex-barbell-curl', targetSets: 3, targetReps: '10', defaultWeightKg: 22 },
    ],
  },
  {
    id: 'plan-metabolic',
    name: '代谢循环',
    subtitle: '中低负重循环训练，提升心肺与热量消耗',
    focus: ['腿', '胸', '背', '肩', '手臂'],
    estimatedMinutes: 40,
    exercises: [
      { exerciseId: 'ex-walking-lunge', targetSets: 3, targetReps: '12', defaultWeightKg: 12 },
      { exerciseId: 'ex-incline-db-press', targetSets: 3, targetReps: '12', defaultWeightKg: 14 },
      { exerciseId: 'ex-seated-row', targetSets: 3, targetReps: '12', defaultWeightKg: 35 },
      { exerciseId: 'ex-lateral-raise', targetSets: 3, targetReps: '15', defaultWeightKg: 6 },
      { exerciseId: 'ex-barbell-curl', targetSets: 3, targetReps: '12', defaultWeightKg: 16 },
    ],
  },
]

const SEED_SESSION_SPECS: SeedSessionSpec[] = [
  {
    daysAgo: 1,
    hour: 19,
    title: '下肢力量',
    planId: 'plan-lower',
    durationSec: 3120,
    exercises: [
      {
        exerciseId: 'ex-back-squat',
        sets: [
          { weightKg: 60, reps: 8 },
          { weightKg: 60, reps: 8 },
          { weightKg: 60, reps: 8 },
          { weightKg: 60, reps: 8 },
        ],
      },
      {
        exerciseId: 'ex-romanian-deadlift',
        sets: [
          { weightKg: 55, reps: 10 },
          { weightKg: 55, reps: 10 },
          { weightKg: 55, reps: 10 },
        ],
      },
      {
        exerciseId: 'ex-leg-press',
        sets: [
          { weightKg: 100, reps: 12 },
          { weightKg: 100, reps: 12 },
        ],
      },
      {
        exerciseId: 'ex-walking-lunge',
        sets: [
          { weightKg: 12, reps: 10 },
          { weightKg: 12, reps: 10 },
        ],
      },
    ],
  },
  {
    daysAgo: 2,
    hour: 19,
    title: '推日塑形',
    planId: 'plan-push',
    durationSec: 2880,
    exercises: [
      {
        exerciseId: 'ex-bench-barbell',
        sets: [
          { weightKg: 50, reps: 8 },
          { weightKg: 50, reps: 8 },
          { weightKg: 50, reps: 8 },
        ],
      },
      {
        exerciseId: 'ex-incline-db-press',
        sets: [
          { weightKg: 18, reps: 10 },
          { weightKg: 18, reps: 10 },
          { weightKg: 18, reps: 10 },
        ],
      },
      {
        exerciseId: 'ex-seated-ohp',
        sets: [
          { weightKg: 14, reps: 10 },
          { weightKg: 14, reps: 10 },
        ],
      },
      {
        exerciseId: 'ex-lateral-raise',
        sets: [
          { weightKg: 8, reps: 12 },
          { weightKg: 8, reps: 12 },
          { weightKg: 8, reps: 12 },
        ],
      },
      {
        exerciseId: 'ex-tricep-pushdown',
        sets: [
          { weightKg: 20, reps: 12 },
          { weightKg: 20, reps: 12 },
        ],
      },
    ],
  },
  {
    daysAgo: 4,
    hour: 19,
    title: '拉日强化',
    planId: 'plan-pull',
    durationSec: 3000,
    exercises: [
      {
        exerciseId: 'ex-lat-pulldown',
        sets: [
          { weightKg: 45, reps: 10 },
          { weightKg: 45, reps: 10 },
          { weightKg: 45, reps: 10 },
        ],
      },
      {
        exerciseId: 'ex-barbell-row',
        sets: [
          { weightKg: 45, reps: 8 },
          { weightKg: 45, reps: 8 },
          { weightKg: 45, reps: 8 },
          { weightKg: 45, reps: 8 },
        ],
      },
      {
        exerciseId: 'ex-seated-row',
        sets: [
          { weightKg: 40, reps: 12 },
          { weightKg: 40, reps: 12 },
        ],
      },
      {
        exerciseId: 'ex-face-pull',
        sets: [
          { weightKg: 15, reps: 15 },
          { weightKg: 15, reps: 15 },
        ],
      },
      {
        exerciseId: 'ex-barbell-curl',
        sets: [
          { weightKg: 22, reps: 10 },
          { weightKg: 22, reps: 10 },
          { weightKg: 22, reps: 10 },
        ],
      },
    ],
  },
  {
    daysAgo: 7,
    hour: 19,
    title: '下肢力量',
    planId: 'plan-lower',
    durationSec: 3300,
    exercises: [
      {
        exerciseId: 'ex-back-squat',
        sets: [
          { weightKg: 57.5, reps: 8 },
          { weightKg: 57.5, reps: 8 },
          { weightKg: 57.5, reps: 8 },
          { weightKg: 57.5, reps: 8 },
        ],
      },
      {
        exerciseId: 'ex-romanian-deadlift',
        sets: [
          { weightKg: 52.5, reps: 10 },
          { weightKg: 52.5, reps: 10 },
          { weightKg: 52.5, reps: 10 },
        ],
      },
      {
        exerciseId: 'ex-leg-press',
        sets: [
          { weightKg: 95, reps: 12 },
          { weightKg: 95, reps: 12 },
          { weightKg: 95, reps: 12 },
        ],
      },
      {
        exerciseId: 'ex-walking-lunge',
        sets: [
          { weightKg: 12, reps: 10 },
          { weightKg: 12, reps: 10 },
        ],
      },
    ],
  },
  {
    daysAgo: 9,
    hour: 19,
    title: '推日塑形',
    planId: 'plan-push',
    durationSec: 2760,
    exercises: [
      {
        exerciseId: 'ex-bench-barbell',
        sets: [
          { weightKg: 47.5, reps: 8 },
          { weightKg: 47.5, reps: 8 },
          { weightKg: 47.5, reps: 8 },
          { weightKg: 47.5, reps: 8 },
        ],
      },
      {
        exerciseId: 'ex-incline-db-press',
        sets: [
          { weightKg: 16, reps: 10 },
          { weightKg: 16, reps: 10 },
          { weightKg: 16, reps: 10 },
        ],
      },
      {
        exerciseId: 'ex-seated-ohp',
        sets: [
          { weightKg: 13, reps: 10 },
          { weightKg: 13, reps: 10 },
        ],
      },
      {
        exerciseId: 'ex-lateral-raise',
        sets: [
          { weightKg: 7.5, reps: 12 },
          { weightKg: 7.5, reps: 12 },
          { weightKg: 7.5, reps: 12 },
        ],
      },
      {
        exerciseId: 'ex-tricep-pushdown',
        sets: [
          { weightKg: 18, reps: 12 },
          { weightKg: 18, reps: 12 },
        ],
      },
    ],
  },
  {
    daysAgo: 11,
    hour: 20,
    title: '代谢循环',
    planId: 'plan-metabolic',
    durationSec: 2400,
    exercises: [
      {
        exerciseId: 'ex-walking-lunge',
        sets: [
          { weightKg: 12, reps: 12 },
          { weightKg: 12, reps: 12 },
          { weightKg: 12, reps: 12 },
        ],
      },
      {
        exerciseId: 'ex-incline-db-press',
        sets: [
          { weightKg: 14, reps: 12 },
          { weightKg: 14, reps: 12 },
          { weightKg: 14, reps: 12 },
        ],
      },
      {
        exerciseId: 'ex-seated-row',
        sets: [
          { weightKg: 35, reps: 12 },
          { weightKg: 35, reps: 12 },
          { weightKg: 35, reps: 12 },
        ],
      },
      {
        exerciseId: 'ex-lateral-raise',
        sets: [
          { weightKg: 6, reps: 15 },
          { weightKg: 6, reps: 15 },
          { weightKg: 6, reps: 15 },
        ],
      },
      {
        exerciseId: 'ex-barbell-curl',
        sets: [
          { weightKg: 16, reps: 12 },
          { weightKg: 16, reps: 12 },
          { weightKg: 16, reps: 12 },
        ],
      },
    ],
  },
  {
    daysAgo: 13,
    hour: 19,
    title: '拉日强化',
    planId: 'plan-pull',
    durationSec: 2940,
    exercises: [
      {
        exerciseId: 'ex-lat-pulldown',
        sets: [
          { weightKg: 42.5, reps: 10 },
          { weightKg: 42.5, reps: 10 },
          { weightKg: 42.5, reps: 10 },
        ],
      },
      {
        exerciseId: 'ex-barbell-row',
        sets: [
          { weightKg: 42.5, reps: 8 },
          { weightKg: 42.5, reps: 8 },
          { weightKg: 42.5, reps: 8 },
          { weightKg: 42.5, reps: 8 },
        ],
      },
      {
        exerciseId: 'ex-seated-row',
        sets: [
          { weightKg: 38, reps: 12 },
          { weightKg: 38, reps: 12 },
          { weightKg: 38, reps: 12 },
        ],
      },
      {
        exerciseId: 'ex-face-pull',
        sets: [
          { weightKg: 14, reps: 15 },
          { weightKg: 14, reps: 15 },
        ],
      },
      {
        exerciseId: 'ex-barbell-curl',
        sets: [
          { weightKg: 20, reps: 10 },
          { weightKg: 20, reps: 10 },
          { weightKg: 20, reps: 10 },
        ],
      },
    ],
  },
  {
    daysAgo: 15,
    hour: 18,
    title: '自由训练',
    planId: null,
    durationSec: 2280,
    exercises: [
      {
        exerciseId: 'ex-bench-barbell',
        sets: [
          { weightKg: 45, reps: 8 },
          { weightKg: 45, reps: 8 },
          { weightKg: 45, reps: 8 },
        ],
      },
      {
        exerciseId: 'ex-lat-pulldown',
        sets: [
          { weightKg: 40, reps: 10 },
          { weightKg: 40, reps: 10 },
          { weightKg: 40, reps: 10 },
        ],
      },
      {
        exerciseId: 'ex-lateral-raise',
        sets: [
          { weightKg: 7, reps: 12 },
          { weightKg: 7, reps: 12 },
          { weightKg: 7, reps: 15 },
        ],
      },
      {
        exerciseId: 'ex-barbell-curl',
        sets: [
          { weightKg: 18, reps: 12 },
          { weightKg: 18, reps: 12 },
        ],
      },
      {
        exerciseId: 'ex-tricep-pushdown',
        sets: [
          { weightKg: 16, reps: 12 },
          { weightKg: 16, reps: 12 },
        ],
      },
    ],
  },
]

const BODY_TIMELINE: Array<{
  daysAgo: number
  weightKg: number
  bodyFatPct: number
  waistCm: number
  chestCm: number
  hipCm: number
  armCm: number
  thighCm: number
}> = [
  { daysAgo: 84, weightKg: 74.8, bodyFatPct: 18.6, waistCm: 80.6, chestCm: 98.0, hipCm: 96.2, armCm: 35.6, thighCm: 56.0 },
  { daysAgo: 77, weightKg: 74.5, bodyFatPct: 18.4, waistCm: 80.4, chestCm: 98.1, hipCm: 96.1, armCm: 35.7, thighCm: 56.1 },
  { daysAgo: 69, weightKg: 74.2, bodyFatPct: 18.1, waistCm: 80.1, chestCm: 98.2, hipCm: 96.0, armCm: 35.7, thighCm: 56.1 },
  { daysAgo: 62, weightKg: 73.8, bodyFatPct: 17.9, waistCm: 79.8, chestCm: 98.3, hipCm: 95.9, armCm: 35.8, thighCm: 56.2 },
  { daysAgo: 54, weightKg: 73.5, bodyFatPct: 17.6, waistCm: 79.5, chestCm: 98.4, hipCm: 95.7, armCm: 35.9, thighCm: 56.2 },
  { daysAgo: 47, weightKg: 73.1, bodyFatPct: 17.3, waistCm: 79.2, chestCm: 98.5, hipCm: 95.6, armCm: 35.9, thighCm: 56.3 },
  { daysAgo: 39, weightKg: 72.8, bodyFatPct: 17.1, waistCm: 78.9, chestCm: 98.6, hipCm: 95.5, armCm: 36.0, thighCm: 56.3 },
  { daysAgo: 32, weightKg: 72.5, bodyFatPct: 16.8, waistCm: 78.6, chestCm: 98.7, hipCm: 95.3, armCm: 36.1, thighCm: 56.4 },
  { daysAgo: 24, weightKg: 72.1, bodyFatPct: 16.5, waistCm: 78.3, chestCm: 98.8, hipCm: 95.2, armCm: 36.1, thighCm: 56.4 },
  { daysAgo: 17, weightKg: 71.8, bodyFatPct: 16.3, waistCm: 78.0, chestCm: 98.9, hipCm: 95.1, armCm: 36.2, thighCm: 56.5 },
  { daysAgo: 9, weightKg: 71.6, bodyFatPct: 16.0, waistCm: 77.8, chestCm: 99.0, hipCm: 94.9, armCm: 36.2, thighCm: 56.5 },
  { daysAgo: 1, weightKg: 71.4, bodyFatPct: 15.8, waistCm: 77.5, chestCm: 99.2, hipCm: 94.8, armCm: 36.3, thighCm: 56.6 },
]

function findExercise(exerciseId: string): Exercise {
  const matched = EXERCISES.find((item) => item.id === exerciseId)
  if (matched) {
    return matched
  }
  return {
    id: exerciseId,
    name: exerciseId,
    muscleGroup: '核心',
    equipment: '自重',
    cue: '',
  }
}

function buildSessionExercises(specs: SeedExerciseSpec[], sessionKey: string): SessionExercise[] {
  return specs.map((spec, exerciseIndex) => {
    const exercise = findExercise(spec.exerciseId)
    const sets: WorkoutSet[] = spec.sets.map((setSpec, setIndex) => ({
      id: `${sessionKey}-ex${exerciseIndex + 1}-set${setIndex + 1}`,
      weightKg: setSpec.weightKg,
      reps: setSpec.reps,
      completed: setSpec.completed !== false,
    }))
    return {
      id: `${sessionKey}-ex${exerciseIndex + 1}`,
      exerciseId: exercise.id,
      name: exercise.name,
      muscleGroup: exercise.muscleGroup as MuscleGroup,
      sets,
    }
  })
}

function buildSession(spec: SeedSessionSpec, ordinal: number): WorkoutSession {
  const dateKey = daysAgoDateKey(spec.daysAgo)
  const startDate = parseDateKey(dateKey)
  startDate.setHours(spec.hour, 20, 0, 0)
  const startedAt = startDate.getTime()
  const finishedAt = startedAt + spec.durationSec * 1000
  const sessionId = `seed-session-${ordinal}`
  const exercises = buildSessionExercises(spec.exercises, sessionId)

  let completedSets = 0
  let totalVolumeKg = 0
  exercises.forEach((exercise) => {
    exercise.sets.forEach((set) => {
      if (set.completed) {
        completedSets += 1
        totalVolumeKg += set.weightKg * set.reps
      }
    })
  })

  const newPrs: PrAchievement[] = []

  return {
    id: sessionId,
    title: spec.title,
    planId: spec.planId,
    dateKey: toDateKey(startDate),
    startedAt,
    finishedAt,
    durationSec: spec.durationSec,
    totalVolumeKg: Math.round(totalVolumeKg * 10) / 10,
    completedSets,
    exercises,
    newPrs,
    note: '',
  }
}

function buildBodyRecords(): BodyRecord[] {
  return BODY_TIMELINE.map((item, index) => ({
    id: `seed-body-${String(index + 1).padStart(2, '0')}`,
    date: daysAgoDateKey(item.daysAgo),
    weightKg: item.weightKg,
    bodyFatPct: item.bodyFatPct,
    waistCm: item.waistCm,
    chestCm: item.chestCm,
    hipCm: item.hipCm,
    armCm: item.armCm,
    thighCm: item.thighCm,
    note: '',
  })).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

export function createSeedData(): SeedData {
  const sessions = SEED_SESSION_SPECS.map((spec, index) => buildSession(spec, index + 1)).sort(
    (a, b) => b.startedAt - a.startedAt,
  )

  const profile: UserProfile = {
    nickname: '林叙',
    avatarInitials: '林',
    gender: '男',
    heightCm: 178,
    age: 29,
    experience: '进阶',
    isWechatLinked: true,
    phoneMasked: '138****6420',
  }

  const goal: StageGoal = {
    phase: 'cut',
    startWeightKg: 74.8,
    targetWeightKg: 68.0,
    targetBodyFatPct: 13.5,
    weeklySessions: 4,
  }

  const preferences: AppPreferences = {
    weightUnit: 'kg',
    restSeconds: 90,
    autoStartRest: true,
    vibrateOnComplete: true,
  }

  return {
    profile,
    goal,
    preferences,
    exercises: EXERCISES.map((item) => ({ ...item })),
    plans: PLANS.map((plan) => ({
      ...plan,
      focus: [...plan.focus],
      exercises: plan.exercises.map((template) => ({ ...template })),
    })),
    sessions,
    bodyRecords: buildBodyRecords(),
  }
}
