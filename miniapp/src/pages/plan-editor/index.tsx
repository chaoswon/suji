import { useMemo, useState } from 'react'
import { Button, Input, ScrollView, Text, View } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import SegmentedControl from '@/components/SegmentedControl/index'
import type { SegmentedOption } from '@/components/SegmentedControl/index'
import TopBar from '@/components/TopBar/index'
import { useSujiStore } from '@/store/useSujiStore'
import type { MuscleGroup, PlanExerciseTemplate, Weekday } from '@/types/domain'
import { ALL_WEEKDAYS, displayNumberToKg, getWeekdayShort, kgToDisplayNumber } from '@/utils/format'
import './index.css'

type ExerciseFilter = '全部' | MuscleGroup

interface PlanDraftItem {
  exerciseId: string
  targetSetsText: string
  targetReps: string
  weightText: string
}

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

function goBackSafe(): void {
  Taro.navigateBack().catch(() => {
    Taro.switchTab({ url: '/pages/train/index' })
  })
}

export default function PlanEditorPage() {
  const router = useRouter()
  const editId = router.params.id || ''
  const presetWeekdayRaw = Number(router.params.weekday || 0)
  const presetWeekday: Weekday | null =
    presetWeekdayRaw >= 1 && presetWeekdayRaw <= 7 ? (presetWeekdayRaw as Weekday) : null

  const plans = useSujiStore((state) => state.plans)
  const exercises = useSujiStore((state) => state.exercises)
  const unit = useSujiStore((state) => state.preferences.weightUnit)
  const savePlan = useSujiStore((state) => state.savePlan)
  const deletePlan = useSujiStore((state) => state.deletePlan)
  const addCustomExercise = useSujiStore((state) => state.addCustomExercise)

  const existingPlan = useMemo(
    () => (editId ? plans.find((item) => item.id === editId) || null : null),
    [plans, editId],
  )
  const isEditing = existingPlan !== null

  const [name, setName] = useState(existingPlan ? existingPlan.name : '')
  const [subtitle, setSubtitle] = useState(existingPlan ? existingPlan.subtitle : '')
  const [durationText, setDurationText] = useState(
    existingPlan ? String(existingPlan.estimatedMinutes) : '45',
  )
  const [weekdays, setWeekdays] = useState<Weekday[]>(() => {
    if (existingPlan && Array.isArray(existingPlan.weekdays)) {
      return [...existingPlan.weekdays]
    }
    return presetWeekday ? [presetWeekday] : []
  })
  const [items, setItems] = useState<PlanDraftItem[]>(() =>
    existingPlan
      ? existingPlan.exercises.map((tpl) => ({
          exerciseId: tpl.exerciseId,
          targetSetsText: String(tpl.targetSets),
          targetReps: tpl.targetReps,
          weightText:
            tpl.defaultWeightKg > 0 ? String(kgToDisplayNumber(tpl.defaultWeightKg, unit)) : '',
        }))
      : [],
  )

  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerQuery, setPickerQuery] = useState('')
  const [pickerFilter, setPickerFilter] = useState<ExerciseFilter>('全部')
  const [customOpen, setCustomOpen] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>('腿')
  const [customEquipment, setCustomEquipment] = useState('')

  const exerciseMap = useMemo(() => {
    const map: Record<string, { name: string; muscleGroup: MuscleGroup }> = {}
    exercises.forEach((ex) => {
      map[ex.id] = { name: ex.name, muscleGroup: ex.muscleGroup }
    })
    return map
  }, [exercises])

  const selectedIds = useMemo(() => new Set(items.map((item) => item.exerciseId)), [items])

  const filteredExercises = useMemo(() => {
    const keyword = pickerQuery.trim().toLowerCase()
    return exercises.filter((ex) => {
      if (pickerFilter !== '全部' && ex.muscleGroup !== pickerFilter) {
        return false
      }
      if (!keyword) {
        return true
      }
      return (
        ex.name.toLowerCase().includes(keyword) || ex.equipment.toLowerCase().includes(keyword)
      )
    })
  }, [exercises, pickerFilter, pickerQuery])

  const handleToggleWeekday = (day: Weekday) => {
    setWeekdays((prev) =>
      prev.includes(day) ? prev.filter((item) => item !== day) : [...prev, day].sort((a, b) => a - b),
    )
  }

  const handleToggleExercise = (exerciseId: string) => {
    if (selectedIds.has(exerciseId)) {
      setItems((prev) => prev.filter((item) => item.exerciseId !== exerciseId))
      return
    }
    setItems((prev) => [
      ...prev,
      {
        exerciseId,
        targetSetsText: '4',
        targetReps: '8-10',
        weightText: '',
      },
    ])
  }

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= items.length) {
      return
    }
    setItems((prev) => {
      const next = [...prev]
      const current = next[index]
      next[index] = next[target]
      next[target] = current
      return next
    })
  }

  const handlePatchItem = (exerciseId: string, patch: Partial<PlanDraftItem>) => {
    setItems((prev) =>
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
    setItems((prev) => [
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

  const handleSave = () => {
    const trimmedName = name.trim()
    if (!trimmedName) {
      Taro.showToast({ title: '请输入计划名称', icon: 'none' })
      return
    }
    if (items.length === 0) {
      Taro.showToast({ title: '请至少添加一个训练动作', icon: 'none' })
      return
    }
    const templates: PlanExerciseTemplate[] = items.map((item) => {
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
      id: existingPlan ? existingPlan.id : undefined,
      name: trimmedName,
      subtitle: subtitle.trim(),
      estimatedMinutes: Number(durationText) || 45,
      weekdays,
      exercises: templates,
    })
    Taro.showToast({ title: '训练计划已保存', icon: 'success' })
    goBackSafe()
  }

  const handleDelete = () => {
    if (!existingPlan) {
      return
    }
    Taro.showModal({
      title: '删除训练计划',
      content: `确定删除“${existingPlan.name}”吗？历史训练记录不会受影响。`,
      confirmText: '删除',
      confirmColor: '#D93829',
    }).then((res) => {
      if (res.confirm) {
        deletePlan(existingPlan.id)
        Taro.showToast({ title: '已删除计划', icon: 'none' })
        goBackSafe()
      }
    })
  }

  return (
    <View className="page-container plan-editor-page">
      <TopBar
        variant="page"
        title={isEditing ? '编辑训练计划' : '新建训练计划'}
        showBack
        surface="white"
      />

      <View className="plan-sheet hairline-top hairline-bottom">
        <View className="plan-row hairline-bottom">
          <Text className="plan-row__label">计划名称</Text>
          <Input
            className="plan-input"
            type="text"
            maxlength={24}
            value={name}
            placeholder="例如：下肢力量、背肩强化"
            placeholderStyle="color: #8A939C"
            onInput={(event) => setName(event.detail.value)}
          />
        </View>
        <View className="plan-row hairline-bottom">
          <Text className="plan-row__label">计划备注</Text>
          <Input
            className="plan-input"
            type="text"
            maxlength={40}
            value={subtitle}
            placeholder="选填，记录重点肌群或节奏"
            placeholderStyle="color: #8A939C"
            onInput={(event) => setSubtitle(event.detail.value)}
          />
        </View>
        <View className="plan-row hairline-bottom">
          <Text className="plan-row__label">预计时长</Text>
          <View className="plan-control">
            <SegmentedControl
              compact
              options={DURATION_OPTIONS}
              value={durationText}
              onChange={setDurationText}
            />
          </View>
        </View>
        <View className="plan-weekdays">
          <View className="plan-weekdays__head">
            <Text className="plan-row__label">每周执行日</Text>
            <Text className="plan-weekdays__hint">
              {weekdays.length > 0 ? '点击可多选或取消' : '不选则作为灵活部位'}
            </Text>
          </View>
          <View className="plan-weekdays__grid">
            {ALL_WEEKDAYS.map((day, idx) => {
              const active = weekdays.includes(day)
              return (
                <View
                  key={day}
                  className={`plan-weekdays__cell${active ? ' is-active' : ''}${
                    idx === ALL_WEEKDAYS.length - 1 ? ' is-last' : ''
                  }`}
                  onClick={() => handleToggleWeekday(day)}
                >
                  <Text className="plan-weekdays__label">{getWeekdayShort(day)}</Text>
                </View>
              )
            })}
          </View>
        </View>
      </View>

      <View className="plan-list-head">
        <Text className="plan-list-head__title">训练动作清单</Text>
        <View className="plan-link-hit" onClick={() => setPickerOpen(true)}>
          <Text className="text-action">+ 添加动作</Text>
        </View>
      </View>

      <View className="plan-sheet hairline-top hairline-bottom">
        {items.length === 0 ? (
          <View className="plan-empty" onClick={() => setPickerOpen(true)}>
            <Text className="plan-empty__text">点击右上角“+ 添加动作”挑选训练动作，支持自定义新动作。</Text>
          </View>
        ) : (
          items.map((item, idx) => {
            const info = exerciseMap[item.exerciseId]
            return (
              <View
                key={item.exerciseId}
                className={`plan-ex${idx < items.length - 1 ? ' hairline-bottom' : ''}`}
              >
                <View className="plan-ex__top">
                  <View className="plan-ex__title-wrap">
                    <Text className="plan-ex__name">{info ? info.name : item.exerciseId}</Text>
                    {info ? <Text className="plan-ex__muscle">{info.muscleGroup}</Text> : null}
                  </View>
                  <View className="plan-ex__ops">
                    {idx > 0 ? (
                      <Text className="plan-ex__op" onClick={() => handleMove(idx, -1)}>
                        上移
                      </Text>
                    ) : null}
                    {idx < items.length - 1 ? (
                      <Text className="plan-ex__op" onClick={() => handleMove(idx, 1)}>
                        下移
                      </Text>
                    ) : null}
                    <Text
                      className="plan-ex__op plan-ex__op--danger"
                      onClick={() => handleToggleExercise(item.exerciseId)}
                    >
                      移除
                    </Text>
                  </View>
                </View>
                <View className="plan-ex__inputs">
                  <View className="plan-ex__field">
                    <Text className="plan-ex__field-label">组数</Text>
                    <Input
                      className="plan-ex__field-input tabular-nums"
                      type="number"
                      value={item.targetSetsText}
                      onInput={(event) =>
                        handlePatchItem(item.exerciseId, { targetSetsText: event.detail.value })
                      }
                    />
                  </View>
                  <View className="plan-ex__field">
                    <Text className="plan-ex__field-label">目标次数</Text>
                    <Input
                      className="plan-ex__field-input tabular-nums"
                      type="text"
                      value={item.targetReps}
                      onInput={(event) =>
                        handlePatchItem(item.exerciseId, { targetReps: event.detail.value })
                      }
                    />
                  </View>
                  <View className="plan-ex__field">
                    <Text className="plan-ex__field-label">{`参考重量 (${unit})`}</Text>
                    <Input
                      className="plan-ex__field-input tabular-nums"
                      type="digit"
                      value={item.weightText}
                      placeholder="0"
                      placeholderStyle="color: #8A939C"
                      onInput={(event) =>
                        handlePatchItem(item.exerciseId, { weightText: event.detail.value })
                      }
                    />
                  </View>
                </View>
              </View>
            )
          })
        )}
      </View>

      <View className="plan-actions">
        <Button className="btn-primary" onClick={handleSave}>
          保存训练计划
        </Button>
        {isEditing ? (
          <View className="plan-delete" onClick={handleDelete}>
            <Text className="danger-action">删除此训练计划</Text>
          </View>
        ) : null}
      </View>

      {pickerOpen ? (
        <View className="plan-drawer">
          <View className="plan-drawer__head hairline-bottom">
            <Text className="plan-drawer__title">选择训练动作</Text>
            <View className="plan-link-hit" onClick={() => setPickerOpen(false)}>
              <Text className="text-action">完成</Text>
            </View>
          </View>
          <View className="plan-drawer__search">
            <Input
              className="plan-drawer__search-input"
              value={pickerQuery}
              placeholder="搜索动作名称或器械"
              placeholderStyle="color: #8A939C"
              onInput={(event) => setPickerQuery(event.detail.value)}
            />
            <View className="plan-drawer__custom-toggle" onClick={() => setCustomOpen(!customOpen)}>
              <Text className="text-action">{customOpen ? '收起自定义' : '+ 自定义动作'}</Text>
            </View>
          </View>
          {customOpen ? (
            <View className="plan-custom hairline-top hairline-bottom">
              <View className="plan-custom__row">
                <Input
                  className="plan-custom__input"
                  value={customName}
                  placeholder="输入新动作名称"
                  placeholderStyle="color: #8A939C"
                  onInput={(event) => setCustomName(event.detail.value)}
                />
                <Input
                  className="plan-custom__input"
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
              <View className="plan-custom__submit" onClick={handleCreateCustom}>
                <Text className="text-action">确认添加并选中</Text>
              </View>
            </View>
          ) : null}
          <ScrollView scrollX className="plan-filters hairline-bottom">
            <View className="plan-filters__inner">
              {MUSCLE_FILTERS.map((item) => (
                <View
                  key={item}
                  className={`plan-filter${pickerFilter === item ? ' is-active' : ''}`}
                  onClick={() => setPickerFilter(item)}
                >
                  <Text className="plan-filter__label">{item}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
          <ScrollView scrollY className="plan-drawer__list">
            {filteredExercises.map((exercise) => {
              const selected = selectedIds.has(exercise.id)
              return (
                <View
                  key={exercise.id}
                  className="plan-pick-row hairline-bottom"
                  onClick={() => handleToggleExercise(exercise.id)}
                >
                  <View className="plan-pick-row__main">
                    <Text className="plan-pick-row__name">{exercise.name}</Text>
                    <Text className="plan-pick-row__sub">
                      {`${exercise.muscleGroup} · ${exercise.equipment}`}
                    </Text>
                  </View>
                  <Text className={`plan-pick-row__state${selected ? ' is-selected' : ''}`}>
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
