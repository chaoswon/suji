import { useMemo, useState } from 'react'
import { Input, Picker, Text, Textarea, View } from '@tarojs/components'
import type { BaseEventOrig } from '@tarojs/components'
import Taro from '@tarojs/taro'
import TopBar from '@/components/TopBar'
import { useSujiStore } from '@/store/useSujiStore'
import {
  calculateBmi,
  displayNumberToKg,
  formatChineseDate,
  kgToDisplayNumber,
  parseDateKey,
  toDateKey,
} from '@/utils/format'
import './index.css'

function goBack(fallbackUrl: string): void {
  Taro.navigateBack().catch(() => {
    Taro.switchTab({ url: fallbackUrl })
  })
}

function parseOptionalNullable(text: string): number | null {
  const trimmed = text.trim()
  if (trimmed === '') {
    return null
  }
  const value = Number(trimmed)
  if (!Number.isFinite(value) || value <= 0) {
    return null
  }
  return Math.round(value * 10) / 10
}

function formatSignedDelta(value: number): string {
  const rounded = Math.round(Math.abs(value) * 10) / 10
  if (Number.isInteger(rounded)) {
    return String(rounded)
  }
  return rounded.toFixed(1)
}

export default function BodyLogPage() {
  const bodyRecords = useSujiStore((state) => state.bodyRecords)
  const unit = useSujiStore((state) => state.preferences.weightUnit)
  const heightCm = useSujiStore((state) => state.profile.heightCm)
  const addBodyRecord = useSujiStore((state) => state.addBodyRecord)

  const todayKey = toDateKey(new Date())
  const [date, setDate] = useState(todayKey)
  const [weightText, setWeightText] = useState('')
  const [bodyFatText, setBodyFatText] = useState('')
  const [waistText, setWaistText] = useState('')
  const [chestText, setChestText] = useState('')
  const [hipText, setHipText] = useState('')
  const [armText, setArmText] = useState('')
  const [thighText, setThighText] = useState('')
  const [note, setNote] = useState('')

  const latestRecord = useMemo(() => {
    if (bodyRecords.length === 0) {
      return null
    }
    return bodyRecords.reduce((latest, record) =>
      record.date > latest.date ? record : latest,
    )
  }, [bodyRecords])

  const weightDisplayValue = weightText.trim() === '' ? NaN : Number(weightText)
  const hasValidWeight = Number.isFinite(weightDisplayValue) && weightDisplayValue > 0
  const weightKg = hasValidWeight ? displayNumberToKg(weightDisplayValue, unit) : 0
  const bmiText = hasValidWeight && heightCm > 0 ? calculateBmi(weightKg, heightCm) : ''

  let deltaText = ''
  if (hasValidWeight && latestRecord) {
    const latestDisplay = kgToDisplayNumber(latestRecord.weightKg, unit)
    const diff = Math.round((weightDisplayValue - latestDisplay) * 10) / 10
    if (Math.abs(diff) < 0.05) {
      deltaText = '较上次无变化'
    } else {
      const direction = diff < 0 ? '下降' : '上升'
      deltaText = `较上次${direction} ${formatSignedDelta(diff)} ${unit}`
    }
  }

  const handleDateChange = (event: BaseEventOrig<{ value: string }>): void => {
    setDate(event.detail.value)
  }

  const handleSave = () => {
    if (!hasValidWeight) {
      Taro.showToast({ title: '请输入有效的体重', icon: 'none' })
      return
    }
    const existingForDate = bodyRecords.find((record) => record.date === date) ?? null
    addBodyRecord({
      date,
      weightKg,
      bodyFatPct:
        bodyFatText.trim() === '' && existingForDate
          ? existingForDate.bodyFatPct
          : parseOptionalNullable(bodyFatText),
      waistCm:
        waistText.trim() === '' && existingForDate
          ? existingForDate.waistCm
          : parseOptionalNullable(waistText),
      chestCm:
        chestText.trim() === '' && existingForDate
          ? existingForDate.chestCm
          : parseOptionalNullable(chestText),
      hipCm:
        hipText.trim() === '' && existingForDate
          ? existingForDate.hipCm
          : parseOptionalNullable(hipText),
      armCm:
        armText.trim() === '' && existingForDate
          ? existingForDate.armCm
          : parseOptionalNullable(armText),
      thighCm:
        thighText.trim() === '' && existingForDate
          ? existingForDate.thighCm
          : parseOptionalNullable(thighText),
      note: note.trim() === '' && existingForDate ? existingForDate.note : note.trim(),
    })
    Taro.showToast({ title: '体测记录已保存', icon: 'success' })
    goBack('/pages/body/index')
  }

  const calcParts: string[] = []
  if (bmiText) {
    calcParts.push(`BMI ${bmiText}`)
  }
  if (deltaText) {
    calcParts.push(deltaText)
  }

  return (
    <View className="page-container body-log-page">
      <TopBar variant="page" title="记录体测" showBack surface="white" />
      <View className="body-log-band hairline-top hairline-bottom">
        <View className="body-log-row hairline-bottom">
          <Text className="body-log-row__label">记录日期</Text>
          <Picker mode="date" value={date} end={todayKey} onChange={handleDateChange}>
            <View className="body-log-row__picker">
              <Text className="body-log-row__value tabular-nums">
                {formatChineseDate(parseDateKey(date))}
              </Text>
            </View>
          </Picker>
        </View>
        <View className="body-log-row">
          <Text className="body-log-row__label">体重 ({unit})</Text>
          <Input
            className="body-log-input tabular-nums"
            type="digit"
            value={weightText}
            placeholder="请输入体重"
            placeholderStyle="color: #8A939C"
            onInput={(event) => setWeightText(event.detail.value)}
          />
        </View>
        <View className="body-log-calc hairline-bottom">
          <Text className="body-log-calc__text tabular-nums">
            {calcParts.length > 0 ? calcParts.join(' · ') : '输入体重后自动计算 BMI 与差值'}
          </Text>
        </View>
        <View className="body-log-row">
          <Text className="body-log-row__label">体脂率 (%)</Text>
          <Input
            className="body-log-input tabular-nums"
            type="digit"
            value={bodyFatText}
            placeholder="选填"
            placeholderStyle="color: #8A939C"
            onInput={(event) => setBodyFatText(event.detail.value)}
          />
        </View>
      </View>
      <View className="body-log-section-head">
        <Text className="body-log-section-title">围度记录（选填）</Text>
      </View>
      <View className="body-log-band hairline-top hairline-bottom">
        <View className="body-log-row hairline-bottom">
          <Text className="body-log-row__label">腰围 (cm)</Text>
          <Input
            className="body-log-input tabular-nums"
            type="digit"
            value={waistText}
            placeholder="选填"
            placeholderStyle="color: #8A939C"
            onInput={(event) => setWaistText(event.detail.value)}
          />
        </View>
        <View className="body-log-row hairline-bottom">
          <Text className="body-log-row__label">胸围 (cm)</Text>
          <Input
            className="body-log-input tabular-nums"
            type="digit"
            value={chestText}
            placeholder="选填"
            placeholderStyle="color: #8A939C"
            onInput={(event) => setChestText(event.detail.value)}
          />
        </View>
        <View className="body-log-row hairline-bottom">
          <Text className="body-log-row__label">臀围 (cm)</Text>
          <Input
            className="body-log-input tabular-nums"
            type="digit"
            value={hipText}
            placeholder="选填"
            placeholderStyle="color: #8A939C"
            onInput={(event) => setHipText(event.detail.value)}
          />
        </View>
        <View className="body-log-row hairline-bottom">
          <Text className="body-log-row__label">臂围 (cm)</Text>
          <Input
            className="body-log-input tabular-nums"
            type="digit"
            value={armText}
            placeholder="选填"
            placeholderStyle="color: #8A939C"
            onInput={(event) => setArmText(event.detail.value)}
          />
        </View>
        <View className="body-log-row">
          <Text className="body-log-row__label">大腿围 (cm)</Text>
          <Input
            className="body-log-input tabular-nums"
            type="digit"
            value={thighText}
            placeholder="选填"
            placeholderStyle="color: #8A939C"
            onInput={(event) => setThighText(event.detail.value)}
          />
        </View>
      </View>
      <View className="body-log-section-head">
        <Text className="body-log-section-title">体态与状态备注</Text>
      </View>
      <View className="body-log-note hairline-top hairline-bottom">
        <Textarea
          className="body-log-note__input"
          value={note}
          placeholder="记录睡眠、饮食或身体状态"
          placeholderStyle="color: #8A939C"
          maxlength={200}
          onInput={(event) => setNote(event.detail.value)}
        />
      </View>
      <View className="body-log-actions">
        <View className="btn-primary" onClick={handleSave}>
          <Text>保存体测记录</Text>
        </View>
      </View>
    </View>
  )
}
