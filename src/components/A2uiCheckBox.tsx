import React from 'react'
import { Text, View } from '@tarojs/components'
import type { A2uiA11y, A2uiCheckResult, A2uiSession } from '../types.js'
import { useA2uiMessages } from '../runtime/context.js'
import { useFieldValue } from '../runtime/use-field-value.js'
import { a11yProps, classNames } from '../runtime/props.js'

export interface A2uiCheckBoxProps {
  session?: A2uiSession | null
  surfaceId?: string
  componentId?: string
  valuePath?: string | null
  label?: string
  value?: boolean | string | number
  defaultValue?: boolean
  errors?: A2uiCheckResult[]
  a11y?: A2uiA11y
  className?: string
  disabled?: boolean
  onChange?: (value: boolean) => void
}

export function A2uiCheckBox({
  session,
  surfaceId,
  valuePath,
  label = '',
  value,
  defaultValue = false,
  errors = [],
  a11y,
  className,
  disabled = false,
  onChange
}: A2uiCheckBoxProps) {
  const messages = useA2uiMessages()
  const field = useFieldValue<boolean | string | number>({
    session,
    surfaceId,
    valuePath,
    value,
    defaultValue
  })
  const raw = field.current
  const checked = typeof raw === 'boolean' ? raw : typeof raw === 'string' ? raw.toLowerCase() === 'true' : Boolean(raw)
  const errorMessage = errors && errors.length ? errors[0].message || '' : ''
  const ariaLabel = (a11y && a11y.label) || label || messages.checkboxAria

  function toggle() {
    if (disabled) return
    field.write(!checked, onChange as any)
  }

  return (
    <View className={classNames('a2ui-check', errorMessage ? 'has-error' : '', className)}>
      <View
        className='a2ui-check-row'
        {...a11yProps(a11y, { role: 'checkbox', label: ariaLabel })}
        aria-checked={checked ? 'true' : 'false'}
        aria-disabled={disabled ? 'true' : 'false'}
        onClick={toggle}
      >
        <View className={classNames('a2ui-check-box', checked ? 'is-checked' : '')}>
          {checked ? <Text className='a2ui-check-mark'>✓</Text> : null}
        </View>
        <Text className='a2ui-check-label'>{label}</Text>
      </View>
      {errorMessage ? <Text className='a2ui-check-error'>{errorMessage}</Text> : null}
    </View>
  )
}

export default A2uiCheckBox
