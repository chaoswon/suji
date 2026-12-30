import { useMemo, useState } from 'react'
import { Button, Input, ScrollView, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import SegmentedControl from '@/components/SegmentedControl/index'
import type { SegmentedOption } from '@/components/SegmentedControl/index'
import TopBar from '@/components/TopBar/index'
import { SPLIT_BLUEPRINTS } from '@/data/exercises'
import { useSujiStore } from '@/store/useSujiStore'
import type { MuscleGroup, Weekday } from '@/types/domain'
import {
  ALL_WEEKDAYS,
  formatDuration,
  formatShortMonthDay,
  formatVolume,
  formatWeekdays,
  formatWeight,
  getExercisePrMap,
  getPlanForWeekday,
  getPlanShortTag,
  getTodayWeekday,
  getWeekdayLabel,
  getWeekdayShort,
} from '@/utils/format'
import './index.css'

type TrainTab = 'plans' | 'history' | 'exercises'
type ExerciseFilter = '全部' | MuscleGroup

const TRAIN_TABS: Array<{ label: string; value: TrainTab }> = [
  { label: '一周课表', value: 'plans' },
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
  const [selectedDay, setSelectedDay] = useState<Weekday>(() => getTodayWeekday())
  const [assignSheetDay, setAssignSheetDay] = useState<Weekday | null>(null)
  const [blueprintSheetOpen, setBlueprintSheetOpen] = useState(false)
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
  const applySplitBlueprint = useSujiStore((state) => state.applySplitBlueprint)
  const assignPlanToWeekday = useSujiStore((state) => state.assignPlanToWeekday)
  const addCustomExercise = useSujiStore((state) => state.addCustomExercise)

  const unit = preferences.weightUnit
  const todayWeekday = getTodayWeekday()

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

  const selectedDayPlan = useMemo(
    () => getPlanForWeekday(plans, selectedDay),
    [plans, selectedDay],
  )

  const handleStartPlan = (planId?: string) => {
    startWorkout(planId)
    Taro.navigateTo({ url: '/pages/session/index' })
  }

  const handleOpenPlanEditor = (planId?: string, weekday?: Weekday) => {
    const params: string[] = []
    if (planId) {
      params.push(`id=${planId}`)
    }
    if (weekday) {
      params.push(`weekday=${weekday}`)
    }
    const queryStr = params.length > 0 ? `?${params.join('&')}` : ''
    Taro.navigateTo({ url: `/pages/plan-editor/index${queryStr}` })
  }

  const handleApplyBlueprint = (blueprintId: string, blueprintName: string) => {
    const doApply = () => {
      applySplitBlueprint(blueprintId)
      setBlueprintSheetOpen(false)
      Taro.showToast({ title: `已应用${blueprintName}`, icon: 'success' })
    }
    if (plans.length === 0) {
      doApply()
      return
    }
    Taro.showModal({
      title: '切换分化课表',
      content: `套用“${blueprintName}”将替换当前课表安排（历史训练记录保留），确定继续吗？`,
      confirmText: '确认套用',
      confirmColor: '#155EEF',
    }).then((res) => {
      if (res.confirm) {
        doApply()
      }
    })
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
          <View className="train-plan-head">
            <Text className="train-plan-head__title">快速选择一周分化结构</Text>
          </View>
          <View className="train-list">
            {SPLIT_BLUEPRINTS.map((bp) => (
              <View
                key={bp.id}
                className="train-plan-row"
                onClick={() => handleApplyBlueprint(bp.id, bp.name)}
              >
                <View className="train-plan-row__main">
                  <Text className="train-row-title">{`${bp.name} · 每周 ${bp.daysPerWeek} 练`}</Text>
                  <Text className="train-row-sub">{bp.summary}</Text>
                </View>
                <Text className="text-action">套用</Text>
              </View>
            ))}
          </View>
          <View className="train-free">
            <Button className="btn-primary" onClick={() => handleOpenPlanEditor(undefined, selectedDay)}>
              从零新建训练日
            </Button>
            <View className="train-alt-link" onClick={() => handleStartPlan()}>
              <Text className="text-action">自由开始一次训练</Text>
            </View>
          </View>
        </View>
      ) : (
        <>
          <View className="train-week-head">
            <Text className="train-plan-head__title">每周部位安排</Text>
            <View onClick={() => setBlueprintSheetOpen(true)}>
              <Text className="text-action">切换分化结构</Text>
            </View>
          </View>

          <View className="train-week-grid hairline-top hairline-bottom">
            {ALL_WEEKDAYS.map((day, index) => {
              const plan = getPlanForWeekday(plans, day)
              const active = selectedDay === day
              const isToday = day === todayWeekday
              return (
                <View
                  key={day}
                  className={`train-week-cell${active ? ' is-selected' : ''}${
                    index === ALL_WEEKDAYS.length - 1 ? ' is-last' : ''
                  }`}
                  onClick={() => setSelectedDay(day)}
                >
                  <Text className={`train-week-cell__day${isToday ? ' is-today' : ''}`}>
                    {getWeekdayShort(day)}
                  </Text>
                  <Text
                    className={`train-week-cell__tag${plan ? ' has-plan' : ''}${
                      active ? ' is-selected' : ''
                    }`}
                  >
                    {getPlanShortTag(plan)}
                  </Text>
                </View>
              )
            })}
          </View>

          <View className="train-day-detail hairline-bottom">
            {selectedDayPlan ? (
              <>
                <View className="train-day-detail__top">
                  <View className="train-day-detail__main">
                    <Text className="train-row-title">
                      {`${getWeekdayLabel(selectedDay)} · ${selectedDayPlan.name}`}
                    </Text>
                    <Text className="train-row-sub">
                      {`预计 ${selectedDayPlan.estimatedMinutes} 分钟 · ${selectedDayPlan.exercises.length} 个动作${
                        selectedDayPlan.focus.length > 0
                          ? ` · ${selectedDayPlan.focus.join('、')}`
                          : ''
                      }`}
                    </Text>
                    <Text className="train-row-preview">
                      {selectedDayPlan.exercises
                        .map((tpl) => exerciseNameMap[tpl.exerciseId] || tpl.exerciseId)
                        .join(' · ')}
                    </Text>
                  </View>
                </View>
                <View className="train-day-detail__ops">
                  <Text
                    className="text-action"
                    onClick={() => handleStartPlan(selectedDayPlan.id)}
                  >
                    开始此训练日
                  </Text>
                  <Text
                    className="train-plan-row__edit"
                    onClick={() => handleOpenPlanEditor(selectedDayPlan.id)}
                  >
                    编辑动作
                  </Text>
                  <Text
                    className="train-plan-row__edit"
                    onClick={() => setAssignSheetDay(selectedDay)}
                  >
                    更换部位
                  </Text>
                </View>
              </>
            ) : (
              <>
                <Text className="train-row-title">{`${getWeekdayLabel(selectedDay)} · 休息恢复日`}</Text>
                <Text className="train-row-sub">未分配固定部位，可保持恢复或安排训练日。</Text>
                <View className="train-day-detail__ops">
                  <Text className="text-action" onClick={() => setAssignSheetDay(selectedDay)}>
                    安排已有部位
                  </Text>
                  <Text
                    className="train-plan-row__edit"
                    onClick={() => handleOpenPlanEditor(undefined, selectedDay)}
                  >
                    {`为${getWeekdayLabel(selectedDay)}新建训练日`}
                  </Text>
                </View>
              </>
            )}
          </View>

          <View className="train-plan-head train-plan-head--spaced">
            <Text className="train-plan-head__title">全部部位训练日</Text>
            <View onClick={() => handleOpenPlanEditor()}>
              <Text className="text-action">+ 新建训练日</Text>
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
                    <Text className="train-row-sub">
                      {`${formatWeekdays(plan.weekdays)} · 预计 ${plan.estimatedMinutes} 分钟 · ${plan.exercises.length} 个动作`}
                    </Text>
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

      {assignSheetDay !== null ? (
        <View className="train-sheet-mask" onClick={() => setAssignSheetDay(null)}>
          <View className="train-sheet" onClick={(event) => event.stopPropagation()}>
            <View className="train-sheet__head hairline-bottom">
              <Text className="train-sheet__title">
                {`为${getWeekdayLabel(assignSheetDay)}选择训练部位`}
              </Text>
              <View onClick={() => setAssignSheetDay(null)}>
                <Text className="text-action">关闭</Text>
              </View>
            </View>
            {plans.map((plan) => {
              const assigned = plan.weekdays.includes(assignSheetDay)
              return (
                <View
                  key={plan.id}
                  className="train-sheet__row hairline-bottom"
                  onClick={() => {
                    assignPlanToWeekday(assignSheetDay, plan.id)
                    setAssignSheetDay(null)
                  }}
                >
                  <View className="train-sheet__main">
                    <Text className="train-row-title">{plan.name}</Text>
                    <Text className="train-row-sub">
                      {`${plan.exercises.length} 个动作 · ${plan.focus.join('、') || '综合'}`}
                    </Text>
                  </View>
                  <Text className={assigned ? 'train-pr-line' : 'text-action'}>
                    {assigned ? '已安排' : '选择'}
                  </Text>
                </View>
              )
            })}
            <View
              className="train-sheet__row"
              onClick={() => {
                assignPlanToWeekday(assignSheetDay, null)
                setAssignSheetDay(null)
              }}
            >
              <View className="train-sheet__main">
                <Text className="train-row-title">设为休息恢复日</Text>
                <Text className="train-row-sub">取消该日固定训练安排</Text>
              </View>
              <Text className="train-plan-row__edit">设置</Text>
            </View>
          </View>
        </View>
      ) : null}

      {blueprintSheetOpen ? (
        <View className="train-sheet-mask" onClick={() => setBlueprintSheetOpen(false)}>
          <View className="train-sheet" onClick={(event) => event.stopPropagation()}>
            <View className="train-sheet__head hairline-bottom">
              <Text className="train-sheet__title">选择分化课表结构</Text>
              <View onClick={() => setBlueprintSheetOpen(false)}>
                <Text className="text-action">关闭</Text>
              </View>
            </View>
            {SPLIT_BLUEPRINTS.map((bp, idx) => (
              <View
                key={bp.id}
                className={`train-sheet__row${
                  idx < SPLIT_BLUEPRINTS.length - 1 ? ' hairline-bottom' : ''
                }`}
                onClick={() => handleApplyBlueprint(bp.id, bp.name)}
              >
                <View className="train-sheet__main">
                  <Text className="train-row-title">{`${bp.name} · 每周 ${bp.daysPerWeek} 练`}</Text>
                  <Text className="train-row-sub">{bp.summary}</Text>
                </View>
                <Text className="text-action">套用</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  )
}
