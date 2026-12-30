import { useMemo } from 'react'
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
  const activeWorkout = useSujiStore((state) => state.activeWorkout)
  const plans = useSujiStore((state) => state.plans)
  const sessions = useSujiStore((state) => state.sessions)
  const bodyRecords = useSujiStore((state) => state.bodyRecords)
  const goal = useSujiStore((state) => state.goal)
  const preferences = useSujiStore((state) => state.preferences)
  const startWorkout = useSujiStore((state) => state.startWorkout)

  const unit = preferences.weightUnit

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
  let weightDeltaText = '暂无体重对比数据'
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
  if (latestRecord && goal.targetWeightKg > 0) {
    const span = goal.startWeightKg - goal.targetWeightKg
    if (Math.abs(span) < 0.01) {
      goalProgress = 1
    } else {
      const ratio = (goal.startWeightKg - latestRecord.weightKg) / span
      goalProgress = Math.min(1, Math.max(0, ratio))
    }
  }

  const latestSession = orderedSessions.length > 0 ? orderedSessions[0] : null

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

  const handleSelectSession = (id: string) => {
    Taro.navigateTo({ url: `/pages/session-detail/index?id=${id}` })
  }

  const handleOpenBodyLog = () => {
    Taro.navigateTo({ url: '/pages/body-log/index' })
  }

  const handleOpenTrain = () => {
    Taro.switchTab({ url: '/pages/train/index' })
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
            <Text className="today-focus__meta">{`预计 ${recommendedPlan.estimatedMinutes} 分钟 · ${recommendedPlan.exercises.length} 个动作 · ${recommendedPlan.focus.join('、')}`}</Text>
            <Button className="btn-primary today-focus__cta" onClick={handleStartRecommended}>
              开始今日训练
            </Button>
          </>
        ) : (
          <Text className="today-focus__meta">暂无可用的训练计划</Text>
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
            <Text className="text-action">记录体测</Text>
          </View>
        </View>
        <View className="today-weight">
          <Text className="today-weight__value tabular-nums">
            {latestRecord ? formatWeight(latestRecord.weightKg, unit, false) : '--'}
          </Text>
          <Text className="today-weight__unit">{unit}</Text>
        </View>
        <Text className={`today-weight__delta${weightDeltaKg < 0 ? ' is-positive' : ''}`}>
          {weightDeltaText}
        </Text>
        <View className="today-ledger">
          <View className="today-ledger__row">
            <Text className="today-ledger__label">体脂率</Text>
            <Text className="today-ledger__value tabular-nums">
              {latestRecord ? `${latestRecord.bodyFatPct}%` : '--'}
            </Text>
          </View>
          <View className="today-ledger__row">
            <Text className="today-ledger__label">腰围</Text>
            <Text className="today-ledger__value tabular-nums">
              {latestRecord ? `${latestRecord.waistCm} cm` : '--'}
            </Text>
          </View>
          <View className="today-ledger__row today-ledger__row--goal">
            <View className="today-ledger__line">
              <Text className="today-ledger__label">阶段目标</Text>
              <Text className="today-ledger__value tabular-nums">
                {`${getPhaseLabel(goal.phase)} · 目标 ${formatWeight(goal.targetWeightKg, unit)}`}
              </Text>
            </View>
            <View className="today-progress-track">
              <View
                className="today-progress-fill"
                style={{ width: `${Math.round(goalProgress * 100)}%` }}
              />
            </View>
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
          <Text className="today-empty">还没有训练记录</Text>
        )}
      </View>
    </View>
  )
}
