import { useMemo } from 'react'
import { Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import FancyDaysEntry from '@/components/FancyDaysEntry/index'
import SegmentedControl from '@/components/SegmentedControl/index'
import TopBar from '@/components/TopBar/index'
import { useSujiStore } from '@/store/useSujiStore'
import type { WeightUnit } from '@/types/domain'
import { formatWeight, getExercisePrMap, getPhaseLabel } from '@/utils/format'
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
  const auth = useSujiStore((state) => state.auth)
  const profile = useSujiStore((state) => state.profile)
  const goal = useSujiStore((state) => state.goal)
  const preferences = useSujiStore((state) => state.preferences)
  const exercises = useSujiStore((state) => state.exercises)
  const sessions = useSujiStore((state) => state.sessions)
  const updateProfile = useSujiStore((state) => state.updateProfile)
  const updatePreferences = useSujiStore((state) => state.updatePreferences)
  const logout = useSujiStore((state) => state.logout)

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

  const handleOpenOnboarding = () => {
    Taro.navigateTo({ url: '/pages/onboarding/index' })
  }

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

  const handleBindPhone = () => {
    Taro.showModal({
      title: '手机号标识',
      content: profile.phoneMasked
        ? `当前已记录 ${profile.phoneMasked}，是否清除该手机号？`
        : '如需修改个人档案与登录信息，可前往设置页面完善。',
      confirmText: profile.phoneMasked ? '清除' : '去完善',
      confirmColor: profile.phoneMasked ? '#D93829' : '#155EEF',
    }).then((result) => {
      if (!result.confirm) {
        return
      }
      if (profile.phoneMasked) {
        updateProfile({ phoneMasked: '' })
        Taro.showToast({ title: '已清除手机号', icon: 'none' })
      } else {
        handleOpenEdit()
      }
    })
  }

  const handleLogout = () => {
    Taro.showModal({
      title: '退出登录',
      content: '退出后将清空当前设备上的本地登录状态与训练档案，确定继续吗？',
      confirmText: '退出登录',
      confirmColor: '#D93829',
    }).then((result) => {
      if (result.confirm) {
        logout()
        Taro.showToast({ title: '已退出登录', icon: 'none' })
        Taro.switchTab({ url: '/pages/today/index' })
      }
    })
  }

  const metaParts: string[] = []
  if (profile.gender) {
    metaParts.push(profile.gender)
  }
  if (profile.heightCm > 0) {
    metaParts.push(`${profile.heightCm} cm`)
  }
  if (profile.age > 0) {
    metaParts.push(`${profile.age} 岁`)
  }
  if (profile.experience) {
    metaParts.push(profile.experience)
  }

  return (
    <View className="page-container profile-page">
      <View className="profile-topband">
        <TopBar variant="page" title="我的" surface="band" />

        {auth.isLoggedIn ? (
          <View className="profile-identity">
            <View className="profile-identity__avatar">
              <Text className="profile-identity__initial">
                {profile.avatarInitials || profile.nickname.slice(0, 1) || '我'}
              </Text>
            </View>
            <View className="profile-identity__main">
              <Text className="profile-identity__name">{profile.nickname || '微信用户'}</Text>
              <Text className="profile-identity__meta">
                {metaParts.length > 0 ? metaParts.join(' · ') : '尚未完善基础资料'}
              </Text>
            </View>
            <View className="profile-link-hit" onClick={handleOpenEdit}>
              <Text className="text-action">编辑</Text>
            </View>
          </View>
        ) : (
          <View className="profile-identity" onClick={handleOpenOnboarding}>
            <View className="profile-identity__avatar">
              <Text className="profile-identity__initial">塑</Text>
            </View>
            <View className="profile-identity__main">
              <Text className="profile-identity__name">尚未登录</Text>
              <Text className="profile-identity__meta">登录后建立个人体测档案与训练计划</Text>
            </View>
            <View className="profile-link-hit">
              <Text className="text-action">去登录</Text>
            </View>
          </View>
        )}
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
            {goal.targetWeightKg > 0 ? formatWeight(goal.targetWeightKg, unit) : '未设定'}
          </Text>
        </View>
        <View className="profile-ledger__row">
          <Text className="profile-ledger__label">目标体脂率</Text>
          <Text className="profile-ledger__value tabular-nums">
            {goal.targetBodyFatPct > 0 ? `${goal.targetBodyFatPct}%` : '未设定'}
          </Text>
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
        {topPrs.length === 0 ? (
          <Text className="profile-empty">暂无个人最佳纪录，完成首次训练后自动生成。</Text>
        ) : null}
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
        <View
          className="profile-ledger__row"
          onClick={auth.isLoggedIn ? handleBindPhone : handleOpenOnboarding}
        >
          <Text className="profile-ledger__label">微信账号</Text>
          <Text className="profile-ledger__value tabular-nums">
            {auth.isLoggedIn ? profile.phoneMasked || '已登录微信' : '点击微信登录'}
          </Text>
        </View>
        {auth.isLoggedIn ? (
          <View className="profile-ledger__row" onClick={handleLogout}>
            <Text className="danger-action">退出登录并清空本地数据</Text>
          </View>
        ) : null}
      </View>

      <View className="profile-band profile-band--spaced">
        <View className="profile-band__head">
          <Text className="profile-band__title">更多作品</Text>
        </View>
        <FancyDaysEntry />
      </View>
    </View>
  )
}
