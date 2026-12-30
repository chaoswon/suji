import Taro from '@tarojs/taro'
import { create } from 'zustand'
import type {
  ActiveWorkout,
  AppMode,
  AppPreferences,
  BodyRecord,
  Exercise,
  PrAchievement,
  SessionExercise,
  StageGoal,
  UserProfile,
  WorkoutPlan,
  WorkoutSession,
  WorkoutSet,
} from '../types/domain'
import { createSeedData } from '../data/seed'
import {
  ApiBodyRecord,
  ApiGoal,
  ApiProfile,
  ApiTrainingSession,
  ApiUser,
  createBodyRecord,
  createTrainingSession,
  deleteBodyRecord as deleteRemoteBodyRecord,
  deleteTrainingSession,
  getCurrentUser,
  listBodyRecords,
  listTrainingSessions,
  loginWithWechat,
  updateBodyRecord,
  upsertGoal,
  upsertProfile,
} from '../services/api'
import {
  displayNumberToKg,
  getExercisePrMap,
  getLastExerciseBenchmark,
  toDateKey,
} from '../utils/format'

export const STORAGE_KEY = 'suji_v2_state'
export const DEMO_STORAGE_KEY = 'suji_demo_state'

interface PersistedSlice {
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

export interface SujiState extends PersistedSlice {
  hydrated: boolean
  mode: AppMode
  userId: string | null
  authLoading: boolean
  authError: string | null
  hydrate: () => void
  startUsingAccount: () => Promise<boolean>
  resetDemoData: () => void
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

function accountStorageKey(userId: string): string {
  return `suji_account_state:${userId}`
}

function savePersisted(state: SujiState, storageKey?: string): void {
  try {
    const key = storageKey ?? (state.mode === 'account' && state.userId
      ? accountStorageKey(state.userId)
      : DEMO_STORAGE_KEY)
    Taro.setStorageSync(key, pickPersisted(state))
  } catch (error) {
    // ignore storage failures in restricted environments
  }
}

function createEmptyAccountData() {
  const seed = createSeedData()
  return {
    ...seed,
    profile: {
      ...seed.profile,
      nickname: '',
      avatarInitials: '?',
      gender: '保密' as const,
      heightCm: 0,
      age: 0,
      experience: '入门',
      isWechatLinked: true,
      phoneMasked: '',
    },
    goal: {
      ...seed.goal,
      startWeightKg: 0,
      targetWeightKg: 0,
      targetBodyFatPct: 0,
      weeklySessions: 4,
      phase: 'maintain' as const,
    },
    sessions: [],
    bodyRecords: [],
    activeWorkout: null,
  }
}

function isLocalId(id: string, prefix: string): boolean {
  return id.startsWith(`${prefix}-`) || id.startsWith('seed-')
}

function toDateKeyFromApi(value: string): string {
  return toDateKey(new Date(value))
}

function mapGender(gender?: ApiProfile['gender']): UserProfile['gender'] {
  if (gender === 'MALE') {
    return '男'
  }
  if (gender === 'FEMALE') {
    return '女'
  }
  return '保密'
}

function mapExperience(trainingPhase?: ApiProfile['trainingPhase']): string {
  if (trainingPhase === 'BUILDING' || trainingPhase === 'RECOMP') {
    return '进阶'
  }
  if (trainingPhase === 'CUTTING' || trainingPhase === 'MAINTAINING') {
    return '高阶'
  }
  return '入门'
}

function mapGoalPhase(goalType?: ApiGoal['goalType']): StageGoal['phase'] {
  if (goalType === 'MUSCLE_GAIN' || goalType === 'STRENGTH') {
    return 'bulk'
  }
  if (goalType === 'FAT_LOSS' || goalType === 'SHAPING') {
    return 'cut'
  }
  return 'maintain'
}

function mapGoalType(phase: StageGoal['phase']): ApiGoal['goalType'] {
  if (phase === 'bulk') {
    return 'MUSCLE_GAIN'
  }
  if (phase === 'cut') {
    return 'FAT_LOSS'
  }
  return 'MAINTAIN'
}

function mapTrainingPhase(experience: string): ApiProfile['trainingPhase'] {
  if (experience === '高阶') {
    return 'CUTTING'
  }
  if (experience === '进阶') {
    return 'BUILDING'
  }
  return 'BEGINNER'
}

function maskPhone(phone?: string | null): string {
  if (!phone) {
    return ''
  }
  if (phone.length < 7) {
    return phone
  }
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`
}

function findOrCreateExercise(exercises: Exercise[], name: string, equipment?: string | null, muscleGroup?: string | null): Exercise {
  const existing = exercises.find((item) => item.name === name)
  if (existing) {
    return existing
  }
  const allowedGroups: Exercise['muscleGroup'][] = ['胸', '背', '腿', '肩', '核心', '手臂']
  const group = allowedGroups.includes(muscleGroup as Exercise['muscleGroup'])
    ? (muscleGroup as Exercise['muscleGroup'])
    : '核心'
  return {
    id: `remote-exercise-${exercises.length + 1}`,
    name,
    muscleGroup: group,
    equipment: equipment || '自重',
    cue: '',
  }
}

function mapBodyRecord(record: ApiBodyRecord): BodyRecord {
  return {
    id: record.id,
    date: toDateKeyFromApi(record.recordDate),
    weightKg: record.weightKg ?? 0,
    bodyFatPct: record.bodyFatRate ?? 0,
    waistCm: record.waistCm ?? 0,
    chestCm: record.chestCm ?? 0,
    hipCm: record.hipCm ?? 0,
    armCm: record.armCm ?? 0,
    thighCm: record.thighCm ?? 0,
    note: record.note ?? '',
  }
}

function mapTrainingSession(record: ApiTrainingSession, exercises: Exercise[]): WorkoutSession {
  const startedAt = new Date(record.sessionDate).getTime()
  const sessionExercises: SessionExercise[] = record.exercises.map((item) => {
    const exercise = findOrCreateExercise(exercises, item.name, item.equipment, item.bodyPart)
    if (!exercises.some((entry) => entry.id === exercise.id)) {
      exercises.push(exercise)
    }
    const sets: WorkoutSet[] = item.sets.map((set) => ({
      id: set.id,
      weightKg: set.weightKg ?? 0,
      reps: set.reps ?? 0,
      completed: true,
    }))
    return {
      id: item.id,
      exerciseId: exercise.id,
      name: item.name,
      muscleGroup: exercise.muscleGroup,
      sets,
    }
  })
  const completedSets = sessionExercises.reduce((total, item) => total + item.sets.length, 0)
  return {
    id: record.id,
    title: record.bodyPart || '训练记录',
    planId: null,
    dateKey: toDateKeyFromApi(record.sessionDate),
    startedAt,
    finishedAt: startedAt,
    durationSec: 0,
    totalVolumeKg: record.totalVolume ?? sessionExercises.reduce(
      (total, item) => total + item.sets.reduce((sum, set) => sum + set.weightKg * set.reps, 0),
      0,
    ),
    completedSets,
    exercises: sessionExercises,
    newPrs: [],
    note: record.note ?? '',
  }
}

function mapRemoteUser(user: ApiUser): UserProfile {
  const nickname = user.nickname ?? ''
  return {
    nickname,
    avatarInitials: nickname.slice(0, 1) || '?',
    gender: mapGender(user.profile?.gender),
    heightCm: user.profile?.heightCm ?? 0,
    age: user.profile?.age ?? 0,
    experience: mapExperience(user.profile?.trainingPhase),
    isWechatLinked: true,
    phoneMasked: maskPhone(user.phone),
  }
}

function mapRemoteGoal(user: ApiUser, bodyRecords: BodyRecord[]): StageGoal {
  const remoteGoal = user.goal
  const sorted = [...bodyRecords].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  return {
    phase: mapGoalPhase(remoteGoal?.goalType),
    startWeightKg: sorted[0]?.weightKg ?? 0,
    targetWeightKg: remoteGoal?.targetWeightKg ?? 0,
    targetBodyFatPct: remoteGoal?.targetBodyFat ?? 0,
    weeklySessions: 4,
  }
}

function toBodyRecordPayload(record: BodyRecord, heightCm: number): Record<string, unknown> {
  return {
    recordDate: `${record.date}T00:00:00.000Z`,
    heightCm: heightCm > 0 ? heightCm : undefined,
    weightKg: record.weightKg,
    bodyFatRate: record.bodyFatPct,
    waistCm: record.waistCm,
    chestCm: record.chestCm,
    hipCm: record.hipCm,
    armCm: record.armCm,
    thighCm: record.thighCm,
    note: record.note,
  }
}

function toTrainingPayload(session: WorkoutSession): Record<string, unknown> {
  return {
    sessionDate: new Date(session.startedAt).toISOString(),
    bodyPart: session.title || '自由训练',
    note: session.note,
    exercises: session.exercises.map((exercise) => ({
      name: exercise.name,
      bodyPart: exercise.muscleGroup,
      sets: exercise.sets.filter((set) => set.completed).map((set, index) => ({
        setIndex: index + 1,
        weightKg: set.weightKg,
        reps: Math.max(1, set.reps),
      })),
    })).filter((exercise) => (exercise.sets as unknown[]).length > 0),
  }
}

function toProfilePayload(profile: UserProfile): Record<string, unknown> {
  const gender = profile.gender === '男' ? 'MALE' : profile.gender === '女' ? 'FEMALE' : 'OTHER'
  return {
    nickname: profile.nickname,
    gender,
    age: profile.age > 0 ? profile.age : undefined,
    heightCm: profile.heightCm > 0 ? profile.heightCm : undefined,
    trainingPhase: mapTrainingPhase(profile.experience),
  }
}

function toGoalPayload(goal: StageGoal): Record<string, unknown> {
  return {
    goalType: mapGoalType(goal.phase),
    targetWeightKg: goal.targetWeightKg > 0 ? goal.targetWeightKg : undefined,
    targetBodyFat: goal.targetBodyFatPct > 0 ? goal.targetBodyFatPct : undefined,
  }
}

async function loadRemoteAccountData(loginUser: ApiUser) {
  const [user, remoteBodyRecords, remoteTrainingSessions] = await Promise.all([
    getCurrentUser(),
    listBodyRecords(),
    listTrainingSessions(),
  ])
  const data = createEmptyAccountData()
  const bodyRecords = remoteBodyRecords.map(mapBodyRecord).sort((a, b) => (a.date < b.date ? -1 : 1))
  const exercises = [...data.exercises]
  const sessions = remoteTrainingSessions
    .map((session) => mapTrainingSession(session, exercises))
    .sort((a, b) => b.startedAt - a.startedAt)
  const accountUser = { ...loginUser, ...user, profile: user.profile, goal: user.goal }
  return {
    ...data,
    profile: mapRemoteUser(accountUser),
    goal: mapRemoteGoal(accountUser, bodyRecords),
    exercises,
    sessions,
    bodyRecords,
  }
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
  ...createEmptyAccountData(),
  activeWorkout: null,
  hydrated: false,
  mode: 'demo',
  userId: null,
  authLoading: false,
  authError: null,

  hydrate: () => {
    void get().startUsingAccount().then((loggedIn) => {
      if (loggedIn) {
        return
      }
      const seed = createSeedData()
      let stored: unknown
      try {
        stored = Taro.getStorageSync(DEMO_STORAGE_KEY)
        if (!isPersistedSlice(stored)) {
          stored = Taro.getStorageSync(STORAGE_KEY)
          if (isPersistedSlice(stored)) {
            Taro.setStorageSync(DEMO_STORAGE_KEY, stored)
            Taro.removeStorageSync(STORAGE_KEY)
          }
        }
      } catch (error) {
        stored = undefined
      }
      if (isPersistedSlice(stored)) {
        set({
          hydrated: true,
          mode: 'demo',
          userId: null,
          authLoading: false,
          profile: { ...seed.profile, ...stored.profile },
          goal: { ...seed.goal, ...stored.goal },
          preferences: { ...seed.preferences, ...stored.preferences },
          exercises: stored.exercises,
          plans: stored.plans,
          sessions: stored.sessions,
          bodyRecords: stored.bodyRecords,
          activeWorkout: stored.activeWorkout ?? null,
        })
        return
      }
      set({
        ...seed,
        activeWorkout: null,
        hydrated: true,
        mode: 'demo',
        userId: null,
        authLoading: false,
      })
      savePersisted(get(), DEMO_STORAGE_KEY)
    })
  },

  startUsingAccount: async () => {
    set({ authLoading: true, authError: null })
    try {
      const auth = await loginWithWechat()
      const key = accountStorageKey(auth.user.id)
      try {
        const remote = await loadRemoteAccountData(auth.user)
        set({
          ...remote,
          activeWorkout: null,
          hydrated: true,
          mode: 'account',
          userId: auth.user.id,
          authLoading: false,
          authError: null,
        })
        savePersisted(get(), key)
        return true
      } catch (error) {
        const cached: unknown = Taro.getStorageSync(key)
        if (isPersistedSlice(cached)) {
          set({
            hydrated: true,
            mode: 'account',
            userId: auth.user.id,
            authLoading: false,
            authError: '网络暂不可用，已显示该账户的本地缓存',
            profile: cached.profile,
            goal: cached.goal,
            preferences: cached.preferences,
            exercises: cached.exercises,
            plans: cached.plans,
            sessions: cached.sessions,
            bodyRecords: cached.bodyRecords,
            activeWorkout: cached.activeWorkout ?? null,
          })
          return true
        }
        const empty = createEmptyAccountData()
        set({
          ...empty,
          hydrated: true,
          mode: 'account',
          userId: auth.user.id,
          authLoading: false,
          authError: '账户数据暂时无法加载，请稍后重试',
        })
        savePersisted(get(), key)
        return true
      }
    } catch (error) {
      set({ authLoading: false, authError: error instanceof Error ? error.message : '登录不可用' })
      return false
    }
  },

  resetDemoData: () => {
    if (get().mode !== 'demo') {
      return
    }
    const seed = createSeedData()
    set({
      ...seed,
      activeWorkout: null,
      hydrated: true,
      mode: 'demo',
      userId: null,
    })
    savePersisted(get(), DEMO_STORAGE_KEY)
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
        const effectiveCompleted = hasCompletedAny
          ? set.completed
          : set.reps > 0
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
    if (state.mode === 'account') {
      void createTrainingSession(toTrainingPayload(session)).then((remoteSession) => {
        const current = get()
        set({
          sessions: current.sessions.map((item) =>
            item.id === session.id ? { ...item, id: remoteSession.id } : item,
          ),
        })
        savePersisted(get())
      }).catch(() => {
        set({ authError: '训练记录已保存在本机，暂未同步到账户' })
      })
    }
    return session
  },

  deleteSession: (sessionId: string) => {
    const state = get()
    set({
      sessions: state.sessions.filter((item) => item.id !== sessionId),
    })
    savePersisted(get())
    if (state.mode === 'account' && !isLocalId(sessionId, 'session')) {
      void deleteTrainingSession(sessionId).catch(() => {
        set({ authError: '训练记录已从本机移除，服务器同步失败' })
      })
    }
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
    if (state.mode === 'account') {
      const savedRecord = nextRecords.find((item) => item.date === input.date)
      if (savedRecord) {
        const payload = toBodyRecordPayload(savedRecord, state.profile.heightCm)
        const request = existing && !isLocalId(existing.id, 'body')
          ? updateBodyRecord(existing.id, payload)
          : createBodyRecord(payload)
        void request.then((remoteRecord) => {
          const current = get()
          const mapped = mapBodyRecord(remoteRecord)
          set({
            bodyRecords: current.bodyRecords.map((item) =>
              item.date === mapped.date ? mapped : item,
            ),
          })
          savePersisted(get())
        }).catch(() => {
          set({ authError: '体测记录已保存在本机，暂未同步到账户' })
        })
      }
    }
  },

  deleteBodyRecord: (id: string) => {
    const state = get()
    set({
      bodyRecords: state.bodyRecords.filter((item) => item.id !== id),
    })
    savePersisted(get())
    if (state.mode === 'account' && !isLocalId(id, 'body')) {
      void deleteRemoteBodyRecord(id).catch(() => {
        set({ authError: '体测记录已从本机移除，服务器同步失败' })
      })
    }
  },

  updateProfile: (patch: Partial<UserProfile>) => {
    const state = get()
    const profile = { ...state.profile, ...patch }
    set({
      profile,
    })
    savePersisted(get())
    if (state.mode === 'account') {
      void upsertProfile(toProfilePayload(profile)).catch(() => {
        set({ authError: '资料已保存在本机，暂未同步到账户' })
      })
    }
  },

  updateGoal: (patch: Partial<StageGoal>) => {
    const state = get()
    const goal = { ...state.goal, ...patch }
    set({
      goal,
    })
    savePersisted(get())
    if (state.mode === 'account') {
      void upsertGoal(toGoalPayload(goal)).catch(() => {
        set({ authError: '目标已保存在本机，暂未同步到账户' })
      })
    }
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
