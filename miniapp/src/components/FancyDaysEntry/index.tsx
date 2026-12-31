import { Image, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import fancyDaysLogo from '@/assets/brand/fancydays-logo.png'
import './index.css'

export const FANCYDAYS_APP_ID = 'wx25f0c8780da0b83f'

export interface FancyDaysEntryProps {
  compact?: boolean
}

export default function FancyDaysEntry({ compact = false }: FancyDaysEntryProps) {
  const handleJump = () => {
    Taro.navigateToMiniProgram({
      appId: FANCYDAYS_APP_ID,
      envVersion: 'release',
    }).catch((err: { errMsg?: string }) => {
      const msg = err && typeof err.errMsg === 'string' ? err.errMsg : ''
      if (msg.includes('cancel')) {
        return
      }
      Taro.showToast({ title: '暂时无法打开 FancyDays', icon: 'none' })
    })
  }

  return (
    <View
      className={`fancydays-entry${compact ? ' fancydays-entry--compact' : ''}`}
      onClick={handleJump}
    >
      <Image
        className="fancydays-entry__logo"
        src={fancyDaysLogo}
        mode="aspectFit"
      />
      <View className="fancydays-entry__main">
        <Text className="fancydays-entry__title">FancyDays 记日子</Text>
        <Text className="fancydays-entry__sub">记下每个值得纪念的日子</Text>
      </View>
      <View className="fancydays-entry__side">
        <Text className="text-action">前往</Text>
        <View className="fancydays-entry__chevron" />
      </View>
    </View>
  )
}
