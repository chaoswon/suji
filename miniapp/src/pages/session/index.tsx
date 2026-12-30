import { useEffect, useMemo, useState } from 'react'
import { Input, ScrollView, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import TopBar from '@/components/TopBar'
import { useSujiStore } from '@/store/useSujiStore'
import type { MuscleGroup, WeightUnit, WorkoutSet } from '@/types/domain'
import {
  displayNumberToKg,
  formatTimer,
  formatVolume,
  formatWeight,
  getLastExerciseBenchmark,
  kgToDisplayNumber,
} from '@/utils/format'
import './index.css'

const MUSCLE_FILTERS: Array<MuscleGroup | '全部'> = [
  '全部',
  '胸',
  '背',
  '腿',
  '肩',
  '核心',
  '手臂',
]

function goBack(fallbackUrl: string): void {
  Taro.navigateBack().catch(() => {
    Taro.switchTab({ url: fallbackUrl })
  })
}

function computeTopBarHeight(): number {
  let statusBarHeight = 44
  let navHeight = 44
  try {
    const info = Taro.getWindowInfo()
    if (info && typeof info.statusBarHeight === 'number' && info.statusBarHeight > 0) {
      statusBarHeight = info.statusBarHeight
    }
  } catch (error) {
    // use default status bar height
  }
  try {
    const rect = Taro.getMenuButtonBoundingClientRect()
    if (rect && rect.height > 0 && rect.top > 0 && rect.left > 0) {
      const gap = rect.top - statusBarHeight
      const computedNav = gap > 0 ? gap * 2 + rect.height : rect.height + 8
      if (computedNav >= 32 && computedNav <= 72) {
        navHeight = computedNav
      }
    }
  } catch (error) {
    // use default nav height
  }
  return statusBarHeight + navHeight
}

function formatWeightInput(kg: number, unit: WeightUnit): string {
  return String(kgToDisplayNumber(kg, unit))
}

interface SetRowProps {
  index: number
  set: WorkoutSet
  unit: WeightUnit
  onWeightChange: (weightKg: number) => void
  onRepsChange: (reps: number) => void
  onToggle: () => void
}

function SetRow({ index, set, unit, onWeightChange, onRepsChange, onToggle }: SetRowProps) {
  const [weightText, setWeightText] = useState(() => formatWeightInput(set.weightKg, unit))
  const [repsText, setRepsText] = useState(() => String(set.reps))
  const [weightFocused, setWeightFocused] = useState(false)
  const [repsFocused, setRepsFocused] = useState(false)

  useEffect(() => {
    if (!weightFocused) {
      setWeightText(formatWeightInput(set.weightKg, unit))
    }
  }, [set.weightKg, unit, weightFocused])

  useEffect(() => {
    if (!repsFocused) {
      setRepsText(String(set.reps))
    }
  }, [set.reps, repsFocused])

  const handleWeightInput = (value: string) => {
    setWeightText(value)
    const parsed = value.trim() === '' ? NaN : Number(value)
    if (!Number.isFinite(parsed) || parsed < 0) {
      onWeightChange(0)
      return
    }
    onWeightChange(displayNumberToKg(parsed, unit))
  }

  const handleRepsInput = (value: string) => {
    const sanitized = value.replace(/[^\d]/g, '')
    setRepsText(sanitized)
    if (sanitized === '') {
      onRepsChange(0)
      return
    }
    const parsed = Number(sanitized)
    onRepsChange(Number.isFinite(parsed) ? parsed : 0)
  }

  return (
    <View className="session-set">
      <Text className="session-set__index tabular-nums">{index}</Text>
      <View className="session-set__weight-cell">
        <Input
          className="session-set__weight-input"
          type="digit"
          value={weightText}
          placeholder="0"
          placeholderStyle="color: #8A939C"
          onInput={(event) => handleWeightInput(event.detail.value)}
          onFocus={() => setWeightFocused(true)}
          onBlur={() => {
            setWeightFocused(false)
            setWeightText(formatWeightInput(set.weightKg, unit))
          }}
        />
      </View>
      <View className="session-set__reps-cell">
        <Input
          className="session-set__reps-input"
          type="number"
          value={repsText}
          placeholder="0"
          placeholderStyle="color: #8A939C"
          onInput={(event) => handleRepsInput(event.detail.value)}
          onFocus={() => setRepsFocused(true)}
          onBlur={() => {
            setRepsFocused(false)
            setRepsText(String(set.reps))
          }}
        />
      </View>
      <View className="session-set__check-cell">
        <View
          className={`session-set__checkbox${set.completed ? ' is-done' : ''}`}
          onClick={onToggle}
        >
          {set.completed ? <Text className="session-set__checkmark">✓</Text> : null}
        </View>
      </View>
    </View>
  )
}

export default function SessionPage() {
  const hydrated = useSujiStore((state) => state.hydrated)
  const activeWorkout = useSujiStore((state) => state.activeWorkout)
  const sessions = useSujiStore((state) => state.sessions)
  const exercises = useSujiStore((state) => state.exercises)
  const unit = useSujiStore((state) => state.preferences.weightUnit)
  const startWorkout = useSujiStore((state) => state.startWorkout)
  const addExerciseToActive = useSujiStore((state) => state.addExerciseToActive)
  const removeExerciseFromActive = useSujiStore((state) => state.removeExerciseFromActive)
  const addSetToActive = useSujiStore((state) => state.addSetToActive)
  const removeSetFromActive = useSujiStore((state) => state.removeSetFromActive)
  const updateActiveSet = useSujiStore((state) => state.updateActiveSet)
  const toggleActiveSetComplete = useSujiStore((state) => state.toggleActiveSetComplete)
  const adjustRestTimer = useSujiStore((state) => state.adjustRestTimer)
  const clearRestTimer = useSujiStore((state) => state.clearRestTimer)
  const cancelActiveWorkout = useSujiStore((state) => state.cancelActiveWorkout)
  const finishActiveWorkout = useSujiStore((state) => state.finishActiveWorkout)

  const [nowMs, setNowMs] = useState(() => Date.now())
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [muscleFilter, setMuscleFilter] = useState<MuscleGroup | '全部'>('全部')
  const stickyTop = useMemo(() => computeTopBarHeight(), [])

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => {
      clearInterval(interval)
    }
  }, [])

  const restEndMs = activeWorkout ? activeWorkout.restEndMs : null

  useEffect(() => {
    if (restEndMs !== null && restEndMs <= nowMs) {
      clearRestTimer()
    }
  }, [restEndMs, nowMs, clearRestTimer])

  const filteredExercises = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase()
    return exercises.filter((exercise) => {
      if (muscleFilter !== '全部' && exercise.muscleGroup !== muscleFilter) {
        return false
      }
      if (keyword === '') {
        return true
      }
      return (
        exercise.name.toLowerCase().includes(keyword) ||
        exercise.equipment.toLowerCase().includes(keyword)
      )
    })
  }, [exercises, muscleFilter, searchQuery])

  const elapsedSec = activeWorkout
    ? Math.max(0, Math.floor((nowMs - activeWorkout.startedAt) / 1000))
    : 0
  const liveVolumeKg = activeWorkout
    ? activeWorkout.exercises.reduce(
        (total, exercise) =>
          total +
          exercise.sets.reduce(
            (sum, set) => (set.completed ? sum + set.weightKg * set.reps : sum),
            0,
          ),
        0,
      )
    : 0
  const restRemainingSec =
    activeWorkout && activeWorkout.restEndMs !== null
      ? Math.max(0, Math.ceil((activeWorkout.restEndMs - nowMs) / 1000))
      : 0

  const handleFinish = () => {
    const saved = finishActiveWorkout()
    if (!saved) {
      Taro.showToast({ title: '当前没有进行中的训练', icon: 'none' })
      return
    }
    Taro.redirectTo({ url: `/pages/session-detail/index?id=${saved.id}` })
  }

  const handleAbandon = async () => {
    const result = await Taro.showModal({
      title: '放弃本次训练',
      content: '放弃后本次填写的组数不会保存。',
      confirmText: '放弃',
      confirmColor: '#D93829',
    })
    if (!result.confirm) {
      return
    }
    cancelActiveWorkout()
    goBack('/pages/train/index')
  }

  const handleRemoveExercise = async (sessionExerciseId: string) => {
    const result = await Taro.showModal({
      title: '移除动作',
      content: '移除后该动作已填写的组数不会保存。',
      confirmText: '移除',
      confirmColor: '#D93829',
    })
    if (!result.confirm) {
      return
    }
    removeExerciseFromActive(sessionExerciseId)
  }

  const handleAddExercise = (exerciseId: string) => {
    addExerciseToActive(exerciseId)
    setDrawerOpen(false)
    setSearchQuery('')
  }

  if (!hydrated) {
    return (
      <View className="page-container session-page">
        <TopBar variant="page" title="训练记录" showBack surface="white" />
      </View>
    )
  }

  if (!activeWorkout) {
    return (
      <View className="page-container session-page">
        <TopBar variant="page" title="训练记录" showBack surface="white" />
        <View className="session-empty">
          <Text className="session-empty__title">当前没有进行中的训练</Text>
          <Text className="session-empty__text">
            开始一次自由训练，添加动作并记录每一组的完成情况。
          </Text>
          <View className="session-empty__action">
            <View className="btn-primary" onClick={() => startWorkout()}>
              <Text>开始自由训练</Text>
            </View>
          </View>
        </View>
      </View>
    )
  }

  return (
    <View className="page-container session-page">
      <TopBar variant="page" title={activeWorkout.title || '训练记录'} showBack surface="white" />
      <View className="session-sticky" style={{ top: `${stickyTop}px` }}>
        <View className="session-telemetry hairline-bottom">
          <View className="session-telemetry__left">
            <Text className="session-telemetry__timer tabular-nums">{formatTimer(elapsedSec)}</Text>
            <Text className="session-telemetry__sep"> · </Text>
            <Text className="session-telemetry__volume tabular-nums">
              {formatVolume(liveVolumeKg, unit)}
            </Text>
          </View>
          <View className="session-telemetry__action" onClick={handleFinish}>
            <Text className="text-action">完成</Text>
          </View>
        </View>
        {restRemainingSec > 0 ? (
          <View className="session-rest">
            <Text className="session-rest__text tabular-nums">
              组间休息 {formatTimer(restRemainingSec)}
            </Text>
            <View className="session-rest__actions">
              <View className="session-rest__action" onClick={() => adjustRestTimer(15)}>
                <Text className="text-action">+15秒</Text>
              </View>
              <View className="session-rest__action" onClick={clearRestTimer}>
                <Text className="text-action">跳过</Text>
              </View>
            </View>
          </View>
        ) : null}
      </View>
      {activeWorkout.exercises.length === 0 ? (
        <View className="session-empty-list">
          <Text className="session-empty-list__text">
            还没有动作，点击下方添加动作开始记录。
          </Text>
        </View>
      ) : null}
      {activeWorkout.exercises.map((exercise) => {
        const bench = getLastExerciseBenchmark(sessions, exercise.exerciseId)
        return (
          <View key={exercise.id} className="session-exercise hairline-top hairline-bottom">
            <View className="session-exercise__head">
              <View className="session-exercise__title-wrap">
                <Text className="session-exercise__name">{exercise.name}</Text>
                <Text className="session-exercise__bench tabular-nums">
                  {bench ? `上次: ${formatWeight(bench.weightKg, unit)} × ${bench.reps}` : '首次记录'}
                </Text>
              </View>
              <View
                className="session-exercise__remove"
                onClick={() => handleRemoveExercise(exercise.id)}
              >
                <Text className="session-exercise__remove-text">移除</Text>
              </View>
            </View>
            <View className="session-set session-set--head">
              <Text className="session-set__index">组</Text>
              <Text className="session-set__weight">重量 ({unit})</Text>
              <Text className="session-set__reps">次数</Text>
              <Text className="session-set__check">完成</Text>
            </View>
            {exercise.sets.map((set, setIndex) => (
              <SetRow
                key={set.id}
                index={setIndex + 1}
                set={set}
                unit={unit}
                onWeightChange={(weightKg) =>
                  updateActiveSet(exercise.id, set.id, { weightKg })
                }
                onRepsChange={(reps) => updateActiveSet(exercise.id, set.id, { reps })}
                onToggle={() => toggleActiveSetComplete(exercise.id, set.id)}
              />
            ))}
            <View className="session-exercise__footer">
              <View
                className="session-exercise__add-set"
                onClick={() => addSetToActive(exercise.id)}
              >
                <Text className="text-action">+ 添加一组</Text>
              </View>
              {exercise.sets.length > 1 ? (
                <View
                  className="session-exercise__remove-set"
                  onClick={() => {
                    const lastSet = exercise.sets[exercise.sets.length - 1]
                    if (lastSet) {
                      removeSetFromActive(exercise.id, lastSet.id)
                    }
                  }}
                >
                  <Text className="session-exercise__remove-set-text">删除末组</Text>
                </View>
              ) : null}
            </View>
          </View>
        )
      })}
      <View className="session-controls">
        <View
          className="session-add-trigger hairline-top hairline-bottom"
          onClick={() => setDrawerOpen(true)}
        >
          <Text className="session-add-trigger__text">+ 添加动作</Text>
        </View>
        <View className="session-controls__inner">
          <View className="btn-primary" onClick={handleFinish}>
            <Text>完成并保存训练</Text>
          </View>
          <View className="session-abandon" onClick={handleAbandon}>
            <Text className="danger-action">放弃本次训练</Text>
          </View>
        </View>
      </View>
      {drawerOpen ? (
        <View className="session-drawer">
          <ScrollView scrollY className="session-drawer__scroll">
            <View className="session-drawer__head">
              <Text className="session-drawer__title">添加动作</Text>
              <View className="session-drawer__close" onClick={() => setDrawerOpen(false)}>
                <Text className="text-action">关闭</Text>
              </View>
            </View>
            <View className="session-drawer__search-wrap">
              <Input
                className="session-drawer__search"
                type="text"
                value={searchQuery}
                placeholder="搜索动作名称或器械"
                placeholderStyle="color: #8A939C"
                onInput={(event) => setSearchQuery(event.detail.value)}
              />
            </View>
            <ScrollView scrollX className="session-drawer__tabs-wrap">
              <View className="session-drawer__tabs">
                {MUSCLE_FILTERS.map((filter) => (
                  <View
                    key={filter}
                    className={`session-drawer__tab${muscleFilter === filter ? ' is-active' : ''}`}
                    onClick={() => setMuscleFilter(filter)}
                  >
                    <Text className="session-drawer__tab-text">{filter}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>
            {filteredExercises.length === 0 ? (
              <View className="session-drawer__empty">
                <Text className="session-drawer__empty-text">没有找到匹配的动作</Text>
              </View>
            ) : (
              filteredExercises.map((exercise) => (
                <View
                  key={exercise.id}
                  className="session-drawer__row"
                  onClick={() => handleAddExercise(exercise.id)}
                >
                  <View className="session-drawer__row-main">
                    <Text className="session-drawer__row-name">{exercise.name}</Text>
                    <Text className="session-drawer__row-meta">
                      {exercise.muscleGroup} · {exercise.equipment}
                    </Text>
                  </View>
                  <Text className="session-drawer__row-action">添加</Text>
                </View>
              ))
            )}
            <View className="session-drawer__bottom" />
          </ScrollView>
        </View>
      ) : null}
    </View>
  )
}
