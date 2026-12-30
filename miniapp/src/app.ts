import { PropsWithChildren } from 'react'
import { useLaunch } from '@tarojs/taro'
import { useSujiStore } from './store/useSujiStore'
import './app.css'

function App({ children }: PropsWithChildren) {
  useLaunch(() => {
    useSujiStore.getState().hydrate()
  })

  return children
}

export default App
