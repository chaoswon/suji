import { Text, View } from '@tarojs/components'
import './index.css'

export interface SegmentedOption<T extends string> {
  label: string
  value: T
}

export interface SegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>
  value: T
  onChange: (value: T) => void
  compact?: boolean
}

export default function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  compact = false,
}: SegmentedControlProps<T>) {
  return (
    <View className={`segmented${compact ? ' segmented--compact' : ''}`} role="tablist">
      {options.map((option) => {
        const active = option.value === value
        return (
          <View
            key={option.value}
            className={`segmented__item${active ? ' is-active' : ''}`}
            onClick={() => {
              if (!active) {
                onChange(option.value)
              }
            }}
          >
            <Text className="segmented__label">{option.label}</Text>
          </View>
        )
      })}
    </View>
  )
}
