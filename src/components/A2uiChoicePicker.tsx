import React, { useState } from 'react'
import { Input, Text, View } from '@tarojs/components'
import type { A2uiA11y, A2uiCheckResult, A2uiSession } from '../types.js'
import { useA2uiMessages } from '../runtime/context.js'
import { useFieldValue } from '../runtime/use-field-value.js'
import { a11yProps, classNames, readEventValue } from '../runtime/props.js'

export interface A2uiChoiceOption {
  label?: any
  value: any
  [key: string]: any
}

export interface A2uiChoicePickerProps {
  session?: A2uiSession | null
  surfaceId?: string
  componentId?: string
  valuePath?: string | null
  label?: string
  options?: A2uiChoiceOption[]
  value?: any
  defaultValue?: string[]
  /** mutuallyExclusive | multipleSelection */
  variant?: string
  /** checkbox | chips */
  displayStyle?: string
  filterable?: boolean
  errors?: A2uiCheckResult[]
  a11y?: A2uiA11y
  className?: string
  disabled?: boolean
  onChange?: (value: string[]) => void
}

export function A2uiChoicePicker({
  session,
  surfaceId,
  valuePath,
  label = '',
  options = [],
  value,
  defaultValue = [],
  variant = 'mutuallyExclusive',
  displayStyle = 'checkbox',
  filterable = false,
  errors = [],
  a11y,
  className,
  disabled = false,
  onChange
}: A2uiChoicePickerProps) {
  const messages = useA2uiMessages()
  const [query, setQuery] = useState('')
  const field = useFieldValue<string[]>({
    session,
    surfaceId,
    valuePath,
    value: Array.isArray(value) ? value.map((item) => String(item)) : undefined,
    defaultValue: Array.isArray(defaultValue) ? defaultValue.map((item) => String(item)) : []
  })
  const selected = Array.isArray(field.current) ? field.current.map((item) => String(item)) : []
  const isMultiple = variant === 'multipleSelection'
  const isChips = displayStyle === 'chips'
  const errorMessage = errors && errors.length ? errors[0].message || '' : ''
  const normalizedOptions = (options || [])
    .filter((option) => option && option.value !== undefined && option.value !== null)
    .map((option) => ({
      label: String(option.label === null || option.label === undefined ? option.value : option.label),
      value: String(option.value)
    }))
  const keyword = query.trim().toLowerCase()
  const visibleOptions = keyword
    ? normalizedOptions.filter((option) => option.label.toLowerCase().indexOf(keyword) !== -1)
    : normalizedOptions
  const ariaLabel = (a11y && a11y.label) || label || messages.choiceAria

  function isSelected(option: { value: string }): boolean {
    return selected.indexOf(option.value) !== -1
  }

  function selectOption(option: { value: string }) {
    if (disabled) return
    let next: string[]
    if (isMultiple) {
      const current = selected.slice()
      const index = current.indexOf(option.value)
      if (index === -1) current.push(option.value)
      else current.splice(index, 1)
      next = current
    } else {
      next = [option.value]
    }
    field.write(next, onChange)
  }

  function handleQuery(event: any) {
    setQuery(readEventValue(event))
  }

  return (
    <View className={classNames('a2ui-choice', errorMessage ? 'has-error' : '', className)}>
      {label ? <Text className='a2ui-choice-label'>{label}</Text> : null}
      {filterable ? (
        <View className='a2ui-choice-search-wrap'>
          <Text className='a2ui-choice-search-icon'>⌕</Text>
          <Input
            className='a2ui-choice-search'
            value={query}
            placeholder={messages.choiceSearchPlaceholder}
            placeholderClass='a2ui-choice-placeholder'
            onInput={handleQuery}
            {...a11yProps(null, { label: messages.choiceSearchPlaceholder })}
          />
        </View>
      ) : null}
      {isChips ? (
        <View className='a2ui-choice-chips' {...a11yProps(null, { role: 'group', label: ariaLabel })}>
          {visibleOptions.map((option) => {
            const active = isSelected(option)
            return (
              <View
                key={option.value}
                className={classNames('a2ui-chip', active ? 'is-selected' : '')}
                {...a11yProps(null, { role: 'button' })}
                aria-pressed={active ? 'true' : 'false'}
                onClick={() => selectOption(option)}
              >
                <Text className='a2ui-chip-text'>{option.label}</Text>
              </View>
            )
          })}
          {visibleOptions.length === 0 ? (
            <View className='a2ui-choice-empty'>
              <Text>{messages.choiceEmpty}</Text>
            </View>
          ) : null}
        </View>
      ) : (
        <View className='a2ui-choice-list' {...a11yProps(null, { role: 'group', label: ariaLabel })}>
          {visibleOptions.map((option) => {
            const active = isSelected(option)
            return (
              <View
                key={option.value}
                className={classNames('a2ui-choice-row', active ? 'is-selected' : '')}
                {...a11yProps(null, { role: 'button' })}
                aria-pressed={active ? 'true' : 'false'}
                onClick={() => selectOption(option)}
              >
                <View
                  className={classNames('a2ui-choice-indicator', !isMultiple ? 'is-radio' : '', active ? 'is-selected' : '')}
                >
                  {active ? <Text className='a2ui-choice-tick'>{isMultiple ? '✓' : '•'}</Text> : null}
                </View>
                <Text className='a2ui-choice-row-label'>{option.label}</Text>
              </View>
            )
          })}
          {visibleOptions.length === 0 ? (
            <View className='a2ui-choice-empty'>
              <Text>{messages.choiceEmpty}</Text>
            </View>
          ) : null}
        </View>
      )}
      {errorMessage ? <Text className='a2ui-choice-error'>{errorMessage}</Text> : null}
    </View>
  )
}

export default A2uiChoicePicker
