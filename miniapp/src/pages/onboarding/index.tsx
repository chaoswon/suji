import { useMemo, useState } from 'react'
import { Button, Input, ScrollView, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import SegmentedControl from '@/components/SegmentedControl/index'
import type { SegmentedOption } from '@/components/SegmentedControl/index'
import TopBar from '@/components/TopBar/index'
import { SPLIT_BLUEPRINTS } from '@/data/exercises'
import { useSujiStore } from '@/store/useSujiStore'
import type { GoalPhase, MuscleGroup, PlanExerciseTemplate, Weekday } from '@/types/domain'
import {
  ALL_WEEKDAYS,
  displayNumberToKg,
  getWeekdayLabel,
  getWeekdayShort,
  kgToDisplayNumber,
  toDateKey,
} from '@/utils/format'
import './index.css'

type StepNumber = 1 | 2 | 3
type GenderChoice = '男' | '女' | '保密'
type ExerciseFilter = '全部' | MuscleGroup

interface DraftPlanItem {
  exerciseId: string
  targetSetsText: string
  targetReps: string
  weightText: string
}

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

const DURATION_OPTIONS: Array<SegmentedOption<string>> = [
  { label: '30 分钟', value: '30' },
  { label: '45 分钟', value: '45' },
  { label: '60 分钟', value: '60' },
  { label: '75 分钟', value: '75' },
]

const MUSCLE_FILTERS: ExerciseFilter[] = ['全部', '胸', '背', '腿', '肩', '核心', '手臂']
const MUSCLE_GROUPS: Array<SegmentedOption<MuscleGroup>> = [
  { label: '胸', value: '胸' },
  { label: '背', value: '背' },
  { label: '腿', value: '腿' },
  { label: '肩', value: '肩' },
  { label: '核心', value: '核心' },
  { label: '手臂', value: '手臂' },
]

function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}****${digits.slice(7)}`
  }
  return digits
}

function parseOptionalPositive(text: string): number | null {
  const trimmed = text.trim()
  if (!trimmed) {
    return null
  }
  const value = Number(trimmed)
  if (!Number.isFinite(value) || value <= 0) {
    return null
  }
  return Math.round(value * 10) / 10
}

export default function OnboardingPage() {
  const auth = useSujiStore((state) => state.auth)
  const profile = useSujiStore((state) => state.profile)
  const goal = useSujiStore((state) => state.goal)
  const unit = useSujiStore((state) => state.preferences.weightUnit)
  const exercises = useSujiStore((state) => state.exercises)
  const loginWithWechat = useSujiStore((state) => state.loginWithWechat)
  const updateProfile = useSujiStore((state) => state.updateProfile)
  const updateGoal = useSujiStore((state) => state.updateGoal)
  const addBodyRecord = useSujiStore((state) => state.addBodyRecord)
  const savePlan = useSujiStore((state) => state.savePlan)
  const applySplitBlueprint = useSujiStore((state) => state.applySplitBlueprint)
  const addCustomExercise = useSujiStore((state) => state.addCustomExercise)
  const completeOnboarding = useSujiStore((state) => state.completeOnboarding)

  const [step, setStep] = useState<StepNumber>(auth.isLoggedIn ? 2 : 1)
  const [loggingIn, setLoggingIn] = useState(false)

  // Step 1: WeChat login & identity
  const [nickname, setNickname] = useState(profile.nickname || '')
  const [phoneInput, setPhoneInput] = useState('')

  // Step 2: Body baseline & stage goal
  const [gender, setGender] = useState<GenderChoice>(profile.gender || '保密')
  const [heightText, setHeightText] = useState(profile.heightCm > 0 ? String(profile.heightCm) : '')
  const [ageText, setAgeText] = useState(profile.age > 0 ? String(profile.age) : '')
  const [experience, setExperience] = useState(profile.experience || '进阶')
  const [weightText, setWeightText] = useState('')
  const [bodyFatText, setBodyFatText] = useState('')
  const [waistText, setWaistText] = useState('')
  const [phase, setPhase] = useState<GoalPhase>(goal.phase || 'cut')
  const [targetWeightText, setTargetWeightText] = useState(
    goal.targetWeightKg > 0 ? String(kgToDisplayNumber(goal.targetWeightKg, unit)) : '',
  )
  const [weeklySessions, setWeeklySessions] = useState(String(goal.weeklySessions || 4))

  // Step 3: Weekly split schedule (blueprint or custom day)
  const [splitChoice, setSplitChoice] = useState<string>('upper-lower-4')
  const [planName, setPlanName] = useState('')
  const [estimatedMinutes, setEstimatedMinutes] = useState('45')
  const [customWeekdays, setCustomWeekdays] = useState<Weekday[]>([1])
  const [draftItems, setDraftItems] = useState<DraftPlanItem[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerQuery, setPickerQuery] = useState('')
  const [pickerFilter, setPickerFilter] = useState<ExerciseFilter>('全部')
  const [customOpen, setCustomOpen] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>('腿')
  const [customEquipment, setCustomEquipment] = useState('')

  const exerciseMap = useMemo(() => {
    const map: Record<string, { name: string; muscleGroup: MuscleGroup }> = {}
    exercises.forEach((item) => {
      map[item.id] = { name: item.name, muscleGroup: item.muscleGroup }
    })
    return map
  }, [exercises])

  const selectedIdSet = useMemo(() => new Set(draftItems.map((item) => item.exerciseId)), [draftItems])

  const filteredExercises = useMemo(() => {
    const keyword = pickerQuery.trim().toLowerCase()
    return exercises.filter((item) => {
      if (pickerFilter !== '全部' && item.muscleGroup !== pickerFilter) {
        return false
      }
      if (!keyword) {
        return true
      }
      return (
        item.name.toLowerCase().includes(keyword) ||
        item.equipment.toLowerCase().includes(keyword)
      )
    })
  }, [exercises, pickerFilter, pickerQuery])

  const handleWechatLogin = async () => {
    if (loggingIn) {
      return
    }
    setLoggingIn(true)
    let wechatCode: string | undefined
    try {
      const loginRes = await Taro.login()
      if (loginRes && loginRes.code) {
        wechatCode = loginRes.code
      }
    } catch (error) {
      // Allow continuing seamlessly in local/offline environments
    }
    const finalNickname = nickname.trim() || '微信用户'
    setNickname(finalNickname)
    loginWithWechat({
      nickname: finalNickname,
      wechatCode,
      phoneMasked: maskPhone(phoneInput),
    })
    setLoggingIn(false)
    setStep(2)
  }

  const handleSaveBaseline = () => {
    const heightCm = Number(heightText)
    const age = Number(ageText)
    const weightDisplay = Number(weightText)
    const targetDisplay = Number(targetWeightText)

    if (!Number.isFinite(heightCm) || heightCm < 100 || heightCm > 240) {
      Taro.showToast({ title: '请输入有效的身高（cm）', icon: 'none' })
      return
    }
    if (!Number.isFinite(age) || age < 10 || age > 100) {
      Taro.showToast({ title: '请输入有效的年龄', icon: 'none' })
      return
    }
    if (!Number.isFinite(weightDisplay) || weightDisplay <= 0) {
      Taro.showToast({ title: '请输入当前体重', icon: 'none' })
      return
    }
    if (!Number.isFinite(targetDisplay) || targetDisplay <= 0) {
      Taro.showToast({ title: '请输入目标体重', icon: 'none' })
      return
    }

    const currentWeightKg = displayNumberToKg(weightDisplay, unit)
    const targetWeightKg = displayNumberToKg(targetDisplay, unit)
    const bodyFatPct = parseOptionalPositive(bodyFatText)
    const waistCm = parseOptionalPositive(waistText)

    updateProfile({
      gender,
      heightCm: Math.round(heightCm),
      age: Math.round(age),
      experience,
    })
    updateGoal({
      phase,
      startWeightKg: currentWeightKg,
      targetWeightKg,
      targetBodyFatPct: bodyFatPct !== null ? Math.max(8, Math.round((bodyFatPct - 2) * 10) / 10) : 0,
      weeklySessions: Number(weeklySessions) || 4,
    })
    addBodyRecord({
      date: toDateKey(new Date()),
      weightKg: currentWeightKg,
      bodyFatPct,
      waistCm,
      chestCm: null,
      hipCm: null,
      armCm: null,
      thighCm: null,
      note: '初始档案记录',
    })
    setStep(3)
  }

  const handleToggleExercise = (exerciseId: string) => {
    if (selectedIdSet.has(exerciseId)) {
      setDraftItems((prev) => prev.filter((item) => item.exerciseId !== exerciseId))
      return
    }
    setDraftItems((prev) => [
      ...prev,
      {
        exerciseId,
        targetSetsText: '4',
        targetReps: '8-10',
        weightText: '',
      },
    ])
  }

  const handleUpdateDraft = (exerciseId: string, patch: Partial<DraftPlanItem>) => {
    setDraftItems((prev) =>
      prev.map((item) => (item.exerciseId === exerciseId ? { ...item, ...patch } : item)),
    )
  }

  const handleCreateCustom = () => {
    const trimmed = customName.trim()
    if (!trimmed) {
      Taro.showToast({ title: '请输入动作名称', icon: 'none' })
      return
    }
    const created = addCustomExercise({
      name: trimmed,
      muscleGroup: customMuscle,
      equipment: customEquipment.trim() || '自重',
    })
    setDraftItems((prev) => [
      ...prev,
      {
        exerciseId: created.id,
        targetSetsText: '4',
        targetReps: '8-10',
        weightText: '',
      },
    ])
    setCustomName('')
    setCustomEquipment('')
    setCustomOpen(false)
    Taro.showToast({ title: '已添加自定义动作', icon: 'none' })
  }

  const selectedBlueprint = useMemo(
    () => SPLIT_BLUEPRINTS.find((bp) => bp.id === splitChoice) || null,
    [splitChoice],
  )

  const handleToggleCustomWeekday = (day: Weekday) => {
    setCustomWeekdays((prev) =>
      prev.includes(day) ? prev.filter((item) => item !== day) : [...prev, day].sort((a, b) => a - b),
    )
  }

  const handleFinishWithPlan = () => {
    if (selectedBlueprint) {
      applySplitBlueprint(selectedBlueprint.id)
      completeOnboarding()
      Taro.switchTab({ url: '/pages/today/index' })
      return
    }
    const name = planName.trim()
    if (!name) {
      Taro.showToast({ title: '请输入训练日名称', icon: 'none' })
      return
    }
    if (draftItems.length === 0) {
      Taro.showToast({ title: '请至少添加一个训练动作', icon: 'none' })
      return
    }
    const templates: PlanExerciseTemplate[] = draftItems.map((item) => {
      const setsNum = Math.max(1, Math.min(20, Math.round(Number(item.targetSetsText) || 4)))
      const weightNum = Number(item.weightText)
      const defaultWeightKg =
        Number.isFinite(weightNum) && weightNum > 0 ? displayNumberToKg(weightNum, unit) : 0
      return {
        exerciseId: item.exerciseId,
        targetSets: setsNum,
        targetReps: item.targetReps.trim() || '8-10',
        defaultWeightKg,
      }
    })
    savePlan({
      name,
      subtitle: '',
      estimatedMinutes: Number(estimatedMinutes) || 45,
      weekdays: customWeekdays,
      exercises: templates,
    })
    completeOnboarding()
    Taro.switchTab({ url: '/pages/today/index' })
  }

  const handleSkipLogin = () => {
    Taro.navigateBack().catch(() => {
      Taro.switchTab({ url: '/pages/today/index' })
    })
  }

  const handleSkipPlan = () => {
    completeOnboarding()
    Taro.switchTab({ url: '/pages/today/index' })
  }

  const progressWidth = `${Math.round((step / 3) * 100)}%`

  return (
    <View className="page-container onboard-page">
      <View className="onboard-topband">
        <TopBar
          variant="page"
          title="档案设置"
          rightText={`步骤 ${step} / 3`}
          showBack
          surface="band"
          onBack={handleSkipLogin}
        />
        <View className="onboard-intro">
          {step === 1 ? (
            <>
              <Text className="onboard-intro__title">记录每一次训练与体态变化</Text>
              <Text className="onboard-intro__sub">微信登录后建立你的专属体测档案与训练计划。</Text>
            </>
          ) : step === 2 ? (
            <>
              <Text className="onboard-intro__title">录入当前身体数据与目标</Text>
              <Text className="onboard-intro__sub">将作为你的真实起点，后续体测自动追踪变化。</Text>
            </>
          ) : (
            <>
              <Text className="onboard-intro__title">配置你的一周部位分化课表</Text>
              <Text className="onboard-intro__sub">每天安排不同部位与休息日，进入后随时可自由调整每一天。</Text>
            </>
          )}
        </View>
        <View className="onboard-progress">
          <View className="onboard-progress__fill" style={{ width: progressWidth }} />
        </View>
      </View>

      {step === 1 ? (
        <View className="onboard-body">
          <View className="onboard-sheet hairline-top hairline-bottom">
            <View className="onboard-row hairline-bottom">
              <Text className="onboard-row__label">微信昵称</Text>
              <Input
                className="onboard-input"
                type="nickname"
                maxlength={20}
                value={nickname}
                placeholder="点击获取微信昵称或输入称呼"
                placeholderStyle="color: #8A939C"
                onInput={(event) => setNickname(event.detail.value)}
                onBlur={(event) => setNickname(event.detail.value)}
              />
            </View>
            <View className="onboard-row">
              <Text className="onboard-row__label">手机号（选填）</Text>
              <Input
                className="onboard-input tabular-nums"
                type="number"
                maxlength={11}
                value={phoneInput}
                placeholder="仅用于个人档案标识"
                placeholderStyle="color: #8A939C"
                onInput={(event) => setPhoneInput(event.detail.value)}
              />
            </View>
          </View>
          <View className="onboard-actions">
            <Button className="btn-primary" disabled={loggingIn} onClick={handleWechatLogin}>
              {loggingIn ? '正在微信登录...' : '微信一键登录并继续'}
            </Button>
            <View className="onboard-secondary" onClick={handleSkipLogin}>
              <Text className="text-action">暂不登录，先体验</Text>
            </View>
          </View>
        </View>
      ) : null}

      {step === 2 ? (
        <View className="onboard-body">
          <Text className="onboard-section-title">基础资料</Text>
          <View className="onboard-sheet hairline-top hairline-bottom">
            <View className="onboard-row hairline-bottom">
              <Text className="onboard-row__label">性别</Text>
              <View className="onboard-control">
                <SegmentedControl compact options={GENDER_OPTIONS} value={gender} onChange={setGender} />
              </View>
            </View>
            <View className="onboard-row hairline-bottom">
              <Text className="onboard-row__label">身高 (cm)</Text>
              <Input
                className="onboard-input tabular-nums"
                type="digit"
                value={heightText}
                placeholder="例如 175"
                placeholderStyle="color: #8A939C"
                onInput={(event) => setHeightText(event.detail.value)}
              />
            </View>
            <View className="onboard-row hairline-bottom">
              <Text className="onboard-row__label">年龄</Text>
              <Input
                className="onboard-input tabular-nums"
                type="number"
                value={ageText}
                placeholder="例如 28"
                placeholderStyle="color: #8A939C"
                onInput={(event) => setAgeText(event.detail.value)}
              />
            </View>
            <View className="onboard-row">
              <Text className="onboard-row__label">训练经验</Text>
              <View className="onboard-control">
                <SegmentedControl
                  compact
                  options={EXPERIENCE_OPTIONS}
                  value={experience}
                  onChange={setExperience}
                />
              </View>
            </View>
          </View>

          <Text className="onboard-section-title">初始体测</Text>
          <View className="onboard-sheet hairline-top hairline-bottom">
            <View className="onboard-row hairline-bottom">
              <Text className="onboard-row__label">{`当前体重 (${unit})`}</Text>
              <Input
                className="onboard-input tabular-nums"
                type="digit"
                value={weightText}
                placeholder="必填"
                placeholderStyle="color: #8A939C"
                onInput={(event) => setWeightText(event.detail.value)}
              />
            </View>
            <View className="onboard-row hairline-bottom">
              <Text className="onboard-row__label">体脂率 (%)</Text>
              <Input
                className="onboard-input tabular-nums"
                type="digit"
                value={bodyFatText}
                placeholder="选填"
                placeholderStyle="color: #8A939C"
                onInput={(event) => setBodyFatText(event.detail.value)}
              />
            </View>
            <View className="onboard-row">
              <Text className="onboard-row__label">腰围 (cm)</Text>
              <Input
                className="onboard-input tabular-nums"
                type="digit"
                value={waistText}
                placeholder="选填"
                placeholderStyle="color: #8A939C"
                onInput={(event) => setWaistText(event.detail.value)}
              />
            </View>
          </View>

          <Text className="onboard-section-title">阶段目标</Text>
          <View className="onboard-sheet hairline-top hairline-bottom">
            <View className="onboard-phase hairline-bottom">
              <SegmentedControl options={PHASE_OPTIONS} value={phase} onChange={setPhase} />
            </View>
            <View className="onboard-row hairline-bottom">
              <Text className="onboard-row__label">{`目标体重 (${unit})`}</Text>
              <Input
                className="onboard-input tabular-nums"
                type="digit"
                value={targetWeightText}
                placeholder="必填"
                placeholderStyle="color: #8A939C"
                onInput={(event) => setTargetWeightText(event.detail.value)}
              />
            </View>
            <View className="onboard-row">
              <Text className="onboard-row__label">每周训练频次</Text>
              <View className="onboard-control">
                <SegmentedControl
                  compact
                  options={WEEKLY_OPTIONS}
                  value={weeklySessions}
                  onChange={setWeeklySessions}
                />
              </View>
            </View>
          </View>

          <View className="onboard-actions">
            <Button className="btn-primary" onClick={handleSaveBaseline}>
              保存档案，继续创建训练计划
            </Button>
            <View className="onboard-secondary" onClick={() => setStep(1)}>
              <Text className="text-action">返回上一步</Text>
            </View>
          </View>
        </View>
      ) : null}

      {step === 3 ? (
        <View className="onboard-body">
          <Text className="onboard-section-title">选择一周分化方式</Text>
          <View className="onboard-sheet hairline-top hairline-bottom">
            {SPLIT_BLUEPRINTS.map((bp) => {
              const active = splitChoice === bp.id
              return (
                <View
                  key={bp.id}
                  className={`onboard-split-row hairline-bottom${active ? ' is-active' : ''}`}
                  onClick={() => setSplitChoice(bp.id)}
                >
                  <View className="onboard-split-row__main">
                    <Text className="onboard-split-row__name">
                      {`${bp.name} · 每周 ${bp.daysPerWeek} 练`}
                    </Text>
                    <Text className="onboard-split-row__sub">{bp.summary}</Text>
                  </View>
                  <Text className={`onboard-pick-row__state${active ? ' is-selected' : ''}`}>
                    {active ? '已选' : '选择'}
                  </Text>
                </View>
              )
            })}
            <View
              className={`onboard-split-row${splitChoice === 'custom' ? ' is-active' : ''}`}
              onClick={() => setSplitChoice('custom')}
            >
              <View className="onboard-split-row__main">
                <Text className="onboard-split-row__name">从零自定义课表</Text>
                <Text className="onboard-split-row__sub">手动创建第一个分化训练日并指定星期</Text>
              </View>
              <Text
                className={`onboard-pick-row__state${
                  splitChoice === 'custom' ? ' is-selected' : ''
                }`}
              >
                {splitChoice === 'custom' ? '已选' : '选择'}
              </Text>
            </View>
          </View>

          {selectedBlueprint ? (
            <>
              <Text className="onboard-section-title">周一至周日课表预览</Text>
              <View className="onboard-sheet hairline-top hairline-bottom">
                {ALL_WEEKDAYS.map((day, idx) => {
                  const matched = selectedBlueprint.plans.find((p) => p.weekdays.includes(day))
                  return (
                    <View
                      key={day}
                      className={`onboard-day-preview${
                        idx < ALL_WEEKDAYS.length - 1 ? ' hairline-bottom' : ''
                      }`}
                    >
                      <Text className="onboard-day-preview__day">{getWeekdayLabel(day)}</Text>
                      <Text
                        className={`onboard-day-preview__plan${matched ? '' : ' is-rest'}`}
                      >
                        {matched
                          ? `${matched.name} · ${matched.exercises.length} 个动作`
                          : '休息恢复日'}
                      </Text>
                    </View>
                  )
                })}
              </View>
            </>
          ) : (
            <>
              <Text className="onboard-section-title">自定义首个分化训练日</Text>
              <View className="onboard-sheet hairline-top hairline-bottom">
                <View className="onboard-row hairline-bottom">
                  <Text className="onboard-row__label">训练日名称</Text>
                  <Input
                    className="onboard-input"
                    type="text"
                    maxlength={24}
                    value={planName}
                    placeholder="例如：胸部强化、下肢力量"
                    placeholderStyle="color: #8A939C"
                    onInput={(event) => setPlanName(event.detail.value)}
                  />
                </View>
                <View className="onboard-row hairline-bottom">
                  <Text className="onboard-row__label">预计时长</Text>
                  <View className="onboard-control onboard-control--wide">
                    <SegmentedControl
                      compact
                      options={DURATION_OPTIONS}
                      value={estimatedMinutes}
                      onChange={setEstimatedMinutes}
                    />
                  </View>
                </View>
                <View className="onboard-weekdays">
                  <Text className="onboard-row__label">每周执行日</Text>
                  <View className="onboard-weekdays__grid">
                    {ALL_WEEKDAYS.map((day, idx) => {
                      const active = customWeekdays.includes(day)
                      return (
                        <View
                          key={day}
                          className={`onboard-weekdays__cell${active ? ' is-active' : ''}${
                            idx === ALL_WEEKDAYS.length - 1 ? ' is-last' : ''
                          }`}
                          onClick={() => handleToggleCustomWeekday(day)}
                        >
                          <Text className="onboard-weekdays__label">{getWeekdayShort(day)}</Text>
                        </View>
                      )
                    })}
                  </View>
                </View>
              </View>

              <View className="onboard-list-head">
                <Text className="onboard-list-head__title">训练动作</Text>
                <View className="onboard-link-hit" onClick={() => setPickerOpen(true)}>
                  <Text className="text-action">+ 添加动作</Text>
                </View>
              </View>

              <View className="onboard-sheet hairline-top hairline-bottom">
                {draftItems.length === 0 ? (
                  <View className="onboard-empty" onClick={() => setPickerOpen(true)}>
                    <Text className="onboard-empty__text">
                      点击“+ 添加动作”从动作库挑选或自定义动作
                    </Text>
                  </View>
                ) : (
                  draftItems.map((item, idx) => {
                    const info = exerciseMap[item.exerciseId]
                    return (
                      <View
                        key={item.exerciseId}
                        className={`onboard-ex${idx < draftItems.length - 1 ? ' hairline-bottom' : ''}`}
                      >
                        <View className="onboard-ex__top">
                          <View className="onboard-ex__title-wrap">
                            <Text className="onboard-ex__name">
                              {info ? info.name : item.exerciseId}
                            </Text>
                            {info ? (
                              <Text className="onboard-ex__muscle">{info.muscleGroup}</Text>
                            ) : null}
                          </View>
                          <View onClick={() => handleToggleExercise(item.exerciseId)}>
                            <Text className="onboard-ex__remove">移除</Text>
                          </View>
                        </View>
                        <View className="onboard-ex__inputs">
                          <View className="onboard-ex__field">
                            <Text className="onboard-ex__field-label">组数</Text>
                            <Input
                              className="onboard-ex__field-input tabular-nums"
                              type="number"
                              value={item.targetSetsText}
                              onInput={(event) =>
                                handleUpdateDraft(item.exerciseId, {
                                  targetSetsText: event.detail.value,
                                })
                              }
                            />
                          </View>
                          <View className="onboard-ex__field">
                            <Text className="onboard-ex__field-label">目标次数</Text>
                            <Input
                              className="onboard-ex__field-input tabular-nums"
                              type="text"
                              value={item.targetReps}
                              onInput={(event) =>
                                handleUpdateDraft(item.exerciseId, {
                                  targetReps: event.detail.value,
                                })
                              }
                            />
                          </View>
                          <View className="onboard-ex__field">
                            <Text className="onboard-ex__field-label">{`参考重量 (${unit})`}</Text>
                            <Input
                              className="onboard-ex__field-input tabular-nums"
                              type="digit"
                              value={item.weightText}
                              placeholder="0"
                              placeholderStyle="color: #8A939C"
                              onInput={(event) =>
                                handleUpdateDraft(item.exerciseId, {
                                  weightText: event.detail.value,
                                })
                              }
                            />
                          </View>
                        </View>
                      </View>
                    )
                  })
                )}
              </View>
            </>
          )}

          <View className="onboard-actions">
            <Button className="btn-primary" onClick={handleFinishWithPlan}>
              {selectedBlueprint ? `套用${selectedBlueprint.name}并进入塑迹` : '完成并进入塑迹'}
            </Button>
            <View className="onboard-secondary" onClick={handleSkipPlan}>
              <Text className="text-action">暂不配置，先进入首页</Text>
            </View>
          </View>
        </View>
      ) : null}

      {pickerOpen ? (
        <View className="onboard-drawer">
          <View className="onboard-drawer__head hairline-bottom">
            <Text className="onboard-drawer__title">选择训练动作</Text>
            <View className="onboard-link-hit" onClick={() => setPickerOpen(false)}>
              <Text className="text-action">完成</Text>
            </View>
          </View>
          <View className="onboard-drawer__search">
            <Input
              className="onboard-drawer__search-input"
              value={pickerQuery}
              placeholder="搜索动作名称或器械"
              placeholderStyle="color: #8A939C"
              onInput={(event) => setPickerQuery(event.detail.value)}
            />
            <View className="onboard-drawer__custom-toggle" onClick={() => setCustomOpen(!customOpen)}>
              <Text className="text-action">{customOpen ? '收起自定义' : '+ 自定义动作'}</Text>
            </View>
          </View>
          {customOpen ? (
            <View className="onboard-custom hairline-top hairline-bottom">
              <View className="onboard-custom__row">
                <Input
                  className="onboard-custom__input"
                  value={customName}
                  placeholder="输入新动作名称"
                  placeholderStyle="color: #8A939C"
                  onInput={(event) => setCustomName(event.detail.value)}
                />
                <Input
                  className="onboard-custom__input"
                  value={customEquipment}
                  placeholder="器械（如哑铃/自重）"
                  placeholderStyle="color: #8A939C"
                  onInput={(event) => setCustomEquipment(event.detail.value)}
                />
              </View>
              <SegmentedControl
                compact
                options={MUSCLE_GROUPS}
                value={customMuscle}
                onChange={setCustomMuscle}
              />
              <View className="onboard-custom__submit" onClick={handleCreateCustom}>
                <Text className="text-action">确认添加并选中</Text>
              </View>
            </View>
          ) : null}
          <ScrollView scrollX className="onboard-filters hairline-bottom">
            <View className="onboard-filters__inner">
              {MUSCLE_FILTERS.map((item) => (
                <View
                  key={item}
                  className={`onboard-filter${pickerFilter === item ? ' is-active' : ''}`}
                  onClick={() => setPickerFilter(item)}
                >
                  <Text className="onboard-filter__label">{item}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
          <ScrollView scrollY className="onboard-drawer__list">
            {filteredExercises.map((exercise) => {
              const selected = selectedIdSet.has(exercise.id)
              return (
                <View
                  key={exercise.id}
                  className="onboard-pick-row hairline-bottom"
                  onClick={() => handleToggleExercise(exercise.id)}
                >
                  <View className="onboard-pick-row__main">
                    <Text className="onboard-pick-row__name">{exercise.name}</Text>
                    <Text className="onboard-pick-row__sub">
                      {`${exercise.muscleGroup} · ${exercise.equipment}`}
                    </Text>
                  </View>
                  <Text className={`onboard-pick-row__state${selected ? ' is-selected' : ''}`}>
                    {selected ? '已选' : '添加'}
                  </Text>
                </View>
              )
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  )
}
