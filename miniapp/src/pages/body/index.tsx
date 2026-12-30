import { useMemo, useState } from 'react'
import { Button, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import SegmentedControl from '@/components/SegmentedControl/index'
import TopBar from '@/components/TopBar/index'
import TrajectoryChart from '@/components/TrajectoryChart/index'
import type { TrajectoryPoint } from '@/components/TrajectoryChart/index'
import { useSujiStore } from '@/store/useSujiStore'
import type { BodyMetricKey, BodyRecord, WeightUnit } from '@/types/domain'
import {
  formatShortMonthDay,
  formatWeight,
  kgToDisplayNumber,
  toDateKey,
} from '@/utils/format'
import './index.css'

type MetricKey = BodyMetricKey
type RangeKey = string

const METRIC_OPTIONS: Array<{ label: string; value: MetricKey }> = [
  { label: '体重', value: 'weightKg' },
  { label: '体脂率', value: 'bodyFatPct' },
  { label: '腰围', value: 'waistCm' },
  { label: '胸围', value: 'chestCm' },
]

const RANGE_OPTIONS: Array<{ label: string; value: RangeKey }> = [
  { label: '30天', value: '30' },
  { label: '90天', value: '90' },
  { label: '全部', value: 'all' },
]

interface CircumferenceRow {
  label: string
  key: 'waistCm' | 'chestCm' | 'hipCm' | 'armCm' | 'thighCm'
}

const CIRCUMFERENCE_ROWS: CircumferenceRow[] = [
  { label: '腰围', key: 'waistCm' },
  { label: '胸围', key: 'chestCm' },
  { label: '臀围', key: 'hipCm' },
  { label: '臂围', key: 'armCm' },
  { label: '大腿围', key: 'thighCm' },
]

const DAY_MS = 24 * 60 * 60 * 1000

function formatFixedOne(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1)
}

function formatSignedDelta(value: number, unitSuffix: string): string {
  const rounded = Math.round(value * 10) / 10
  if (Math.abs(rounded) < 0.05) {
    return '0'
  }
  const sign = rounded > 0 ? '+' : '-'
  const absText = formatFixedOne(Math.abs(rounded))
  return unitSuffix ? `${sign}${absText} ${unitSuffix}` : `${sign}${absText}`
}

function getMetricNumeric(record: BodyRecord, key: MetricKey): number | null {
  const raw = record[key]
  if (raw === null || !Number.isFinite(raw) || raw <= 0) {
    return null
  }
  return raw
}

export default function BodyPage() {
  const [metric, setMetric] = useState<MetricKey>('weightKg')
  const [range, setRange] = useState<RangeKey>('30')

  const bodyRecords = useSujiStore((state) => state.bodyRecords)
  const goal = useSujiStore((state) => state.goal)
  const preferences = useSujiStore((state) => state.preferences)
  const deleteBodyRecord = useSujiStore((state) => state.deleteBodyRecord)

  const unit: WeightUnit = preferences.weightUnit

  const sortedAsc = useMemo(
    () => [...bodyRecords].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)),
    [bodyRecords],
  )

  const metricUnit = metric === 'weightKg' ? unit : metric === 'bodyFatPct' ? '%' : 'cm'
  const metricLabel =
    METRIC_OPTIONS.find((option) => option.value === metric)?.label || '体重'

  const validForMetric = useMemo(() => {
    const out: Array<{ date: string; value: number }> = []
    sortedAsc.forEach((record) => {
      const raw = getMetricNumeric(record, metric)
      if (raw !== null) {
        const display =
          metric === 'weightKg' ? kgToDisplayNumber(raw, unit) : Math.round(raw * 10) / 10
        out.push({ date: record.date, value: display })
      }
    })
    return out
  }, [sortedAsc, metric, unit])

  const chartPoints = useMemo<TrajectoryPoint[]>(() => {
    let scoped = validForMetric
    if (range !== 'all') {
      const days = Number(range)
      const today = new Date()
      today.setHours(12, 0, 0, 0)
      const cutoffKey = toDateKey(new Date(today.getTime() - days * DAY_MS))
      scoped = validForMetric.filter((item) => item.date >= cutoffKey)
    }
    return scoped.map((item) => ({
      label: formatShortMonthDay(item.date),
      value: item.value,
    }))
  }, [validForMetric, range])

  const latestMetricPoint =
    validForMetric.length > 0 ? validForMetric[validForMetric.length - 1] : null
  const currentText = latestMetricPoint === null ? '--' : formatFixedOne(latestMetricPoint.value)

  const rangeFirstPoint = chartPoints.length > 1 ? chartPoints[0] : null
  const rangeLastPoint = chartPoints.length > 1 ? chartPoints[chartPoints.length - 1] : null

  let deltaText =
    bodyRecords.length === 0
      ? '记录首次体测后开启体态追踪'
      : chartPoints.length === 1
      ? '已记录 1 条数据，再记录 1 次即可生成变化曲线'
      : `暂无${metricLabel}记录`
  let deltaIsPositive = false
  if (rangeFirstPoint && rangeLastPoint) {
    const delta = rangeLastPoint.value - rangeFirstPoint.value
    if (Math.abs(delta) < 0.05) {
      deltaText = '较区间起点持平'
    } else {
      const direction = delta < 0 ? '下降' : '上升'
      const absText =
        metric === 'bodyFatPct'
          ? `${formatFixedOne(Math.abs(delta))}%`
          : `${formatFixedOne(Math.abs(delta))} ${metricUnit}`
      deltaText = `较区间起点${direction} ${absText}`
      deltaIsPositive = metric === 'chestCm' ? delta > 0 : delta < 0
    }
  }

  let targetValue: number | undefined
  let targetLabel: string | undefined
  if (metric === 'weightKg' && goal.targetWeightKg > 0) {
    targetValue = kgToDisplayNumber(goal.targetWeightKg, unit)
    targetLabel = `目标 ${formatWeight(goal.targetWeightKg, unit)}`
  } else if (metric === 'bodyFatPct' && goal.targetBodyFatPct > 0) {
    targetValue = goal.targetBodyFatPct
    targetLabel = `目标 ${goal.targetBodyFatPct}%`
  }

  const handleOpenBodyLog = () => {
    Taro.navigateTo({ url: '/pages/body-log/index' })
  }

  const handleDelete = (record: BodyRecord) => {
    Taro.showModal({
      title: '删除体测记录',
      content: `确定删除 ${record.date} 的体测记录吗？`,
      confirmText: '删除',
      confirmColor: '#D93829',
    }).then((result) => {
      if (result.confirm) {
        deleteBodyRecord(record.id)
      }
    })
  }

  const historyRows = useMemo(() => [...sortedAsc].reverse(), [sortedAsc])

  return (
    <View className="page-container body-page">
      <View className="body-topband">
        <TopBar variant="page" title="体态" surface="band" />

        <View className="body-stage">
          <SegmentedControl options={METRIC_OPTIONS} value={metric} onChange={setMetric} />
          <View className="body-readout">
            <Text className="body-readout__label">{metricLabel}</Text>
            <View className="body-readout__line">
              <Text className="body-readout__value tabular-nums">{currentText}</Text>
              <Text className="body-readout__unit">{metricUnit}</Text>
            </View>
            <Text className={`body-readout__delta${deltaIsPositive ? ' is-positive' : ''}`}>
              {deltaText}
            </Text>
          </View>
          <View className="body-range">
            <SegmentedControl compact options={RANGE_OPTIONS} value={range} onChange={setRange} />
          </View>
        </View>
      </View>

      <View className="body-chart">
        {chartPoints.length > 0 ? (
          <TrajectoryChart
            canvasId="body-trajectory"
            points={chartPoints}
            unit={metricUnit}
            targetValue={targetValue}
            targetLabel={targetLabel}
          />
        ) : (
          <Text className="body-chart__empty">
            {bodyRecords.length === 0
              ? '还没有体测记录，点击下方按钮录入你的第一条身体数据。'
              : `当前区间暂无${metricLabel}数据`}
          </Text>
        )}
        <View className="body-chart__cta">
          <Button className="btn-primary" onClick={handleOpenBodyLog}>
            {bodyRecords.length === 0 ? '记录首次身体数据' : '记录今日身体数据'}
          </Button>
        </View>
      </View>

      <View className="body-ledger">
        <Text className="body-section-title">围度变化对照</Text>
        <View className="body-table">
          <View className="body-table__row body-table__row--head">
            <Text className="body-table__cell body-table__cell--part">部位</Text>
            <Text className="body-table__cell body-table__cell--num">当前</Text>
            <Text className="body-table__cell body-table__cell--num">较初始</Text>
          </View>
          {CIRCUMFERENCE_ROWS.map((row) => {
            const values = sortedAsc
              .map((rec) => rec[row.key])
              .filter((v): v is number => v !== null && Number.isFinite(v) && v > 0)
            const currentVal = values.length > 0 ? values[values.length - 1] : null
            const earliestVal = values.length > 1 ? values[0] : null
            const diff =
              currentVal !== null && earliestVal !== null ? currentVal - earliestVal : null
            return (
              <View key={row.key} className="body-table__row">
                <Text className="body-table__cell body-table__cell--part">{row.label}</Text>
                <Text className="body-table__cell body-table__cell--num tabular-nums">
                  {currentVal !== null ? `${formatFixedOne(currentVal)} cm` : '未记录'}
                </Text>
                <Text className="body-table__cell body-table__cell--num tabular-nums">
                  {diff !== null ? formatSignedDelta(diff, 'cm') : '--'}
                </Text>
              </View>
            )
          })}
        </View>
      </View>

      <View className="body-history">
        <Text className="body-section-title">历史体测记录</Text>
        <View className="body-history__list">
          {historyRows.map((record) => {
            const parts: string[] = [formatWeight(record.weightKg, unit)]
            if (record.bodyFatPct !== null && record.bodyFatPct > 0) {
              parts.push(`体脂 ${record.bodyFatPct}%`)
            }
            if (record.waistCm !== null && record.waistCm > 0) {
              parts.push(`腰围 ${record.waistCm} cm`)
            }
            return (
              <View key={record.id} className="body-history-row">
                <View className="body-history-row__top">
                  <Text className="body-history-row__date tabular-nums">{record.date}</Text>
                  <View className="body-history-row__delete" onClick={() => handleDelete(record)}>
                    <Text className="body-history-row__delete-text">删除</Text>
                  </View>
                </View>
                <Text className="body-history-row__metrics tabular-nums">
                  {parts.join(' · ')}
                </Text>
                {record.note ? (
                  <Text className="body-history-row__note">{record.note}</Text>
                ) : null}
              </View>
            )
          })}
          {historyRows.length === 0 ? (
            <Text className="body-history__empty">还没有体测记录</Text>
          ) : null}
        </View>
      </View>
    </View>
  )
}
