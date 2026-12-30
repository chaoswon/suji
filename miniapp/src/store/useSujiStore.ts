import Taro from '@tarojs/taro'
import { create } from 'zustand'
import type {
  ActiveWorkout,
  AppPreferences,
  AuthSession,
  BodyRecord,
  Exercise,
  MuscleGroup,
  PrAchievement,
  PlanExerciseTemplate,
  SessionExercise,
  StageGoal,
  UserProfile,
  Weekday,
  WorkoutPlan,
  WorkoutSession,
  WorkoutSet,
} from '../types/domain'
import { DEFAULT_EXERCISES, DEFAULT_PREFERENCES, SPLIT_BLUEPRINTS } from '../data/exercises'
import {
  displayNumberToKg,
  getExercisePrMap,
  getLastExerciseBenchmark,
  toDateKey,
} from '../utils/format'

export const STORAGE_KEY = 'suji_v3_state'

const DEFAULT_PROFILE: UserProfile = {
  nickname: '',
  avatarInitials: '',
  gender: '保密',
  heightCm: 0,
  age: 0,
  experience: '进阶',
  isWechatLinked: false,
  phoneMasked: '',
}

const DEFAULT_GOAL: StageGoal = {
  phase: 'cut',
  startWeightKg: 0,
  targetWeightKg: 0,
  targetBodyFatPct: 0,
  weeklySessions: 4,
}

interface PersistedSlice {
  auth: AuthSession
  onboardingCompleted: boolean
  profile: UserProfile
  goal: StageGoal
  preferences: AppPreferences
  exercises: Exercise[]
  plans: WorkoutPlan[]
  sessions: WorkoutSession[]
  bodyRecords: BodyRecord[]
  activeWorkout: ActiveWorkout | null
}

export interface ActiveSetPatch {
  weightKg?: number
  reps?: number
}

export interface WechatLoginInput {
  nickname: string
  wechatCode?: string
  phoneMasked?: string
}

export interface SavePlanInput {
  id?: string
  name: string
  subtitle?: string
  estimatedMinutes: number
  weekdays?: Weekday[]
  exercises: PlanExerciseTemplate[]
}

export interface CustomExerciseInput {
  name: string
  muscleGroup: MuscleGroup
  equipment: string
  cue?: string
}

export interface SujiState extends PersistedSlice {
  hydrated: boolean
  hydrate: () => void
  loginWithWechat: (input: WechatLoginInput) => void
  logout: () => void
  completeOnboarding: () => void
  savePlan: (input: SavePlanInput) => WorkoutPlan
  deletePlan: (planId: string) => void
  applySplitBlueprint: (blueprintId: string) => WorkoutPlan[]
  assignPlanToWeekday: (weekday: Weekday, planId: string | null) => void
  addCustomExercise: (input: CustomExerciseInput) => Exercise
  startWorkout: (planId?: string) => void
  startWorkoutFromSession: (sessionId: string) => void
  addExerciseToActive: (exerciseId: string) => void
  removeExerciseFromActive: (sessionExerciseId: string) => void
  addSetToActive: (sessionExerciseId: string) => void
  removeSetFromActive: (sessionExerciseId: string, setId: string) => void
  updateActiveSet: (sessionExerciseId: string, setId: string, patch: ActiveSetPatch) => void
  toggleActiveSetComplete: (sessionExerciseId: string, setId: string) => void
  adjustRestTimer: (deltaSec: number) => void
  clearRestTimer: () => void
  cancelActiveWorkout: () => void
  finishActiveWorkout: () => WorkoutSession | null
  deleteSession: (sessionId: string) => void
  addBodyRecord: (input: Omit<BodyRecord, 'id'>) => void
  deleteBodyRecord: (id: string) => void
  updateProfile: (patch: Partial<UserProfile>) => void
  updateGoal: (patch: Partial<StageGoal>) => void
  updatePreferences: (patch: Partial<AppPreferences>) => void
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function parseTargetReps(targetReps: string): number {
  const matched = targetReps.match(/\d+/)
  if (!matched) {
    return 10
  }
  return Math.max(1, Number(matched[0]))
}

function cloneWithFreshIds(exercises: SessionExercise[], prefix: string): SessionExercise[] {
  return exercises.map((exercise, exerciseIndex) => ({
    ...exercise,
    id: `${prefix}-ex${exerciseIndex + 1}-${Math.random().toString(36).slice(2, 7)}`,
    sets: exercise.sets.map((set, setIndex) => ({
      ...set,
      id: `${prefix}-set-${exerciseIndex + 1}-${setIndex + 1}-${Math.random().toString(36).slice(2, 6)}`,
    })),
  }))
}

function buildSetsForExercise(
  exerciseId: string,
  count: number,
  weightKg: number,
  reps: number,
  key: string,
): WorkoutSet[] {
  const sets: WorkoutSet[] = []
  for (let index = 0; index < count; index += 1) {
    sets.push({
      id: `${key}-set-${index + 1}-${exerciseId}`,
      weightKg,
      reps,
      completed: false,
    })
  }
  return sets
}

function pickPersisted(state: SujiState): PersistedSlice {
  return {
    auth: state.auth,
    onboardingCompleted: state.onboardingCompleted,
    profile: state.profile,
    goal: state.goal,
    preferences: state.preferences,
    exercises: state.exercises,
    plans: state.plans,
    sessions: state.sessions,
    bodyRecords: state.bodyRecords,
    activeWorkout: state.activeWorkout,
  }
}

function savePersisted(state: SujiState): void {
  try {
    Taro.setStorageSync(STORAGE_KEY, pickPersisted(state))
  } catch (error) {
    // ignore storage failures in restricted environments
  }
}

function mergeExercises(stored: Exercise[]): Exercise[] {
  const builtIns = DEFAULT_EXERCISES.map((item) => ({ ...item }))
  const builtInIds = new Set(builtIns.map((item) => item.id))
  const custom = stored
    .filter((item) => item.isCustom && !builtInIds.has(item.id))
    .map((item) => ({ ...item, isCustom: true }))
  return [...builtIns, ...custom]
}

function isPersistedSlice(value: unknown): value is PersistedSlice {
  if (!value || typeof value !== 'object') {
    return false
  }
  const candidate = value as Partial<PersistedSlice>
  return (
    Array.isArray(candidate.exercises) &&
    Array.isArray(candidate.plans) &&
    Array.isArray(candidate.sessions) &&
    Array.isArray(candidate.bodyRecords) &&
    !!candidate.profile &&
    !!candidate.goal &&
    !!candidate.preferences
  )
}

function normalizeWeightKg(weightKg: number): number {
  if (!Number.isFinite(weightKg) || weightKg < 0) {
    return 0
  }
  return Math.round(weightKg * 100) / 100
}

function normalizeReps(reps: number): number {
  if (!Number.isFinite(reps) || reps < 0) {
    return 0
  }
  return Math.round(reps)
}

function updateActive(
  state: SujiState,
  updater: (workout: ActiveWorkout) => ActiveWorkout,
): ActiveWorkout | null {
  if (!state.activeWorkout) {
    return null
  }
  return updater(state.activeWorkout)
}

function mapActiveExercise(
  workout: ActiveWorkout,
  sessionExerciseId: string,
  updater: (exercise: SessionExercise) => SessionExercise,
): ActiveWorkout {
  return {
    ...workout,
    exercises: workout.exercises.map((exercise) =>
      exercise.id === sessionExerciseId ? updater(exercise) : exercise,
    ),
  }
}

export const useSujiStore = create<SujiState>()((set, get) => ({
  hydrated: false,
  auth: { isLoggedIn: false },
  onboardingCompleted: false,
  profile: { ...DEFAULT_PROFILE },
  goal: { ...DEFAULT_GOAL },
  preferences: { ...DEFAULT_PREFERENCES },
  exercises: DEFAULT_EXERCISES.map((item) => ({ ...item })),
  plans: [],
  sessions: [],
  bodyRecords: [],
  activeWorkout: null,

  hydrate: () => {
    let stored: unknown
    try {
      stored = Taro.getStorageSync(STORAGE_KEY)
    } catch (error) {
      stored = undefined
    }
    if (isPersistedSlice(stored)) {
      const auth: AuthSession =
        stored.auth && typeof stored.auth.isLoggedIn === 'boolean'
          ? stored.auth
          : { isLoggedIn: false }
      set({
        hydrated: true,
        auth,
        onboardingCompleted: stored.onboardingCompleted === true,
        profile: { ...DEFAULT_PROFILE, ...stored.profile },
        goal: { ...DEFAULT_GOAL, ...stored.goal },
        preferences: { ...DEFAULT_PREFERENCES, ...stored.preferences },
        exercises: mergeExercises(stored.exercises),
        plans: stored.plans.map((plan) => ({
          ...plan,
          weekdays: Array.isArray(plan.weekdays) ? plan.weekdays : [],
        })),
        sessions: stored.sessions,
        bodyRecords: stored.bodyRecords,
        activeWorkout: stored.activeWorkout ?? null,
      })
      return
    }
    set({ hydrated: true })
  },

  loginWithWechat: (input: WechatLoginInput) => {
    const state = get()
    const nickname = input.nickname.trim()
    set({
      auth: {
        isLoggedIn: true,
        wechatCode: input.wechatCode,
        loggedInAt: Date.now(),
      },
      profile: {
        ...state.profile,
        nickname,
        avatarInitials: nickname.slice(0, 1) || '我',
        isWechatLinked: true,
        phoneMasked: input.phoneMasked || '',
      },
    })
    savePersisted(get())
  },

  logout: () => {
    set({
      auth: { isLoggedIn: false },
      onboardingCompleted: false,
      profile: { ...DEFAULT_PROFILE },
      goal: { ...DEFAULT_GOAL },
      preferences: { ...DEFAULT_PREFERENCES },
      exercises: DEFAULT_EXERCISES.map((item) => ({ ...item })),
      plans: [],
      sessions: [],
      bodyRecords: [],
      activeWorkout: null,
    })
    try {
      Taro.removeStorageSync(STORAGE_KEY)
    } catch (error) {
      // ignore storage failures in restricted environments
    }
  },

  completeOnboarding: () => {
    set({ onboardingCompleted: true })
    savePersisted(get())
  },

  savePlan: (input: SavePlanInput): WorkoutPlan => {
    const state = get()
    const focus: MuscleGroup[] = []
    input.exercises.forEach((template) => {
      const exercise = state.exercises.find((item) => item.id === template.exerciseId)
      if (exercise && !focus.includes(exercise.muscleGroup)) {
        focus.push(exercise.muscleGroup)
      }
    })
    const exercises = input.exercises.map((item) => ({ ...item }))
    const existing = input.id ? state.plans.find((item) => item.id === input.id) : undefined
    const targetWeekdays: Weekday[] = Array.from(
      new Set(
        input.weekdays !== undefined
          ? input.weekdays
          : existing && Array.isArray(existing.weekdays)
          ? existing.weekdays
          : [],
      ),
    ).sort((a, b) => a - b)
    const claimed = new Set(targetWeekdays)

    if (existing) {
      const updated: WorkoutPlan = {
        ...existing,
        name: input.name,
        subtitle: input.subtitle !== undefined ? input.subtitle : existing.subtitle,
        focus,
        estimatedMinutes: input.estimatedMinutes,
        weekdays: targetWeekdays,
        exercises,
      }
      set({
        plans: state.plans.map((item) => {
          if (item.id === existing.id) {
            return updated
          }
          return {
            ...item,
            weekdays: (item.weekdays || []).filter((day) => !claimed.has(day)),
          }
        }),
      })
      savePersisted(get())
      return updated
    }
    const created: WorkoutPlan = {
      id: input.id || generateId('plan'),
      name: input.name,
      subtitle: input.subtitle ?? '',
      focus,
      estimatedMinutes: input.estimatedMinutes,
      weekdays: targetWeekdays,
      exercises,
    }
    const cleanedExisting = state.plans.map((item) => ({
      ...item,
      weekdays: (item.weekdays || []).filter((day) => !claimed.has(day)),
    }))
    set({ plans: [...cleanedExisting, created] })
    savePersisted(get())
    return created
  },

  deletePlan: (planId: string) => {
    const state = get()
    set({ plans: state.plans.filter((item) => item.id !== planId) })
    savePersisted(get())
  },

  applySplitBlueprint: (blueprintId: string): WorkoutPlan[] => {
    const state = get()
    const blueprint = SPLIT_BLUEPRINTS.find((item) => item.id === blueprintId)
    if (!blueprint) {
      return state.plans
    }
    const createdPlans: WorkoutPlan[] = blueprint.plans.map((day, index) => {
      const focus: MuscleGroup[] = []
      day.exercises.forEach((tpl) => {
        const ex = state.exercises.find((item) => item.id === tpl.exerciseId)
        if (ex && !focus.includes(ex.muscleGroup)) {
          focus.push(ex.muscleGroup)
        }
      })
      return {
        id: `${generateId('plan')}-${index + 1}`,
        name: day.name,
        subtitle: day.subtitle,
        focus,
        estimatedMinutes: day.estimatedMinutes,
        weekdays: [...day.weekdays].sort((a, b) => a - b),
        exercises: day.exercises.map((tpl) => ({ ...tpl })),
      }
    })
    set({
      plans: createdPlans,
      goal: {
        ...state.goal,
        weeklySessions: blueprint.daysPerWeek,
      },
    })
    savePersisted(get())
    return createdPlans
  },

  assignPlanToWeekday: (weekday: Weekday, planId: string | null) => {
    const state = get()
    const nextPlans = state.plans.map((plan) => {
      const withoutDay = (plan.weekdays || []).filter((day) => day !== weekday)
      if (planId && plan.id === planId) {
        return {
          ...plan,
          weekdays: [...withoutDay, weekday].sort((a, b) => a - b),
        }
      }
      return {
        ...plan,
        weekdays: withoutDay,
      }
    })
    set({ plans: nextPlans })
    savePersisted(get())
  },

  addCustomExercise: (input: CustomExerciseInput): Exercise => {
    const state = get()
    const created: Exercise = {
      id: generateId('custom-ex'),
      name: input.name.trim(),
      muscleGroup: input.muscleGroup,
      equipment: input.equipment.trim() || '自重',
      cue: input.cue ? input.cue.trim() : '',
      isCustom: true,
    }
    set({ exercises: [...state.exercises, created] })
    savePersisted(get())
    return created
  },

  startWorkout: (planId?: string) => {
    const state = get()
    const startedAt = Date.now()
    const workoutId = generateId('active')

    if (planId) {
      const plan = state.plans.find((item) => item.id === planId)
      if (plan) {
        const exercises: SessionExercise[] = plan.exercises.map((template, index) => {
          const exercise = state.exercises.find((item) => item.id === template.exerciseId)
          const benchmark = getLastExerciseBenchmark(state.sessions, template.exerciseId)
          const weightKg =
            benchmark !== null ? benchmark.weightKg : template.defaultWeightKg
          const reps = parseTargetReps(template.targetReps)
          return {
            id: `${workoutId}-ex${index + 1}`,
            exerciseId: template.exerciseId,
            name: exercise ? exercise.name : template.exerciseId,
            muscleGroup: exercise ? exercise.muscleGroup : '核心',
            sets: buildSetsForExercise(
              template.exerciseId,
              template.targetSets,
              weightKg,
              reps,
              `${workoutId}-ex${index + 1}`,
            ),
          }
        })
        const activeWorkout: ActiveWorkout = {
          id: workoutId,
          title: plan.name,
          planId: plan.id,
          startedAt,
          exercises,
          restEndMs: null,
        }
        set({ activeWorkout })
        savePersisted(get())
        return
      }
    }

    const activeWorkout: ActiveWorkout = {
      id: workoutId,
      title: '自由训练',
      planId: null,
      startedAt,
      exercises: [],
      restEndMs: null,
    }
    set({ activeWorkout })
    savePersisted(get())
  },

  startWorkoutFromSession: (sessionId: string) => {
    const state = get()
    const session = state.sessions.find((item) => item.id === sessionId)
    if (!session) {
      return
    }
    const workoutId = generateId('active')
    const exercises = cloneWithFreshIds(session.exercises, workoutId).map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => ({ ...set, completed: false })),
    }))
    const activeWorkout: ActiveWorkout = {
      id: workoutId,
      title: session.title,
      planId: session.planId,
      startedAt: Date.now(),
      exercises,
      restEndMs: null,
    }
    set({ activeWorkout })
    savePersisted(get())
  },

  addExerciseToActive: (exerciseId: string) => {
    const state = get()
    const workout = state.activeWorkout
    if (!workout) {
      return
    }
    const exercise = state.exercises.find((item) => item.id === exerciseId)
    if (!exercise) {
      return
    }
    const benchmark = getLastExerciseBenchmark(state.sessions, exerciseId)
    const weightKg = benchmark ? benchmark.weightKg : 0
    const reps = benchmark ? benchmark.reps : 10
    const sessionExerciseId = `${workout.id}-ex${workout.exercises.length + 1}-${Math.random()
      .toString(36)
      .slice(2, 7)}`
    const sessionExercise: SessionExercise = {
      id: sessionExerciseId,
      exerciseId: exercise.id,
      name: exercise.name,
      muscleGroup: exercise.muscleGroup,
      sets: buildSetsForExercise(exercise.id, 3, weightKg, reps, sessionExerciseId),
    }
    const activeWorkout: ActiveWorkout = {
      ...workout,
      exercises: [...workout.exercises, sessionExercise],
    }
    set({ activeWorkout })
    savePersisted(get())
  },

  removeExerciseFromActive: (sessionExerciseId: string) => {
    const state = get()
    if (!state.activeWorkout) {
      return
    }
    const activeWorkout: ActiveWorkout = {
      ...state.activeWorkout,
      exercises: state.activeWorkout.exercises.filter((item) => item.id !== sessionExerciseId),
    }
    set({ activeWorkout })
    savePersisted(get())
  },

  addSetToActive: (sessionExerciseId: string) => {
    const state = get()
    const activeWorkout = updateActive(state, (workout) =>
      mapActiveExercise(workout, sessionExerciseId, (exercise) => {
        const lastSet = exercise.sets[exercise.sets.length - 1]
        const weightKg = lastSet ? lastSet.weightKg : 0
        const reps = lastSet ? lastSet.reps : 10
        const newSet: WorkoutSet = {
          id: generateId('set'),
          weightKg,
          reps,
          completed: false,
        }
        return { ...exercise, sets: [...exercise.sets, newSet] }
      }),
    )
    if (activeWorkout) {
      set({ activeWorkout })
      savePersisted(get())
    }
  },

  removeSetFromActive: (sessionExerciseId: string, setId: string) => {
    const state = get()
    const activeWorkout = updateActive(state, (workout) =>
      mapActiveExercise(workout, sessionExerciseId, (exercise) => ({
        ...exercise,
        sets: exercise.sets.filter((item) => item.id !== setId),
      })),
    )
    if (activeWorkout) {
      set({ activeWorkout })
      savePersisted(get())
    }
  },

  updateActiveSet: (sessionExerciseId: string, setId: string, patch: ActiveSetPatch) => {
    const state = get()
    const activeWorkout = updateActive(state, (workout) =>
      mapActiveExercise(workout, sessionExerciseId, (exercise) => ({
        ...exercise,
        sets: exercise.sets.map((item) => {
          if (item.id !== setId) {
            return item
          }
          return {
            ...item,
            weightKg:
              patch.weightKg !== undefined ? normalizeWeightKg(patch.weightKg) : item.weightKg,
            reps: patch.reps !== undefined ? normalizeReps(patch.reps) : item.reps,
          }
        }),
      })),
    )
    if (activeWorkout) {
      set({ activeWorkout })
      savePersisted(get())
    }
  },

  toggleActiveSetComplete: (sessionExerciseId: string, setId: string) => {
    const state = get()
    const restMs = Math.max(0, state.preferences.restSeconds) * 1000
    const activeWorkout = updateActive(state, (workout) =>
      mapActiveExercise(workout, sessionExerciseId, (exercise) => ({
        ...exercise,
        sets: exercise.sets.map((item) => {
          if (item.id !== setId) {
            return item
          }
          const nextCompleted = !item.completed
          return { ...item, completed: nextCompleted }
        }),
      })),
    )
    if (!activeWorkout) {
      return
    }
    const targetExercise = activeWorkout.exercises.find((item) => item.id === sessionExerciseId)
    const targetSet = targetExercise
      ? targetExercise.sets.find((item) => item.id === setId)
      : undefined
    const shouldStartRest = !!targetSet && targetSet.completed
    set({
      activeWorkout: {
        ...activeWorkout,
        restEndMs: shouldStartRest ? Date.now() + restMs : activeWorkout.restEndMs,
      },
    })
    savePersisted(get())
  },

  adjustRestTimer: (deltaSec: number) => {
    const state = get()
    const workout = state.activeWorkout
    if (!workout || workout.restEndMs === null) {
      return
    }
    const nextEnd = Math.max(Date.now(), workout.restEndMs + deltaSec * 1000)
    set({
      activeWorkout: {
        ...workout,
        restEndMs: nextEnd,
      },
    })
    savePersisted(get())
  },

  clearRestTimer: () => {
    const state = get()
    const workout = state.activeWorkout
    if (!workout || workout.restEndMs === null) {
      return
    }
    set({
      activeWorkout: {
        ...workout,
        restEndMs: null,
      },
    })
    savePersisted(get())
  },

  cancelActiveWorkout: () => {
    set({ activeWorkout: null })
    savePersisted(get())
  },

  finishActiveWorkout: (): WorkoutSession | null => {
    const state = get()
    const workout = state.activeWorkout
    if (!workout) {
      return null
    }
    const hasCompletedAny = workout.exercises.some((exercise) =>
      exercise.sets.some((set) => set.completed),
    )

    let completedSets = 0
    let totalVolumeKg = 0

    const exercises: SessionExercise[] = workout.exercises.map((exercise) => {
      const sets: WorkoutSet[] = exercise.sets.map((set) => {
        const effectiveCompleted = hasCompletedAny ? set.completed : set.reps > 0
        if (effectiveCompleted) {
          completedSets += 1
          totalVolumeKg += set.weightKg * set.reps
        }
        return { ...set, completed: effectiveCompleted }
      })
      return { ...exercise, sets }
    })

    const priorPrMap = getExercisePrMap(state.sessions)
    const newPrs: PrAchievement[] = []
    exercises.forEach((exercise) => {
      const validSets = exercise.sets.filter((set) => set.completed && set.reps > 0)
      if (validSets.length === 0) {
        return
      }
      let best = validSets[0]
      validSets.forEach((set) => {
        if (set.weightKg > best.weightKg || (set.weightKg === best.weightKg && set.reps > best.reps)) {
          best = set
        }
      })
      const previous = priorPrMap[exercise.exerciseId]
      const isNewPr =
        !previous ||
        best.weightKg > previous.weightKg ||
        (best.weightKg === previous.weightKg && best.reps > previous.reps)
      if (isNewPr) {
        newPrs.push({
          exerciseId: exercise.exerciseId,
          exerciseName: exercise.name,
          weightKg: best.weightKg,
          reps: best.reps,
          previousWeightKg: previous ? previous.weightKg : null,
          previousReps: previous ? previous.reps : null,
        })
      }
    })

    const finishedAt = Date.now()
    const durationSec = Math.max(1, Math.round((finishedAt - workout.startedAt) / 1000))
    const session: WorkoutSession = {
      id: generateId('session'),
      title: workout.title,
      planId: workout.planId,
      dateKey: toDateKey(new Date(workout.startedAt)),
      startedAt: workout.startedAt,
      finishedAt,
      durationSec,
      totalVolumeKg: Math.round(totalVolumeKg * 10) / 10,
      completedSets,
      exercises,
      newPrs,
      note: '',
    }

    set({
      sessions: [session, ...state.sessions],
      activeWorkout: null,
    })
    savePersisted(get())
    return session
  },

  deleteSession: (sessionId: string) => {
    const state = get()
    set({
      sessions: state.sessions.filter((item) => item.id !== sessionId),
    })
    savePersisted(get())
  },

  addBodyRecord: (input: Omit<BodyRecord, 'id'>) => {
    const state = get()
    const existing = state.bodyRecords.find((item) => item.date === input.date)
    let nextRecords: BodyRecord[]
    if (existing) {
      nextRecords = state.bodyRecords.map((item) =>
        item.date === input.date ? { ...input, id: existing.id } : item,
      )
    } else {
      nextRecords = [...state.bodyRecords, { ...input, id: generateId('body') }]
    }
    nextRecords.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    set({ bodyRecords: nextRecords })
    savePersisted(get())
  },

  deleteBodyRecord: (id: string) => {
    const state = get()
    set({
      bodyRecords: state.bodyRecords.filter((item) => item.id !== id),
    })
    savePersisted(get())
  },

  updateProfile: (patch: Partial<UserProfile>) => {
    const state = get()
    set({
      profile: { ...state.profile, ...patch },
    })
    savePersisted(get())
  },

  updateGoal: (patch: Partial<StageGoal>) => {
    const state = get()
    set({
      goal: { ...state.goal, ...patch },
    })
    savePersisted(get())
  },

  updatePreferences: (patch: Partial<AppPreferences>) => {
    const state = get()
    set({
      preferences: { ...state.preferences, ...patch },
    })
    savePersisted(get())
  },
}))

export function convertInputWeightToKg(value: number, unit: AppPreferences['weightUnit']): number {
  return displayNumberToKg(value, unit)
}
