import React from 'react'
import { Picker, Text, View } from '@tarojs/components'
import type { A2uiA11y, A2uiCheckResult, A2uiSession } from '../types.js'
import { useA2uiMessages } from '../runtime/context.js'
import { useFieldValue } from '../runtime/use-field-value.js'
import { a11yProps, classNames } from '../runtime/props.js'

export interface A2uiDateTimeInputProps {
  session?: A2uiSession | null
  surfaceId?: string
  componentId?: string
  valuePath?: string | null
  label?: string
  value?: string | null
  defaultValue?: string
  enableDate?: boolean
  enableTime?: boolean
  min?: string
  max?: string
  errors?: A2uiCheckResult[]
  a11y?: A2uiA11y
  className?: string
  onChange?: (value: string) => void
}

function pad(num: number): string {
  return String(num).padStart(2, '0')
}
function todayString(): string {
  const now = new Date()
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
function extractDate(value: unknown): string {
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(String(value || ''))
  return match ? match[1] : ''
}
function extractTime(value: unknown): string {
  const match = /(?:T|\s|^)(\d{2}:\d{2})/.exec(String(value || ''))
  return match ? match[1] : ''
}

export function A2uiDateTimeInput({
  session,
  surfaceId,
  valuePath,
  label = '',
  value,
  defaultValue = '',
  enableDate = false,
  enableTime = false,
  min = '',
  max = '',
  errors = [],
  a11y,
  className,
  onChange
}: A2uiDateTimeInputProps) {
  const messages = useA2uiMessages()
  const field = useFieldValue<string>({
    session,
    surfaceId,
    valuePath,
    value: value === undefined || value === null ? undefined : String(value),
    defaultValue: defaultValue === undefined || defaultValue === null ? '' : String(defaultValue)
  })
  const currentValue = field.current === undefined || field.current === null ? '' : String(field.current)
  const datePart = extractDate(currentValue)
  const timePart = extractTime(currentValue)
  const dateStart = extractDate(min) || undefined
  const dateEnd = extractDate(max) || undefined
  const timeStart = extractTime(min) || undefined
  const timeEnd = extractTime(max) || undefined
  const errorMessage = errors && errors.length ? errors[0].message || '' : ''
  const ariaLabel = (a11y && a11y.label) || label || messages.dateTimeAria
  const hasAnyMode = enableDate || enableTime

  function handleDateChange(event: any) {
    const nextDate = event && event.detail ? String(event.detail.value) : ''
    if (!nextDate) return
    if (enableTime) field.write(`${nextDate}T${timePart || '09:00'}`, onChange)
    else field.write(nextDate, onChange)
  }

  function handleTimeChange(event: any) {
    const nextTime = event && event.detail ? String(event.detail.value) : ''
    if (!nextTime) return
    if (enableDate) field.write(`${datePart || todayString()}T${nextTime}`, onChange)
    else field.write(nextTime, onChange)
  }

  return (
    <View className={classNames('a2ui-datetime', className)}>
      {label ? <Text className='a2ui-datetime-label'>{label}</Text> : null}
      {hasAnyMode ? (
        <View className='a2ui-datetime-row' {...a11yProps(null, { role: 'group', label: ariaLabel })}>
          {enableDate ? (
            <Picker
              className='a2ui-datetime-cell'
              mode='date'
              value={datePart || todayString()}
              start={dateStart}
              end={dateEnd}
              onChange={handleDateChange}
            >
              <View className='a2ui-datetime-picker'>
                <Text className={classNames('a2ui-datetime-value', !datePart ? 'is-placeholder' : '')}>
                  {datePart || messages.selectDate}
                </Text>
                <Text className='a2ui-datetime-arrow'>▾</Text>
              </View>
            </Picker>
          ) : null}
          {enableTime ? (
            <Picker
              className='a2ui-datetime-cell'
              mode='time'
              value={timePart || '09:00'}
              start={timeStart}
              end={timeEnd}
              onChange={handleTimeChange}
            >
              <View className='a2ui-datetime-picker'>
                <Text className={classNames('a2ui-datetime-value', !timePart ? 'is-placeholder' : '')}>
                  {timePart || messages.selectTime}
                </Text>
                <Text className='a2ui-datetime-arrow'>▾</Text>
              </View>
            </Picker>
          ) : null}
        </View>
      ) : (
        <View className='a2ui-datetime-picker is-disabled'>
          <Text className='a2ui-datetime-value is-placeholder'>{messages.dateTimeDisabled}</Text>
        </View>
      )}
      {errorMessage ? <Text className='a2ui-datetime-error'>{errorMessage}</Text> : null}
    </View>
  )
}

export default A2uiDateTimeInput
