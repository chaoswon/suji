import { useMemo, useState } from 'react'
import { Button, Input, ScrollView, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import SegmentedControl from '@/components/SegmentedControl/index'
import TopBar from '@/components/TopBar/index'
import { useSujiStore } from '@/store/useSujiStore'
import type { MuscleGroup } from '@/types/domain'
import {
  formatDuration,
  formatShortMonthDay,
  formatVolume,
  formatWeight,
  getExercisePrMap,
} from '@/utils/format'
import './index.css'

type TrainTab = 'plans' | 'history' | 'exercises'
type ExerciseFilter = '全部' | MuscleGroup

const TRAIN_TABS: Array<{ label: string; value: TrainTab }> = [
  { label: '训练计划', value: 'plans' },
  { label: '历史记录', value: 'history' },
  { label: '动作库', value: 'exercises' },
]

const EXERCISE_FILTERS: ExerciseFilter[] = ['全部', '胸', '背', '腿', '肩', '核心', '手臂']

export default function TrainPage() {
  const [tab, setTab] = useState<TrainTab>('plans')
  const [filter, setFilter] = useState<ExerciseFilter>('全部')
  const [query, setQuery] = useState('')

  const activeWorkout = useSujiStore((state) => state.activeWorkout)
  const plans = useSujiStore((state) => state.plans)
  const sessions = useSujiStore((state) => state.sessions)
  const exercises = useSujiStore((state) => state.exercises)
  const preferences = useSujiStore((state) => state.preferences)
  const startWorkout = useSujiStore((state) => state.startWorkout)

  const unit = preferences.weightUnit

  const exerciseNameMap = useMemo(() => {
    const map: Record<string, string> = {}
    exercises.forEach((exercise) => {
      map[exercise.id] = exercise.name
    })
    return map
  }, [exercises])

  const prMap = useMemo(() => getExercisePrMap(sessions), [sessions])

  const orderedSessions = useMemo(
    () => [...sessions].sort((a, b) => b.startedAt - a.startedAt),
    [sessions],
  )

  const totalVolumeKg = useMemo(
    () => orderedSessions.reduce((sum, session) => sum + session.totalVolumeKg, 0),
    [orderedSessions],
  )

  const avgMinutes = useMemo(() => {
    if (orderedSessions.length === 0) {
      return 0
    }
    const totalSec = orderedSessions.reduce((sum, session) => sum + session.durationSec, 0)
    return Math.round(totalSec / orderedSessions.length / 60)
  }, [orderedSessions])

  const filteredExercises = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return exercises.filter((exercise) => {
      if (filter !== '全部' && exercise.muscleGroup !== filter) {
        return false
      }
      if (!keyword) {
        return true
      }
      return (
        exercise.name.toLowerCase().includes(keyword) ||
        exercise.equipment.toLowerCase().includes(keyword)
      )
    })
  }, [exercises, filter, query])

  const handleStartPlan = (planId?: string) => {
    startWorkout(planId)
    Taro.navigateTo({ url: '/pages/session/index' })
  }

  const handleResume = () => {
    Taro.navigateTo({ url: '/pages/session/index' })
  }

  const handleOpenSession = (sessionId: string) => {
    Taro.navigateTo({ url: `/pages/session-detail/index?id=${sessionId}` })
  }

  const renderPlans = () => (
    <View className="train-section">
      {activeWorkout ? (
        <View className="train-notice" onClick={handleResume}>
          <Text className="train-notice__text">{`进行中的训练：${activeWorkout.title}`}</Text>
          <Text className="text-action">继续</Text>
        </View>
      ) : null}
      <View className="train-list">
        {plans.map((plan) => {
          const preview = plan.exercises
            .map((template) => exerciseNameMap[template.exerciseId] || template.exerciseId)
            .join(' · ')
          return (
            <View
              key={plan.id}
              className="train-plan-row"
              onClick={() => handleStartPlan(plan.id)}
            >
              <View className="train-plan-row__main">
                <Text className="train-row-title">{plan.name}</Text>
                <Text className="train-row-sub">{`预计 ${plan.estimatedMinutes} 分钟 · ${plan.exercises.length} 个动作`}</Text>
                <Text className="train-row-preview">{preview}</Text>
              </View>
              <View className="train-plan-row__action">
                <Text className="text-action">开始</Text>
              </View>
            </View>
          )
        })}
      </View>
      <View className="train-free">
        <Button className="btn-primary" onClick={() => handleStartPlan()}>
          自由开始一次训练
        </Button>
      </View>
    </View>
  )

  const renderHistory = () => (
    <View className="train-section">
      <View className="train-strip">
        <View className="train-strip__cell">
          <Text className="train-strip__label">累计训练</Text>
          <Text className="train-strip__value tabular-nums">{`${orderedSessions.length} 次`}</Text>
        </View>
        <View className="train-strip__cell train-strip__cell--divided">
          <Text className="train-strip__label">总容量</Text>
          <Text className="train-strip__value tabular-nums">
            {formatVolume(totalVolumeKg, unit)}
          </Text>
        </View>
        <View className="train-strip__cell train-strip__cell--divided">
          <Text className="train-strip__label">平均时长</Text>
          <Text className="train-strip__value tabular-nums">{`${avgMinutes} 分钟`}</Text>
        </View>
      </View>
      <View className="train-list">
        {orderedSessions.map((session) => (
          <View
            key={session.id}
            className="train-history-row"
            onClick={() => handleOpenSession(session.id)}
          >
            <View className="train-history-row__main">
              <Text className="train-row-title">{session.title}</Text>
              <Text className="train-row-sub">
                {`${formatShortMonthDay(session.dateKey)} · ${formatDuration(
                  session.durationSec,
                )} · ${session.completedSets} 组`}
              </Text>
              {session.newPrs.length > 0 ? (
                <Text className="train-pr-line">{`刷新 ${session.newPrs.length} 项纪录`}</Text>
              ) : null}
            </View>
            <Text className="train-history-row__volume tabular-nums">
              {formatVolume(session.totalVolumeKg, unit)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  )

  const renderExercises = () => (
    <View className="train-section">
      <View className="train-search">
        <Input
          className="train-search__input"
          value={query}
          placeholder="搜索动作名称或器械"
          placeholderClass="train-search__placeholder"
          onInput={(event) => setQuery(event.detail.value)}
        />
      </View>
      <ScrollView scrollX className="train-filters">
        <View className="train-filters__inner">
          {EXERCISE_FILTERS.map((item) => (
            <View
              key={item}
              className={`train-filter${filter === item ? ' is-active' : ''}`}
              onClick={() => setFilter(item)}
            >
              <Text className="train-filter__label">{item}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <View className="train-list">
        {filteredExercises.map((exercise) => {
          const pr = prMap[exercise.id]
          return (
            <View key={exercise.id} className="train-exercise-row">
              <View className="train-exercise-row__main">
                <Text className="train-row-title">{exercise.name}</Text>
                <Text className="train-row-sub">
                  {`${exercise.muscleGroup} · ${exercise.equipment} · ${exercise.cue}`}
                </Text>
              </View>
              <Text className="train-exercise-row__pr tabular-nums">
                {pr ? `最佳 ${formatWeight(pr.weightKg, unit)}` : '未记录'}
              </Text>
            </View>
          )
        })}
        {filteredExercises.length === 0 ? (
          <Text className="train-empty">没有匹配的动作</Text>
        ) : null}
      </View>
    </View>
  )

  return (
    <View className="page-container train-page">
      <TopBar variant="page" title="训练" surface="canvas" />
      <View className="train-tabs">
        <SegmentedControl options={TRAIN_TABS} value={tab} onChange={setTab} />
      </View>
      {tab === 'plans' ? renderPlans() : null}
      {tab === 'history' ? renderHistory() : null}
      {tab === 'exercises' ? renderExercises() : null}
    </View>
  )
}
