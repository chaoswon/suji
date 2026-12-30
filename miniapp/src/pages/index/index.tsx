import { useEffect } from 'react'
import { Button, Text, View } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import './index.css'

function redirectToToday(): void {
  Taro.switchTab({ url: '/pages/today/index' }).catch(() => {
    Taro.reLaunch({ url: '/pages/today/index' })
  })
}

export default function LegacyEntryRedirectPage() {
  useLoad(() => {
    redirectToToday()
  })

  useEffect(() => {
    redirectToToday()
  }, [])

  return (
    <View className="entry-redirect">
      <Text className="entry-redirect__brand">塑迹</Text>
      <Button className="btn-primary entry-redirect__btn" onClick={redirectToToday}>
        进入首页
      </Button>
    </View>
  )
}
