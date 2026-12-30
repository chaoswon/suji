import { useEffect, useMemo } from 'react'
import { Button, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import CadenceStrip from '@/components/CadenceStrip/index'
import TopBar from '@/components/TopBar/index'
import { useSujiStore } from '@/store/useSujiStore'
import type { BodyRecord, WorkoutPlan } from '@/types/domain'
import {
  formatChineseDate,
  formatDuration,
  formatShortMonthDay,
  formatVolume,
  formatWeight,
  getPhaseLabel,
  getWeeklyCadence,
  parseDateKey,
} from '@/utils/format'
import './index.css'

const DAY_MS = 24 * 60 * 60 * 1000
let hasAutoGuidedOnboarding = false

function getThirtyDayBaseline(records: BodyRecord[], latest: BodyRecord): BodyRecord {
  const targetTime = parseDateKey(latest.date).getTime() - 30 * DAY_MS
  let baseline = records[0]
  for (const record of records) {
    if (parseDateKey(record.date).getTime() <= targetTime) {
      baseline = record
    }
  }
  return baseline
}

export default function TodayPage() {
  const hydrated = useSujiStore((state) => state.hydrated)
  const auth = useSujiStore((state) => state.auth)
  const onboardingCompleted = useSujiStore((state) => state.onboardingCompleted)
  const activeWorkout = useSujiStore((state) => state.activeWorkout)
  const plans = useSujiStore((state) => state.plans)
  const sessions = useSujiStore((state) => state.sessions)
  const bodyRecords = useSujiStore((state) => state.bodyRecords)
  const goal = useSujiStore((state) => state.goal)
  const preferences = useSujiStore((state) => state.preferences)
  const startWorkout = useSujiStore((state) => state.startWorkout)

  const unit = preferences.weightUnit
  const needsSetup = !auth.isLoggedIn || !onboardingCompleted

  useEffect(() => {
    if (hydrated && !auth.isLoggedIn && !hasAutoGuidedOnboarding) {
      hasAutoGuidedOnboarding = true
      Taro.navigateTo({ url: '/pages/onboarding/index' }).catch(() => {
        // Fallback: stay on welcome screen
      })
    }
  }, [hydrated, auth.isLoggedIn])

  const orderedSessions = useMemo(
    () => [...sessions].sort((a, b) => b.startedAt - a.startedAt),
    [sessions],
  )

  const recommendedPlan = useMemo<WorkoutPlan | null>(() => {
    if (plans.length === 0) {
      return null
    }
    const lastPlanId = orderedSessions.length > 0 ? orderedSessions[0].planId : null
    const lastIndex = lastPlanId ? plans.findIndex((plan) => plan.id === lastPlanId) : -1
    if (lastIndex >= 0) {
      return plans[(lastIndex + 1) % plans.length]
    }
    return plans[0]
  }, [plans, orderedSessions])

  const cadence = useMemo(() => getWeeklyCadence(sessions), [sessions])
  const weekCount = cadence.filter((day) => day.session !== null).length

  let doneSets = 0
  let totalSets = 0
  if (activeWorkout) {
    activeWorkout.exercises.forEach((exercise) => {
      totalSets += exercise.sets.length
      exercise.sets.forEach((set) => {
        if (set.completed) {
          doneSets += 1
        }
      })
    })
  }

  const latestRecord = bodyRecords.length > 0 ? bodyRecords[bodyRecords.length - 1] : null
  const baselineRecord = useMemo<BodyRecord | null>(() => {
    if (!latestRecord || bodyRecords.length < 2) {
      return null
    }
    return getThirtyDayBaseline(bodyRecords, latestRecord)
  }, [bodyRecords, latestRecord])

  const weightDeltaKg =
    latestRecord && baselineRecord ? latestRecord.weightKg - baselineRecord.weightKg : 0
  let weightDeltaText = latestRecord
    ? '已记录初始体重，继续记录后自动对比趋势'
    : '记录首次体测后开启体态追踪'
  if (latestRecord && baselineRecord) {
    if (Math.abs(weightDeltaKg) < 0.05) {
      weightDeltaText = '与 30 天前持平'
    } else {
      weightDeltaText = `较 30 天前${weightDeltaKg < 0 ? '下降' : '上升'} ${formatWeight(
        Math.abs(weightDeltaKg),
        unit,
      )}`
    }
  }

  let goalProgress = 0
  const hasWeightGoal = goal.targetWeightKg > 0 && goal.startWeightKg > 0
  if (latestRecord && hasWeightGoal) {
    const span = goal.startWeightKg - goal.targetWeightKg
    if (Math.abs(span) < 0.01) {
      goalProgress = 1
    } else {
      const ratio = (goal.startWeightKg - latestRecord.weightKg) / span
      goalProgress = Math.min(1, Math.max(0, ratio))
    }
  }

  const latestSession = orderedSessions.length > 0 ? orderedSessions[0] : null

  const handleOpenOnboarding = () => {
    Taro.navigateTo({ url: '/pages/onboarding/index' })
  }

  const handleContinue = () => {
    Taro.navigateTo({ url: '/pages/session/index' })
  }

  const handleStartRecommended = () => {
    if (!recommendedPlan) {
      return
    }
    startWorkout(recommendedPlan.id)
    Taro.navigateTo({ url: '/pages/session/index' })
  }

  const handleCreatePlan = () => {
    Taro.navigateTo({ url: '/pages/plan-editor/index' })
  }

  const handleStartFree = () => {
    startWorkout()
    Taro.navigateTo({ url: '/pages/session/index' })
  }

  const handleSelectSession = (id: string) => {
    Taro.navigateTo({ url: `/pages/session-detail/index?id=${id}` })
  }

  const handleOpenBodyLog = () => {
    Taro.navigateTo({ url: '/pages/body-log/index' })
  }

  const handleOpenGoal = () => {
    Taro.navigateTo({ url: '/pages/goal/index' })
  }

  const handleOpenTrain = () => {
    Taro.switchTab({ url: '/pages/train/index' })
  }

  if (needsSetup) {
    return (
      <View className="page-container today-page">
        <View className="today-topband">
          <TopBar variant="brand" rightText={formatChineseDate(new Date())} surface="band" />
          <View className="today-focus">
            <Text className="today-focus__title">建立你的个人训练与体态档案</Text>
            <Text className="today-focus__meta">
              微信登录后录入身高体重、阶段目标与训练计划，开始记录每一次真实进步。
            </Text>
            <Button className="btn-primary today-focus__cta" onClick={handleOpenOnboarding}>
              {auth.isLoggedIn ? '继续完成档案与计划设置' : '微信登录并开始设置'}
            </Button>
          </View>
        </View>

        <View className="today-setup">
          <Text className="today-heading">开始前的三项准备</Text>
          <View className="today-setup__list hairline-top hairline-bottom">
            <View className="today-setup__row hairline-bottom">
              <Text className="today-setup__title">微信登录与称呼</Text>
              <Text className="today-setup__desc">确认个人身份并建立本地持久档案</Text>
            </View>
            <View className="today-setup__row hairline-bottom">
              <Text className="today-setup__title">录入身体数据与目标</Text>
              <Text className="today-setup__desc">记录初始体重、体脂围度与每周训练频次</Text>
            </View>
            <View className="today-setup__row">
              <Text className="today-setup__title">创建专属训练计划</Text>
              <Text className="today-setup__desc">从动作库挑选或自定义动作，设定组数与重量</Text>
            </View>
          </View>
        </View>
      </View>
    )
  }

  return (
    <View className="page-container today-page">
      <View className="today-topband">
        <TopBar variant="brand" rightText={formatChineseDate(new Date())} surface="band" />

        <View className="today-focus">
          {activeWorkout ? (
            <>
              <Text className="today-focus__title">{`训练进行中：${activeWorkout.title}`}</Text>
              <Text className="today-focus__meta">{`${doneSets} / ${totalSets} 组已完成`}</Text>
              <Button className="btn-primary today-focus__cta" onClick={handleContinue}>
                继续当前训练
              </Button>
            </>
          ) : recommendedPlan ? (
            <>
              <Text className="today-focus__title">{recommendedPlan.name}</Text>
              <Text className="today-focus__meta">
                {`预计 ${recommendedPlan.estimatedMinutes} 分钟 · ${recommendedPlan.exercises.length} 个动作${
                  recommendedPlan.focus.length > 0 ? ` · ${recommendedPlan.focus.join('、')}` : ''
                }`}
              </Text>
              <Button className="btn-primary today-focus__cta" onClick={handleStartRecommended}>
                开始今日训练
              </Button>
            </>
          ) : (
            <>
              <Text className="today-focus__title">创建你的第一个训练计划</Text>
              <Text className="today-focus__meta">
                设定常用动作与目标组数，每次训练一键开练并追踪容量变化。
              </Text>
              <Button className="btn-primary today-focus__cta" onClick={handleCreatePlan}>
                新建训练计划
              </Button>
              <View className="today-focus__alt" onClick={handleStartFree}>
                <Text className="text-action">先自由开始一次训练</Text>
              </View>
            </>
          )}
        </View>
      </View>

      <View className="today-cadence">
        <View className="today-row-head">
          <Text className="today-heading">本周训练节律</Text>
          <Text className="today-head-meta tabular-nums">{`已完成 ${weekCount} / ${goal.weeklySessions} 次`}</Text>
        </View>
        <CadenceStrip days={cadence} onSelectSession={handleSelectSession} />
      </View>

      <View className="today-snapshot">
        <View className="today-row-head">
          <Text className="today-heading">体态快照</Text>
          <View className="today-link-hit" onClick={handleOpenBodyLog}>
            <Text className="text-action">{latestRecord ? '记录体测' : '记录首次体测'}</Text>
          </View>
        </View>
        <View className="today-weight">
          <Text className="today-weight__value tabular-nums">
            {latestRecord ? formatWeight(latestRecord.weightKg, unit, false) : '--'}
          </Text>
          <Text className="today-weight__unit">{unit}</Text>
        </View>
        <Text
          className={`today-weight__delta${
            latestRecord && baselineRecord && weightDeltaKg < 0 ? ' is-positive' : ''
          }`}
        >
          {weightDeltaText}
        </Text>
        <View className="today-ledger">
          <View className="today-ledger__row">
            <Text className="today-ledger__label">体脂率</Text>
            <Text className="today-ledger__value tabular-nums">
              {latestRecord && latestRecord.bodyFatPct !== null
                ? `${latestRecord.bodyFatPct}%`
                : '未记录'}
            </Text>
          </View>
          <View className="today-ledger__row">
            <Text className="today-ledger__label">腰围</Text>
            <Text className="today-ledger__value tabular-nums">
              {latestRecord && latestRecord.waistCm !== null
                ? `${latestRecord.waistCm} cm`
                : '未记录'}
            </Text>
          </View>
          <View className="today-ledger__row today-ledger__row--goal" onClick={handleOpenGoal}>
            <View className="today-ledger__line">
              <Text className="today-ledger__label">阶段目标</Text>
              <Text className="today-ledger__value tabular-nums">
                {goal.targetWeightKg > 0
                  ? `${getPhaseLabel(goal.phase)} · 目标 ${formatWeight(goal.targetWeightKg, unit)}`
                  : '点击设定阶段目标'}
              </Text>
            </View>
            {hasWeightGoal ? (
              <View className="today-progress-track">
                <View
                  className="today-progress-fill"
                  style={{ width: `${Math.round(goalProgress * 100)}%` }}
                />
              </View>
            ) : null}
          </View>
        </View>
      </View>

      <View className="today-latest">
        <View className="today-row-head">
          <Text className="today-heading">最近一次训练</Text>
          <View className="today-link-hit" onClick={handleOpenTrain}>
            <Text className="text-action">全部记录</Text>
          </View>
        </View>
        {latestSession ? (
          <View
            className="today-latest-row"
            onClick={() => handleSelectSession(latestSession.id)}
          >
            <View className="today-latest-row__main">
              <Text className="today-latest-row__title">{latestSession.title}</Text>
              <Text className="today-latest-row__meta">
                {`${formatShortMonthDay(latestSession.dateKey)} · ${formatDuration(
                  latestSession.durationSec,
                )} · ${latestSession.completedSets} 组`}
              </Text>
            </View>
            <View className="today-latest-row__side">
              <Text className="today-latest-row__volume tabular-nums">
                {formatVolume(latestSession.totalVolumeKg, unit)}
              </Text>
              <View className="today-chevron" />
            </View>
          </View>
        ) : (
          <Text className="today-empty">完成首次训练后，这里会汇总你的训练容量与时长。</Text>
        )}
      </View>
    </View>
  )
}
