import { useMemo } from 'react'
import { Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.css'

export interface TopBarProps {
  variant?: 'brand' | 'page'
  title?: string
  rightText?: string
  showBack?: boolean
  surface?: 'band' | 'canvas' | 'white'
  onBack?: () => void
}

interface BarMetrics {
  statusBarHeight: number
  navHeight: number
  rightSafePadding: number
}

function computeBarMetrics(): BarMetrics {
  let statusBarHeight = 44
  let rightSafePadding = 96
  let windowWidth = 375
  let navHeight = 44

  try {
    const info = Taro.getWindowInfo()
    if (info) {
      if (typeof info.statusBarHeight === 'number' && info.statusBarHeight > 0) {
        statusBarHeight = info.statusBarHeight
      }
      if (typeof info.windowWidth === 'number' && info.windowWidth > 0) {
        windowWidth = info.windowWidth
      }
    }
  } catch (error) {
    // use defaults
  }

  try {
    const rect = Taro.getMenuButtonBoundingClientRect()
    if (rect && rect.height > 0 && rect.top > 0 && rect.left > 0) {
      const gap = rect.top - statusBarHeight
      const computedNav = gap > 0 ? gap * 2 + rect.height : rect.height + 8
      if (computedNav >= 32 && computedNav <= 72) {
        navHeight = computedNav
      }
      const computedRight = windowWidth - rect.left + 8
      if (computedRight >= 72 && computedRight <= 160) {
        rightSafePadding = computedRight
      }
    }
  } catch (error) {
    // keep safe defaults
  }

  return { statusBarHeight, navHeight, rightSafePadding }
}

export default function TopBar({
  variant = 'page',
  title,
  rightText,
  showBack = false,
  surface = 'canvas',
  onBack,
}: TopBarProps) {
  const metrics = useMemo(() => computeBarMetrics(), [])
  const totalHeight = metrics.statusBarHeight + metrics.navHeight

  const handleBack = () => {
    if (onBack) {
      onBack()
      return
    }
    try {
      Taro.navigateBack()
    } catch (error) {
      // no-op when no history stack
    }
  }

  return (
    <View className="topbar-root">
      <View className={`topbar topbar--${variant} topbar--${surface}`}>
        <View style={{ height: `${metrics.statusBarHeight}px` }} />
        <View
          className="topbar__nav"
          style={{
            height: `${metrics.navHeight}px`,
            paddingRight: `${metrics.rightSafePadding}px`,
          }}
        >
          {variant === 'brand' ? (
            <View className="topbar__row">
              <Text className="topbar__brand">塑迹</Text>
              {rightText ? <Text className="topbar__right">{rightText}</Text> : null}
            </View>
          ) : (
            <View className="topbar__row">
              <View className="topbar__left">
                {showBack ? (
                  <View className="topbar__back" onClick={handleBack}>
                    <View className="topbar__chevron" />
                    <Text className="topbar__back-text">返回</Text>
                  </View>
                ) : null}
                {title ? <Text className="topbar__title">{title}</Text> : null}
              </View>
              {rightText ? <Text className="topbar__right">{rightText}</Text> : null}
            </View>
          )}
        </View>
      </View>
      <View style={{ height: `${totalHeight}px` }} />
    </View>
  )
}
