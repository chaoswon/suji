import { PropsWithChildren } from 'react'
import Taro, { useLaunch, usePageNotFound } from '@tarojs/taro'
import { useSujiStore } from './store/useSujiStore'
import './app.css'

function App({ children }: PropsWithChildren) {
  useLaunch(() => {
    useSujiStore.getState().hydrate()
  })

  usePageNotFound(() => {
    Taro.switchTab({ url: '/pages/today/index' }).catch(() => {
      Taro.reLaunch({ url: '/pages/today/index' })
    })
  })

  return children
}

export default App
