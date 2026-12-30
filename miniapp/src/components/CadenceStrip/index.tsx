import { Text, View } from '@tarojs/components'
import type { WeeklyCadenceDay } from '../../utils/format'
import './index.css'

export interface CadenceStripProps {
  days: WeeklyCadenceDay[]
  onSelectSession?: (sessionId: string) => void
}

export default function CadenceStrip({ days, onSelectSession }: CadenceStripProps) {
  return (
    <View className="cadence">
      {days.map((day, index) => {
        const trained = !!day.session
        const isLast = index === days.length - 1
        const barClass = [
          'cadence__bar',
          trained ? 'is-trained' : '',
          day.isToday ? 'is-today' : '',
          day.isFuture ? 'is-future' : '',
        ]
          .filter(Boolean)
          .join(' ')

        const handleTap = () => {
          if (day.session && onSelectSession) {
            onSelectSession(day.session.id)
          }
        }

        return (
          <View
            key={day.dateKey}
            className={`cadence__col${isLast ? ' is-last' : ''}`}
            onClick={handleTap}
          >
            <Text className="cadence__weekday">{day.weekdayLabel}</Text>
            <Text className={`cadence__num tabular-nums${day.isToday ? ' is-today' : ''}`}>
              {day.dayNum}
            </Text>
            <View className={barClass} />
          </View>
        )
      })}
    </View>
  )
}
