import { useEffect } from 'react'
import { Canvas } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.css'

export interface TrajectoryPoint {
  label: string
  value: number
}

export interface TrajectoryChartProps {
  canvasId: string
  points: TrajectoryPoint[]
  unit: string
  targetValue?: number
  targetLabel?: string
}

interface ChartCanvasNode {
  width: number
  height: number
  getContext: (contextId: '2d') => CanvasRenderingContext2D | null
}

interface ChartQueryResult {
  node?: ChartCanvasNode
  width?: number
  height?: number
}

const ACCENT = '#155EEF'
const ACCENT_FILL_TOP = 'rgba(21, 94, 239, 0.12)'
const ACCENT_FILL_BOTTOM = 'rgba(21, 94, 239, 0)'
const ACCENT_RING = 'rgba(21, 94, 239, 0.14)'
const GRID = '#DDE1DC'
const POSITIVE = '#0E8A5F'
const MUTED = '#5A6570'
const SURFACE = '#FFFFFF'
const FONT_STACK = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif'

function getPixelRatio(): number {
  try {
    const info = Taro.getWindowInfo()
    if (info && typeof info.pixelRatio === 'number' && info.pixelRatio > 0) {
      return info.pixelRatio
    }
  } catch (error) {
    // fallback below
  }
  return 2
}

function drawTrajectory(
  node: ChartCanvasNode,
  cssWidth: number,
  cssHeight: number,
  points: TrajectoryPoint[],
  unit: string,
  targetValue?: number,
  targetLabel?: string,
): void {
  const ctx = node.getContext('2d')
  if (!ctx) {
    return
  }
  const dpr = getPixelRatio()
  node.width = Math.round(cssWidth * dpr)
  node.height = Math.round(cssHeight * dpr)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.scale(dpr, dpr)
  ctx.clearRect(0, 0, cssWidth, cssHeight)

  if (points.length === 0) {
    return
  }

  const padLeft = 16
  const padRight = 16
  const padTop = 22
  const padBottom = 30
  const chartW = cssWidth - padLeft - padRight
  const chartH = cssHeight - padTop - padBottom
  if (chartW <= 4 || chartH <= 4) {
    return
  }

  const values = points.map((point) => point.value)
  const dataMin = Math.min(...values)
  const dataMax = Math.max(...values)
  let span = dataMax - dataMin
  if (span <= 0) {
    span = Math.max(Math.abs(dataMax) * 0.1, 1)
  }
  const scalePad = span * 0.16
  const scaleMin = dataMin - scalePad
  const scaleMax = dataMax + scalePad
  const scaleRange = scaleMax - scaleMin

  const xFor = (index: number): number => {
    if (points.length === 1) {
      return padLeft + chartW / 2
    }
    return padLeft + (index / (points.length - 1)) * chartW
  }
  const yFor = (value: number): number => padTop + ((scaleMax - value) / scaleRange) * chartH

  // Horizontal hairline grid
  ctx.lineWidth = 1
  ctx.strokeStyle = GRID
  const gridRows = [0, 0.5, 1]
  gridRows.forEach((ratio) => {
    const y = Math.round(padTop + ratio * chartH) + 0.5
    ctx.beginPath()
    ctx.moveTo(padLeft, y)
    ctx.lineTo(padLeft + chartW, y)
    ctx.stroke()
  })

  // Dashed emerald target line
  if (targetValue !== undefined && Number.isFinite(targetValue)) {
    if (targetValue >= scaleMin && targetValue <= scaleMax) {
      const targetY = yFor(targetValue)
      ctx.save()
      ctx.strokeStyle = POSITIVE
      ctx.lineWidth = 1.5
      ctx.setLineDash([5, 4])
      ctx.beginPath()
      ctx.moveTo(padLeft, targetY)
      ctx.lineTo(padLeft + chartW, targetY)
      ctx.stroke()
      ctx.restore()

      const label = targetLabel
        ? targetLabel
        : `目标 ${targetValue}${unit ? ` ${unit}` : ''}`
      ctx.font = `13px ${FONT_STACK}`
      ctx.fillStyle = POSITIVE
      ctx.textAlign = 'right'
      const labelAbove = targetY > padTop + 18
      ctx.textBaseline = labelAbove ? 'bottom' : 'top'
      ctx.fillText(label, padLeft + chartW, labelAbove ? targetY - 5 : targetY + 5)
    }
  }

  // Soft cobalt gradient fill under the line
  const gradient = ctx.createLinearGradient(0, padTop, 0, padTop + chartH)
  gradient.addColorStop(0, ACCENT_FILL_TOP)
  gradient.addColorStop(1, ACCENT_FILL_BOTTOM)
  ctx.beginPath()
  points.forEach((point, index) => {
    const x = xFor(index)
    const y = yFor(point.value)
    if (index === 0) {
      ctx.moveTo(x, y)
    } else {
      ctx.lineTo(x, y)
    }
  })
  if (points.length > 1) {
    const lastX = xFor(points.length - 1)
    const firstX = xFor(0)
    ctx.lineTo(lastX, padTop + chartH)
    ctx.lineTo(firstX, padTop + chartH)
    ctx.closePath()
    ctx.fillStyle = gradient
    ctx.fill()
  }

  // Crisp cobalt line
  if (points.length > 1) {
    ctx.beginPath()
    points.forEach((point, index) => {
      const x = xFor(index)
      const y = yFor(point.value)
      if (index === 0) {
        ctx.moveTo(x, y)
      } else {
        ctx.lineTo(x, y)
      }
    })
    ctx.strokeStyle = ACCENT
    ctx.lineWidth = 2.5
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
  }

  // Highlighted ring on the latest point
  const lastIndex = points.length - 1
  const lastX = xFor(lastIndex)
  const lastY = yFor(points[lastIndex].value)
  ctx.beginPath()
  ctx.arc(lastX, lastY, 8, 0, Math.PI * 2)
  ctx.fillStyle = ACCENT_RING
  ctx.fill()
  ctx.beginPath()
  ctx.arc(lastX, lastY, 4.5, 0, Math.PI * 2)
  ctx.fillStyle = SURFACE
  ctx.fill()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = ACCENT
  ctx.stroke()

  // Start / mid / end X labels
  ctx.font = `13px ${FONT_STACK}`
  ctx.fillStyle = MUTED
  ctx.textBaseline = 'middle'
  const labelY = padTop + chartH + 16
  const pickIndices = (): number[] => {
    if (points.length === 1) {
      return [0]
    }
    const mid = Math.floor((points.length - 1) / 2)
    const unique: number[] = [0]
    if (mid !== 0 && mid !== points.length - 1) {
      unique.push(mid)
    }
    unique.push(points.length - 1)
    return unique
  }
  pickIndices().forEach((index) => {
    const label = points[index].label
    if (!label) {
      return
    }
    if (points.length === 1) {
      ctx.textAlign = 'center'
    } else if (index === 0) {
      ctx.textAlign = 'left'
    } else if (index === points.length - 1) {
      ctx.textAlign = 'right'
    } else {
      ctx.textAlign = 'center'
    }
    ctx.fillText(label, xFor(index), labelY)
  })
}

export default function TrajectoryChart({
  canvasId,
  points,
  unit,
  targetValue,
  targetLabel,
}: TrajectoryChartProps) {
  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(() => {
      if (cancelled) {
        return
      }
      try {
        const query = Taro.createSelectorQuery()
        query
          .select(`#${canvasId}`)
          .fields({ node: true, size: true })
          .exec((result: unknown[]) => {
            if (cancelled) {
              return
            }
            const first = result && result.length > 0 ? (result[0] as ChartQueryResult | undefined) : undefined
            if (!first || !first.node) {
              return
            }
            const width = first.width || 300
            const height = first.height || 180
            drawTrajectory(
              first.node,
              width,
              height,
              points,
              unit,
              targetValue,
              targetLabel,
            )
          })
      } catch (error) {
        // canvas unavailable in non-canvas environments
      }
    }, 40)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [canvasId, points, unit, targetValue, targetLabel])

  return <Canvas type="2d" id={canvasId} className="trajectory-canvas" />
}
