import type { GoalPhase, WeightUnit, WorkoutSession } from '../types/domain'

const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const WEEKDAY_SINGLE = ['一', '二', '三', '四', '五', '六', '日']
const LB_PER_KG = 2.2046226218

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

export function parseDateKey(dateKey: string): Date {
  const parts = dateKey.split('-')
  const year = Number(parts[0])
  const month = Number(parts[1])
  const day = Number(parts[2])
  return new Date(year, month - 1, day)
}

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function daysAgoDateKey(daysAgo: number): string {
  const date = new Date()
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() - daysAgo)
  return toDateKey(date)
}

export function formatChineseDate(date: Date): string {
  return `${date.getMonth() + 1}月${date.getDate()}日 ${WEEKDAY_LABELS[date.getDay()]}`
}

export function formatShortMonthDay(dateKey: string): string {
  const date = parseDateKey(dateKey)
  return `${pad2(date.getMonth() + 1)}/${pad2(date.getDate())}`
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds))
  if (safe < 60) {
    return `${safe} 秒`
  }
  const totalMinutes = Math.floor(safe / 60)
  if (totalMinutes < 60) {
    return `${totalMinutes} 分钟`
  }
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return minutes === 0 ? `${hours} 小时` : `${hours} 小时 ${minutes} 分钟`
}

export function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(safe / 60)
  const remainder = safe % 60
  return `${pad2(minutes)}:${pad2(remainder)}`
}

export function kgToDisplayNumber(kg: number, unit: WeightUnit): number {
  const raw = unit === 'lb' ? kg * LB_PER_KG : kg
  return Math.round(raw * 10) / 10
}

export function displayNumberToKg(val: number, unit: WeightUnit): number {
  const raw = unit === 'lb' ? val / LB_PER_KG : val
  return Math.round(raw * 100) / 100
}

function formatDecimalOne(value: number): string {
  const rounded = Math.round(value * 10) / 10
  if (Math.abs(rounded - Math.round(rounded)) < 0.0001) {
    return String(Math.round(rounded))
  }
  return rounded.toFixed(1)
}

export function formatWeight(kg: number, unit: WeightUnit, withUnit = true): string {
  const display = kgToDisplayNumber(kg, unit)
  const text = formatDecimalOne(display)
  return withUnit ? `${text} ${unit}` : text
}

export function formatVolume(kg: number, unit: WeightUnit): string {
  const display = Math.round(kgToDisplayNumber(kg, unit))
  const withSeparator = String(display).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${withSeparator} ${unit}`
}

export function getPhaseLabel(phase: GoalPhase): string {
  if (phase === 'cut') {
    return '减脂塑形'
  }
  if (phase === 'bulk') {
    return '增肌强化'
  }
  return '体态维持'
}

export interface ExercisePr {
  weightKg: number
  reps: number
  date: string
}

export function getExercisePrMap(sessions: WorkoutSession[]): Record<string, ExercisePr> {
  const map: Record<string, ExercisePr> = {}
  sessions.forEach((session) => {
    session.exercises.forEach((exercise) => {
      exercise.sets.forEach((set) => {
        if (!set.completed || set.reps <= 0) {
          return
        }
        const current = map[exercise.exerciseId]
        const isBetter =
          !current ||
          set.weightKg > current.weightKg ||
          (set.weightKg === current.weightKg && set.reps > current.reps)
        if (isBetter) {
          map[exercise.exerciseId] = {
            weightKg: set.weightKg,
            reps: set.reps,
            date: session.dateKey,
          }
        }
      })
    })
  })
  return map
}

export interface ExerciseBenchmark {
  weightKg: number
  reps: number
}

export function getLastExerciseBenchmark(
  sessions: WorkoutSession[],
  exerciseId: string,
): ExerciseBenchmark | null {
  const ordered = [...sessions].sort((a, b) => b.startedAt - a.startedAt)
  for (const session of ordered) {
    const exercise = session.exercises.find((item) => item.exerciseId === exerciseId)
    if (!exercise) {
      continue
    }
    const completedSets = exercise.sets.filter((set) => set.completed && set.reps > 0)
    if (completedSets.length === 0) {
      continue
    }
    let best = completedSets[0]
    completedSets.forEach((set) => {
      if (set.weightKg > best.weightKg || (set.weightKg === best.weightKg && set.reps > best.reps)) {
        best = set
      }
    })
    return { weightKg: best.weightKg, reps: best.reps }
  }
  return null
}

export interface WeeklyCadenceDay {
  dateKey: string
  weekdayLabel: string
  dayNum: number
  isToday: boolean
  isFuture: boolean
  session: WorkoutSession | null
}

export function getWeeklyCadence(sessions: WorkoutSession[]): WeeklyCadenceDay[] {
  const today = new Date()
  today.setHours(12, 0, 0, 0)
  const todayKey = toDateKey(today)
  const dayOffset = (today.getDay() + 6) % 7
  const monday = new Date(today)
  monday.setDate(today.getDate() - dayOffset)

  const result: WeeklyCadenceDay[] = []
  for (let index = 0; index < 7; index += 1) {
    const date = new Date(monday)
    date.setDate(monday.getDate() + index)
    const dateKey = toDateKey(date)
    const matched = sessions.find((session) => session.dateKey === dateKey) || null
    result.push({
      dateKey,
      weekdayLabel: WEEKDAY_SINGLE[index],
      dayNum: date.getDate(),
      isToday: dateKey === todayKey,
      isFuture: dateKey > todayKey,
      session: matched,
    })
  }
  return result
}

export function calculateBmi(weightKg: number, heightCm: number): string {
  if (heightCm <= 0) {
    return '0.0'
  }
  const meters = heightCm / 100
  const bmi = weightKg / (meters * meters)
  return bmi.toFixed(1)
}
