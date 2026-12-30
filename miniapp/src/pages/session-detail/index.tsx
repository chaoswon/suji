import { Text, View } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import TopBar from '@/components/TopBar'
import { useSujiStore } from '@/store/useSujiStore'
import {
  formatChineseDate,
  formatDuration,
  formatVolume,
  formatWeight,
  parseDateKey,
} from '@/utils/format'
import './index.css'

function goBack(fallbackUrl: string): void {
  Taro.navigateBack().catch(() => {
    Taro.switchTab({ url: fallbackUrl })
  })
}

export default function SessionDetailPage() {
  const router = useRouter()
  const sessionId = router.params.id ?? ''
  const sessions = useSujiStore((state) => state.sessions)
  const unit = useSujiStore((state) => state.preferences.weightUnit)
  const startWorkoutFromSession = useSujiStore((state) => state.startWorkoutFromSession)
  const deleteSession = useSujiStore((state) => state.deleteSession)

  const session = sessions.find((item) => item.id === sessionId)

  if (!session) {
    return (
      <View className="page-container session-detail-page">
        <TopBar variant="page" title="训练总结" showBack surface="band" />
        <View className="session-detail-empty">
          <Text className="session-detail-empty__title">未找到这条训练记录</Text>
          <Text className="session-detail-empty__text">记录可能已被删除，返回训练页查看其他记录。</Text>
          <View className="session-detail-empty__action">
            <View className="btn-primary" onClick={() => goBack('/pages/train/index')}>
              <Text>返回训练页</Text>
            </View>
          </View>
        </View>
      </View>
    )
  }

  const volumeParts = formatVolume(session.totalVolumeKg, unit).split(' ')
  const volumeNumber = volumeParts[0]
  const volumeUnit = volumeParts.length > 1 ? volumeParts[1] : unit

  const handleRetrain = () => {
    startWorkoutFromSession(session.id)
    Taro.redirectTo({ url: '/pages/session/index' })
  }

  const handleDelete = async () => {
    const result = await Taro.showModal({
      title: '删除本次记录',
      content: '删除后无法恢复，确认删除这条训练记录吗？',
      confirmText: '删除',
      confirmColor: '#D93829',
    })
    if (!result.confirm) {
      return
    }
    deleteSession(session.id)
    goBack('/pages/train/index')
  }

  return (
    <View className="page-container session-detail-page">
      <TopBar variant="page" title="训练总结" showBack surface="band" />
      <View className="session-detail-band">
        <Text className="session-detail-band__title">{session.title}</Text>
        <Text className="session-detail-band__meta">
          {formatChineseDate(parseDateKey(session.dateKey))} · {formatDuration(session.durationSec)}
        </Text>
        <View className="session-detail-band__volume-row">
          <Text className="session-detail-band__volume tabular-nums">{volumeNumber}</Text>
          <Text className="session-detail-band__unit">{volumeUnit}</Text>
        </View>
        <Text className="session-detail-band__summary tabular-nums">
          共完成 {session.completedSets} 组 · {session.exercises.length} 个动作
        </Text>
        {session.newPrs.length > 0 ? (
          <View className="session-detail-prs">
            {session.newPrs.map((pr, prIndex) => (
              <Text key={`${pr.exerciseId}-${prIndex}`} className="session-detail-pr">
                刷新个人纪录：{pr.exerciseName} {formatWeight(pr.weightKg, unit)} × {pr.reps}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
      <View className="session-detail-breakdown">
        {session.exercises.map((exercise) => {
          const completedSets = exercise.sets.filter((set) => set.completed)
          return (
            <View key={exercise.id} className="session-detail-exercise hairline-top hairline-bottom">
              <View className="session-detail-exercise__head">
                <Text className="session-detail-exercise__name">{exercise.name}</Text>
              </View>
              {completedSets.length === 0 ? (
                <Text className="session-detail-exercise__none">未完成任何组</Text>
              ) : (
                completedSets.map((set, setIndex) => (
                  <View key={set.id} className="session-detail-set hairline-top">
                    <Text className="session-detail-set__label tabular-nums">
                      第 {setIndex + 1} 组
                    </Text>
                    <Text className="session-detail-set__main tabular-nums">
                      {formatWeight(set.weightKg, unit)} × {set.reps} 次
                    </Text>
                    <Text className="session-detail-set__volume tabular-nums">
                      {formatVolume(set.weightKg * set.reps, unit)}
                    </Text>
                  </View>
                ))
              )}
            </View>
          )
        })}
      </View>
      <View className="session-detail-actions">
        <View className="btn-primary" onClick={handleRetrain}>
          <Text>以此为模板再次训练</Text>
        </View>
        <View className="session-detail-delete" onClick={handleDelete}>
          <Text className="danger-action">删除本次记录</Text>
        </View>
      </View>
    </View>
  )
}
