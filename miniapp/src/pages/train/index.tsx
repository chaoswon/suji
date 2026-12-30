import { useMemo, useState } from 'react'
import { Button, Input, ScrollView, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import SegmentedControl from '@/components/SegmentedControl/index'
import type { SegmentedOption } from '@/components/SegmentedControl/index'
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
const CUSTOM_MUSCLE_OPTIONS: Array<SegmentedOption<MuscleGroup>> = [
  { label: '胸', value: '胸' },
  { label: '背', value: '背' },
  { label: '腿', value: '腿' },
  { label: '肩', value: '肩' },
  { label: '核心', value: '核心' },
  { label: '手臂', value: '手臂' },
]

export default function TrainPage() {
  const [tab, setTab] = useState<TrainTab>('plans')
  const [filter, setFilter] = useState<ExerciseFilter>('全部')
  const [query, setQuery] = useState('')
  const [customOpen, setCustomOpen] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>('腿')
  const [customEquipment, setCustomEquipment] = useState('')

  const activeWorkout = useSujiStore((state) => state.activeWorkout)
  const plans = useSujiStore((state) => state.plans)
  const sessions = useSujiStore((state) => state.sessions)
  const exercises = useSujiStore((state) => state.exercises)
  const preferences = useSujiStore((state) => state.preferences)
  const startWorkout = useSujiStore((state) => state.startWorkout)
  const addCustomExercise = useSujiStore((state) => state.addCustomExercise)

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

  const handleOpenPlanEditor = (planId?: string) => {
    const url = planId ? `/pages/plan-editor/index?id=${planId}` : '/pages/plan-editor/index'
    Taro.navigateTo({ url })
  }

  const handleResume = () => {
    Taro.navigateTo({ url: '/pages/session/index' })
  }

  const handleOpenSession = (sessionId: string) => {
    Taro.navigateTo({ url: `/pages/session-detail/index?id=${sessionId}` })
  }

  const handleAddCustomExercise = () => {
    const trimmed = customName.trim()
    if (!trimmed) {
      Taro.showToast({ title: '请输入动作名称', icon: 'none' })
      return
    }
    addCustomExercise({
      name: trimmed,
      muscleGroup: customMuscle,
      equipment: customEquipment.trim() || '自重',
    })
    setCustomName('')
    setCustomEquipment('')
    setCustomOpen(false)
    Taro.showToast({ title: '已添加自定义动作', icon: 'success' })
  }

  const renderPlans = () => (
    <View className="train-section">
      {activeWorkout ? (
        <View className="train-notice" onClick={handleResume}>
          <Text className="train-notice__text">{`进行中的训练：${activeWorkout.title}`}</Text>
          <Text className="text-action">继续</Text>
        </View>
      ) : null}

      {plans.length === 0 ? (
        <View className="train-empty-panel">
          <View className="train-empty-box hairline-top hairline-bottom">
            <Text className="train-row-title">还没有训练计划</Text>
            <Text className="train-row-sub">
              创建你的专属分化计划，设定常用动作与目标组数，随时一键开始训练。
            </Text>
          </View>
          <View className="train-free">
            <Button className="btn-primary" onClick={() => handleOpenPlanEditor()}>
              新建训练计划
            </Button>
            <View className="train-alt-link" onClick={() => handleStartPlan()}>
              <Text className="text-action">自由开始一次训练</Text>
            </View>
          </View>
        </View>
      ) : (
        <>
          <View className="train-plan-head">
            <Text className="train-plan-head__title">我的训练计划</Text>
            <View onClick={() => handleOpenPlanEditor()}>
              <Text className="text-action">+ 新建计划</Text>
            </View>
          </View>
          <View className="train-list">
            {plans.map((plan) => {
              const preview = plan.exercises
                .map((template) => exerciseNameMap[template.exerciseId] || template.exerciseId)
                .join(' · ')
              return (
                <View key={plan.id} className="train-plan-row">
                  <View
                    className="train-plan-row__main"
                    onClick={() => handleStartPlan(plan.id)}
                  >
                    <Text className="train-row-title">{plan.name}</Text>
                    <Text className="train-row-sub">{`预计 ${plan.estimatedMinutes} 分钟 · ${plan.exercises.length} 个动作`}</Text>
                    {preview ? <Text className="train-row-preview">{preview}</Text> : null}
                  </View>
                  <View className="train-plan-row__ops">
                    <View
                      className="train-plan-row__op"
                      onClick={() => handleOpenPlanEditor(plan.id)}
                    >
                      <Text className="train-plan-row__edit">编辑</Text>
                    </View>
                    <View
                      className="train-plan-row__op"
                      onClick={() => handleStartPlan(plan.id)}
                    >
                      <Text className="text-action">开始</Text>
                    </View>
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
        </>
      )}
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
        {orderedSessions.length === 0 ? (
          <Text className="train-empty">
            暂无训练记录，完成一次训练后将自动统计容量与个人最佳纪录。
          </Text>
        ) : null}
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
        <View className="train-custom-toggle" onClick={() => setCustomOpen(!customOpen)}>
          <Text className="text-action">{customOpen ? '收起' : '+ 自定义'}</Text>
        </View>
      </View>
      {customOpen ? (
        <View className="train-custom-box hairline-top hairline-bottom">
          <View className="train-custom-box__inputs">
            <Input
              className="train-custom-box__input"
              value={customName}
              placeholder="输入新动作名称"
              placeholderStyle="color: #8A939C"
              onInput={(event) => setCustomName(event.detail.value)}
            />
            <Input
              className="train-custom-box__input"
              value={customEquipment}
              placeholder="器械（如哑铃/自重）"
              placeholderStyle="color: #8A939C"
              onInput={(event) => setCustomEquipment(event.detail.value)}
            />
          </View>
          <SegmentedControl
            compact
            options={CUSTOM_MUSCLE_OPTIONS}
            value={customMuscle}
            onChange={setCustomMuscle}
          />
          <View className="train-custom-box__submit" onClick={handleAddCustomExercise}>
            <Text className="text-action">确认添加至动作库</Text>
          </View>
        </View>
      ) : null}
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
                  {`${exercise.muscleGroup} · ${exercise.equipment}${
                    exercise.cue ? ` · ${exercise.cue}` : ''
                  }`}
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
