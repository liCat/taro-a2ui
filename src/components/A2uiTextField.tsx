import React, { useState } from 'react'
import { Input, Text, Textarea, View } from '@tarojs/components'
import type { A2uiA11y, A2uiCheckResult, A2uiSession } from '../types.js'
import { useA2uiMessages } from '../runtime/context.js'
import { useFieldValue } from '../runtime/use-field-value.js'
import { a11yProps, classNames, readEventValue } from '../runtime/props.js'

export interface A2uiTextFieldProps {
  session?: A2uiSession | null
  surfaceId?: string
  componentId?: string
  valuePath?: string | null
  label?: string
  value?: string | number | null
  defaultValue?: string | number
  placeholder?: string
  /** shortText | longText | obscured | number */
  variant?: string
  errors?: A2uiCheckResult[]
  a11y?: A2uiA11y
  className?: string
  disabled?: boolean
  onChange?: (value: string) => void
  onFocus?: (event: any) => void
  onBlur?: (event: any) => void
}

export function A2uiTextField({
  session,
  surfaceId,
  valuePath,
  label = '',
  value,
  defaultValue = '',
  placeholder = '',
  variant = 'shortText',
  errors = [],
  a11y,
  className,
  disabled = false,
  onChange,
  onFocus,
  onBlur
}: A2uiTextFieldProps) {
  const messages = useA2uiMessages()
  const [focused, setFocused] = useState(false)
  const [touched, setTouched] = useState(false)
  const valueProp = value === undefined || value === null ? undefined : String(value)
  const field = useFieldValue<string>({
    session,
    surfaceId,
    valuePath,
    value: valueProp,
    defaultValue: String(defaultValue === undefined || defaultValue === null ? '' : defaultValue)
  })
  const displayValue = field.current === undefined || field.current === null ? '' : String(field.current)
  const isLongText = variant === 'longText'
  const isObscured = variant === 'obscured'
  const isNumber = variant === 'number'
  const inputType = isNumber ? 'number' : 'text'
  const errorMessage = !touched || !errors || !errors.length ? '' : errors[0].message || messages.textFieldDefaultError
  const ariaLabel = (a11y && a11y.label) || label || placeholder || messages.textFieldAria
  const ariaAttrs = a11yProps(null, { label: ariaLabel })

  function handleInput(event: any) {
    const next = readEventValue(event)
    setTouched(true)
    field.write(next, onChange)
  }
  function handleFocus(event: any) {
    setFocused(true)
    if (typeof onFocus === 'function') onFocus(event)
  }
  function handleBlur(event: any) {
    setFocused(false)
    setTouched(true)
    if (typeof onBlur === 'function') onBlur(event)
  }

  return (
    <View className={classNames('a2ui-field', focused ? 'is-focused' : '', errorMessage ? 'has-error' : '', className)}>
      {label ? <Text className='a2ui-field-label'>{label}</Text> : null}
      <View className='a2ui-field-control'>
        {isLongText ? (
          <Textarea
            className='a2ui-field-textarea'
            value={displayValue}
            placeholder={placeholder}
            placeholderClass='a2ui-field-placeholder'
            maxlength={2000}
            autoHeight
            disabled={disabled}
            onInput={handleInput}
            onFocus={handleFocus}
            onBlur={handleBlur}
            {...ariaAttrs}
          />
        ) : (
          <Input
            className='a2ui-field-input'
            value={displayValue}
            type={inputType}
            password={isObscured}
            placeholder={placeholder}
            placeholderClass='a2ui-field-placeholder'
            maxlength={500}
            disabled={disabled}
            onInput={handleInput}
            onFocus={handleFocus}
            onBlur={handleBlur}
            {...ariaAttrs}
          />
        )}
      </View>
      {errorMessage ? (
        <View className='a2ui-field-error-row'>
          <View className='a2ui-field-error-dot' />
          <Text className='a2ui-field-error'>{errorMessage}</Text>
        </View>
      ) : null}
    </View>
  )
}

export default A2uiTextField
