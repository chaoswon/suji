import { useState } from 'react'
import { Input, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import SegmentedControl from '@/components/SegmentedControl'
import type { SegmentedOption } from '@/components/SegmentedControl'
import TopBar from '@/components/TopBar'
import { useSujiStore } from '@/store/useSujiStore'
import type { GoalPhase } from '@/types/domain'
import { displayNumberToKg, formatWeight } from '@/utils/format'
import './index.css'

type GenderChoice = '男' | '女' | '保密'

const PHASE_OPTIONS: Array<SegmentedOption<GoalPhase>> = [
  { label: '减脂塑形', value: 'cut' },
  { label: '增肌强化', value: 'bulk' },
  { label: '体态维持', value: 'maintain' },
]

const WEEKLY_OPTIONS: Array<SegmentedOption<string>> = [
  { label: '3 次', value: '3' },
  { label: '4 次', value: '4' },
  { label: '5 次', value: '5' },
  { label: '6 次', value: '6' },
]

const GENDER_OPTIONS: Array<SegmentedOption<GenderChoice>> = [
  { label: '男', value: '男' },
  { label: '女', value: '女' },
  { label: '保密', value: '保密' },
]

const EXPERIENCE_OPTIONS: Array<SegmentedOption<string>> = [
  { label: '入门', value: '入门' },
  { label: '进阶', value: '进阶' },
  { label: '高阶', value: '高阶' },
]

function goBack(fallbackUrl: string): void {
  Taro.navigateBack().catch(() => {
    Taro.switchTab({ url: fallbackUrl })
  })
}

export default function GoalPage() {
  const goal = useSujiStore((state) => state.goal)
  const profile = useSujiStore((state) => state.profile)
  const unit = useSujiStore((state) => state.preferences.weightUnit)
  const updateGoal = useSujiStore((state) => state.updateGoal)
  const updateProfile = useSujiStore((state) => state.updateProfile)

  const [phase, setPhase] = useState<GoalPhase>(goal.phase)
  const [targetWeightText, setTargetWeightText] = useState(
    goal.targetWeightKg > 0 ? formatWeight(goal.targetWeightKg, unit, false) : '',
  )
  const [targetBodyFatText, setTargetBodyFatText] = useState(
    goal.targetBodyFatPct > 0 ? String(goal.targetBodyFatPct) : '',
  )
  const [weeklySessionsText, setWeeklySessionsText] = useState(String(goal.weeklySessions || 4))
  const [nickname, setNickname] = useState(profile.nickname)
  const [gender, setGender] = useState<GenderChoice>(profile.gender)
  const [heightText, setHeightText] = useState(profile.heightCm > 0 ? String(profile.heightCm) : '')
  const [ageText, setAgeText] = useState(profile.age > 0 ? String(profile.age) : '')
  const [experience, setExperience] = useState(profile.experience)

  const handleSave = () => {
    const nicknameValue = nickname.trim()
    const targetWeightDisplay = Number(targetWeightText)
    const targetBodyFatTrimmed = targetBodyFatText.trim()
    const targetBodyFat = targetBodyFatTrimmed === '' ? 0 : Number(targetBodyFatTrimmed)
    const heightValue = Number(heightText)
    const ageValue = Number(ageText)
    const weeklySessions = Number(weeklySessionsText)

    if (nicknameValue === '') {
      Taro.showToast({ title: '请输入昵称', icon: 'none' })
      return
    }
    if (!Number.isFinite(targetWeightDisplay) || targetWeightDisplay <= 0) {
      Taro.showToast({ title: '请输入有效的目标体重', icon: 'none' })
      return
    }
    if (!Number.isFinite(targetBodyFat) || targetBodyFat < 0) {
      Taro.showToast({ title: '请输入有效的目标体脂率', icon: 'none' })
      return
    }
    if (!Number.isFinite(heightValue) || heightValue <= 0) {
      Taro.showToast({ title: '请输入有效的身高', icon: 'none' })
      return
    }
    if (!Number.isFinite(ageValue) || ageValue <= 0) {
      Taro.showToast({ title: '请输入有效的年龄', icon: 'none' })
      return
    }
    if (!Number.isFinite(weeklySessions) || weeklySessions <= 0) {
      Taro.showToast({ title: '请选择每周训练频次', icon: 'none' })
      return
    }

    updateGoal({
      phase,
      targetWeightKg: displayNumberToKg(targetWeightDisplay, unit),
      targetBodyFatPct: targetBodyFat,
      weeklySessions,
    })
    updateProfile({
      nickname: nicknameValue,
      avatarInitials: nicknameValue.slice(0, 1),
      gender,
      heightCm: heightValue,
      age: ageValue,
      experience,
    })
    Taro.showToast({ title: '设置已保存', icon: 'success' })
    goBack('/pages/profile/index')
  }

  return (
    <View className="page-container goal-page">
      <TopBar variant="page" title="目标与资料" showBack surface="white" />
      <View className="goal-section">
        <View className="goal-section__head">
          <Text className="goal-section__title">阶段目标</Text>
        </View>
        <View className="goal-phase hairline-top hairline-bottom">
          <SegmentedControl options={PHASE_OPTIONS} value={phase} onChange={setPhase} />
        </View>
        <View className="goal-rows">
          <View className="goal-row">
            <Text className="goal-row__label">目标体重 ({unit})</Text>
            <Input
              className="goal-input tabular-nums"
              type="digit"
              value={targetWeightText}
              placeholder="0"
              placeholderStyle="color: #8A939C"
              onInput={(event) => setTargetWeightText(event.detail.value)}
            />
          </View>
          <View className="goal-row">
            <Text className="goal-row__label">目标体脂率 (%)</Text>
            <Input
              className="goal-input tabular-nums"
              type="digit"
              value={targetBodyFatText}
              placeholder="0"
              placeholderStyle="color: #8A939C"
              onInput={(event) => setTargetBodyFatText(event.detail.value)}
            />
          </View>
          <View className="goal-row">
            <Text className="goal-row__label">每周训练频次</Text>
            <View className="goal-control">
              <SegmentedControl
                compact
                options={WEEKLY_OPTIONS}
                value={weeklySessionsText}
                onChange={setWeeklySessionsText}
              />
            </View>
          </View>
        </View>
      </View>
      <View className="goal-section">
        <View className="goal-section__head">
          <Text className="goal-section__title">基础资料</Text>
        </View>
        <View className="goal-rows hairline-top">
          <View className="goal-row">
            <Text className="goal-row__label">昵称</Text>
            <Input
              className="goal-input"
              type="text"
              maxlength={20}
              value={nickname}
              placeholder="请输入昵称"
              placeholderStyle="color: #8A939C"
              onInput={(event) => setNickname(event.detail.value)}
            />
          </View>
          <View className="goal-row">
            <Text className="goal-row__label">性别</Text>
            <View className="goal-control">
              <SegmentedControl
                compact
                options={GENDER_OPTIONS}
                value={gender}
                onChange={setGender}
              />
            </View>
          </View>
          <View className="goal-row">
            <Text className="goal-row__label">身高 (cm)</Text>
            <Input
              className="goal-input tabular-nums"
              type="number"
              value={heightText}
              placeholder="0"
              placeholderStyle="color: #8A939C"
              onInput={(event) => setHeightText(event.detail.value)}
            />
          </View>
          <View className="goal-row">
            <Text className="goal-row__label">年龄</Text>
            <Input
              className="goal-input tabular-nums"
              type="number"
              value={ageText}
              placeholder="0"
              placeholderStyle="color: #8A939C"
              onInput={(event) => setAgeText(event.detail.value)}
            />
          </View>
          <View className="goal-row">
            <Text className="goal-row__label">训练经验</Text>
            <View className="goal-control">
              <SegmentedControl
                compact
                options={EXPERIENCE_OPTIONS}
                value={experience}
                onChange={setExperience}
              />
            </View>
          </View>
        </View>
      </View>
      <View className="goal-actions">
        <View className="btn-primary" onClick={handleSave}>
          <Text>保存设置</Text>
        </View>
      </View>
    </View>
  )
}
