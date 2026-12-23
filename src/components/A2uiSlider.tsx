import React, { useState } from 'react'
import { Slider, Text, View } from '@tarojs/components'
import type { A2uiA11y, A2uiCheckResult, A2uiSession } from '../types.js'
import { useA2uiMessages, useA2uiTheme } from '../runtime/context.js'
import { useFieldValue } from '../runtime/use-field-value.js'
import { a11yProps, classNames } from '../runtime/props.js'

export interface A2uiSliderProps {
  session?: A2uiSession | null
  surfaceId?: string
  componentId?: string
  valuePath?: string | null
  label?: string
  value?: number | string
  defaultValue?: number
  min?: number | string
  max?: number | string
  steps?: number | string | null
  errors?: A2uiCheckResult[]
  a11y?: A2uiA11y
  className?: string
  disabled?: boolean
  /** 仅在滑动结束（change）时触发，与 A2UI 数据模型写回时机一致。 */
  onChange?: (value: number) => void
}

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function A2uiSlider({
  session,
  surfaceId,
  valuePath,
  label = '',
  value,
  defaultValue = 0,
  min = 0,
  max = 100,
  steps = null,
  errors = [],
  a11y,
  className,
  disabled = false,
  onChange
}: A2uiSliderProps) {
  const theme = useA2uiTheme()
  const messages = useA2uiMessages()
  const [draggingValue, setDraggingValue] = useState<number | null>(null)

  const minValue = toFiniteNumber(min) ?? 0
  const rawMax = toFiniteNumber(max)
  const maxValue = rawMax !== null && rawMax > minValue ? rawMax : minValue + 100
  const stepsCount = toFiniteNumber(steps)
  const stepValue =
    stepsCount !== null && stepsCount >= 1
      ? (maxValue - minValue) / Math.floor(stepsCount)
      : 1

  const field = useFieldValue<number | string>({
    session,
    surfaceId,
    valuePath,
    value: value as any,
    defaultValue
  })
  const rawValue = toFiniteNumber(field.current)
  const modelValue = Math.min(maxValue, Math.max(minValue, rawValue === null ? minValue : rawValue))
  const displayValue = draggingValue === null ? modelValue : draggingValue
  const formattedValue = Number.isInteger(displayValue) ? String(displayValue) : String(Math.round(displayValue * 100) / 100)
  const errorMessage = errors && errors.length ? errors[0].message || '' : ''
  const ariaLabel = (a11y && a11y.label) || label || messages.sliderAria

  function handleChanging(event: any) {
    const detailValue = event && event.detail ? Number(event.detail.value) : NaN
    if (Number.isFinite(detailValue)) setDraggingValue(detailValue)
  }

  function handleChange(event: any) {
    const next = event && event.detail ? Number(event.detail.value) : Number(event)
    setDraggingValue(null)
    if (!Number.isFinite(next)) return
    field.write(next, onChange as any)
  }

  return (
    <View className={classNames('a2ui-slider', className)}>
      {label || (a11y && a11y.label) ? (
        <View className='a2ui-slider-head'>
          <Text className='a2ui-slider-label'>{label}</Text>
          <Text className='a2ui-slider-value'>{formattedValue}</Text>
        </View>
      ) : null}
      <Slider
        className='a2ui-slider-control'
        value={displayValue}
        min={minValue}
        max={maxValue}
        step={stepValue}
        activeColor={theme.color.primary}
        backgroundColor={theme.color.border}
        blockColor={theme.color.surface}
        blockSize={22}
        disabled={disabled}
        onChanging={handleChanging}
        onChange={handleChange}
        {...a11yProps(null, { label: ariaLabel })}
      />
      <View className='a2ui-slider-scale'>
        <Text className='a2ui-slider-scale-text'>{minValue}</Text>
        <Text className='a2ui-slider-scale-text'>{maxValue}</Text>
      </View>
      {errorMessage ? <Text className='a2ui-slider-error'>{errorMessage}</Text> : null}
    </View>
  )
}

export default A2uiSlider
