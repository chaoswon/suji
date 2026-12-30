import { useMemo } from 'react'
import { Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import SegmentedControl from '@/components/SegmentedControl/index'
import TopBar from '@/components/TopBar/index'
import { useSujiStore } from '@/store/useSujiStore'
import type { WeightUnit } from '@/types/domain'
import {
  formatWeight,
  getExercisePrMap,
  getPhaseLabel,
} from '@/utils/format'
import './index.css'

const UNIT_OPTIONS: Array<{ label: string; value: WeightUnit }> = [
  { label: 'kg', value: 'kg' },
  { label: 'lb', value: 'lb' },
]

const REST_OPTIONS: Array<{ label: string; value: string }> = [
  { label: '60秒', value: '60' },
  { label: '90秒', value: '90' },
  { label: '120秒', value: '120' },
]

export default function ProfilePage() {
  const profile = useSujiStore((state) => state.profile)
  const goal = useSujiStore((state) => state.goal)
  const preferences = useSujiStore((state) => state.preferences)
  const exercises = useSujiStore((state) => state.exercises)
  const sessions = useSujiStore((state) => state.sessions)
  const updateProfile = useSujiStore((state) => state.updateProfile)
  const updatePreferences = useSujiStore((state) => state.updatePreferences)
  const resetDemoData = useSujiStore((state) => state.resetDemoData)

  const unit = preferences.weightUnit

  const topPrs = useMemo(() => {
    const prMap = getExercisePrMap(sessions)
    const nameMap: Record<string, string> = {}
    exercises.forEach((exercise) => {
      nameMap[exercise.id] = exercise.name
    })
    return Object.keys(prMap)
      .map((exerciseId) => ({
        exerciseId,
        exerciseName: nameMap[exerciseId] || exerciseId,
        weightKg: prMap[exerciseId].weightKg,
        reps: prMap[exerciseId].reps,
      }))
      .sort((a, b) => b.weightKg - a.weightKg)
      .slice(0, 5)
  }, [sessions, exercises])

  const handleOpenEdit = () => {
    Taro.navigateTo({ url: '/pages/goal/index' })
  }

  const handleUnitChange = (nextUnit: WeightUnit) => {
    updatePreferences({ weightUnit: nextUnit })
  }

  const handleRestChange = (nextRest: string) => {
    const parsed = Number(nextRest)
    if (!Number.isFinite(parsed)) {
      return
    }
    updatePreferences({ restSeconds: parsed })
  }

  const handleWechatTap = () => {
    const linked = profile.isWechatLinked
    if (linked) {
      Taro.showModal({
        title: '微信与手机号',
        content: `当前已绑定 ${profile.phoneMasked || '微信账号'}，可以解除绑定。`,
        confirmText: '解除绑定',
        confirmColor: '#D93829',
      }).then((result) => {
        if (result.confirm) {
          updateProfile({ isWechatLinked: false, phoneMasked: '' })
          Taro.showToast({ title: '已解除绑定', icon: 'none' })
        }
      })
      return
    }
    Taro.showModal({
      title: '绑定微信与手机号',
      content: '确认绑定当前微信与手机号？',
      confirmText: '确认绑定',
    }).then((result) => {
      if (result.confirm) {
        updateProfile({ isWechatLinked: true, phoneMasked: '138****6420' })
        Taro.showToast({ title: '绑定成功', icon: 'none' })
      }
    })
  }

  const handleReset = () => {
    Taro.showModal({
      title: '重置演示数据',
      content: '将清空当前修改并恢复演示数据，确定继续吗？',
      confirmText: '重置',
      confirmColor: '#D93829',
    }).then((result) => {
      if (result.confirm) {
        resetDemoData()
        Taro.showToast({ title: '已重置演示数据', icon: 'none' })
      }
    })
  }

  return (
    <View className="page-container profile-page">
      <View className="profile-topband">
        <TopBar variant="page" title="我的" surface="band" />

        <View className="profile-identity">
          <View className="profile-identity__avatar">
            <Text className="profile-identity__initial">{profile.avatarInitials}</Text>
          </View>
          <View className="profile-identity__main">
            <Text className="profile-identity__name">{profile.nickname}</Text>
            <Text className="profile-identity__meta">
              {`${profile.gender} · ${profile.heightCm} cm · ${profile.age} 岁 · ${profile.experience}`}
            </Text>
          </View>
          <View className="profile-link-hit" onClick={handleOpenEdit}>
            <Text className="text-action">编辑</Text>
          </View>
        </View>
      </View>

      <View className="profile-band">
        <View className="profile-band__head">
          <Text className="profile-band__title">当前阶段目标</Text>
          <View className="profile-link-hit" onClick={handleOpenEdit}>
            <Text className="text-action">调整</Text>
          </View>
        </View>
        <View className="profile-ledger__row">
          <Text className="profile-ledger__label">训练阶段</Text>
          <Text className="profile-ledger__value">{getPhaseLabel(goal.phase)}</Text>
        </View>
        <View className="profile-ledger__row">
          <Text className="profile-ledger__label">目标体重</Text>
          <Text className="profile-ledger__value tabular-nums">
            {formatWeight(goal.targetWeightKg, unit)}
          </Text>
        </View>
        <View className="profile-ledger__row">
          <Text className="profile-ledger__label">目标体脂率</Text>
          <Text className="profile-ledger__value tabular-nums">{`${goal.targetBodyFatPct}%`}</Text>
        </View>
        <View className="profile-ledger__row">
          <Text className="profile-ledger__label">每周训练频次</Text>
          <Text className="profile-ledger__value tabular-nums">{`${goal.weeklySessions} 次`}</Text>
        </View>
      </View>

      <View className="profile-band profile-band--spaced">
        <View className="profile-band__head">
          <Text className="profile-band__title">个人最佳纪录</Text>
        </View>
        {topPrs.map((pr) => (
          <View key={pr.exerciseId} className="profile-ledger__row">
            <Text className="profile-ledger__label profile-ledger__label--name">
              {pr.exerciseName}
            </Text>
            <Text className="profile-ledger__value tabular-nums">
              {`${formatWeight(pr.weightKg, unit)} × ${pr.reps} 次`}
            </Text>
          </View>
        ))}
        {topPrs.length === 0 ? <Text className="profile-empty">还没有个人纪录</Text> : null}
      </View>

      <View className="profile-band profile-band--spaced">
        <View className="profile-band__head">
          <Text className="profile-band__title">偏好与账号</Text>
        </View>
        <View className="profile-ledger__row">
          <Text className="profile-ledger__label">重量单位</Text>
          <View className="profile-control">
            <SegmentedControl compact options={UNIT_OPTIONS} value={unit} onChange={handleUnitChange} />
          </View>
        </View>
        <View className="profile-ledger__row">
          <Text className="profile-ledger__label">默认组间休息</Text>
          <View className="profile-control">
            <SegmentedControl
              compact
              options={REST_OPTIONS}
              value={String(preferences.restSeconds)}
              onChange={handleRestChange}
            />
          </View>
        </View>
        <View className="profile-ledger__row" onClick={handleWechatTap}>
          <Text className="profile-ledger__label">微信与手机号</Text>
          <Text className="profile-ledger__value tabular-nums">
            {profile.isWechatLinked ? profile.phoneMasked || '已绑定' : '点击绑定'}
          </Text>
        </View>
        <View className="profile-ledger__row" onClick={handleReset}>
          <Text className="danger-action">重置演示数据</Text>
        </View>
      </View>
    </View>
  )
}
