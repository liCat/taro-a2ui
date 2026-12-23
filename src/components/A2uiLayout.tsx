import React from 'react'
import { Text, View } from '@tarojs/components'
import type { A2uiA11y } from '../types.js'
import { a11yProps, classNames } from '../runtime/props.js'
import { useA2uiMessages } from '../runtime/context.js'
import { A2uiIcon } from './A2uiIcon.js'

const JUSTIFY_MAP: Record<string, string> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  spaceAround: 'space-around',
  spaceBetween: 'space-between',
  spaceEvenly: 'space-evenly',
  stretch: 'stretch'
}
const ALIGN_MAP: Record<string, string> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch'
}

export interface A2uiRowProps {
  justify?: string
  align?: string
  componentId?: string
  a11y?: A2uiA11y
  className?: string
  children?: React.ReactNode
}

export function A2uiRow({ justify = 'start', align = 'stretch', a11y, className, children }: A2uiRowProps) {
  const rowStyle = {
    justifyContent: JUSTIFY_MAP[justify] || 'flex-start',
    alignItems: ALIGN_MAP[align] || 'stretch'
  }
  return (
    <View className={classNames('a2ui-row', className)} style={rowStyle as any} {...a11yProps(a11y)}>
      {children}
    </View>
  )
}

export interface A2uiColumnProps {
  justify?: string
  align?: string
  componentId?: string
  a11y?: A2uiA11y
  className?: string
  children?: React.ReactNode
}

export function A2uiColumn({ justify = 'start', align = 'stretch', a11y, className, children }: A2uiColumnProps) {
  const columnStyle = {
    justifyContent: JUSTIFY_MAP[justify] || 'flex-start',
    alignItems: ALIGN_MAP[align] || 'stretch'
  }
  return (
    <View className={classNames('a2ui-column', className)} style={columnStyle as any} {...a11yProps(a11y)}>
      {children}
    </View>
  )
}

export interface A2uiListProps {
  direction?: string
  align?: string
  componentId?: string
  a11y?: A2uiA11y
  className?: string
  children?: React.ReactNode
}

export function A2uiList({ direction = 'vertical', align = 'stretch', a11y, className, children }: A2uiListProps) {
  const isHorizontal = direction === 'horizontal'
  const listStyle = { alignItems: ALIGN_MAP[align] || 'stretch' }
  return (
    <View
      className={classNames('a2ui-list', isHorizontal ? 'a2ui-list--horizontal' : 'a2ui-list--vertical', className)}
      style={listStyle as any}
      {...a11yProps(a11y)}
    >
      {children}
    </View>
  )
}

export interface A2uiCardProps {
  componentId?: string
  a11y?: A2uiA11y
  className?: string
  children?: React.ReactNode
}

export function A2uiCard({ a11y, className, children }: A2uiCardProps) {
  return (
    <View className={classNames('a2ui-card', className)} {...a11yProps(a11y)}>
      <View className='a2ui-card-highlight' />
      {children}
    </View>
  )
}

export interface A2uiDividerProps {
  axis?: string
  a11y?: A2uiA11y
  className?: string
}

export function A2uiDivider({ axis = 'horizontal', className }: A2uiDividerProps) {
  const isVertical = axis === 'vertical'
  return (
    <View
      className={classNames('a2ui-divider', isVertical ? 'a2ui-divider--vertical' : 'a2ui-divider--horizontal', className)}
      {...a11yProps(null, { role: 'separator', hidden: true })}
    />
  )
}

export interface A2uiButtonProps {
  childId?: string | null
  label?: React.ReactNode
  iconName?: string | { svgPath?: string; color?: string; [key: string]: any } | null
  variant?: string
  disabled?: boolean
  loading?: boolean
  componentId?: string
  a11y?: A2uiA11y
  className?: string
  children?: React.ReactNode
  onAction?: () => void
}

export function A2uiButton({
  label = '',
  iconName = null,
  variant = 'default',
  disabled = false,
  loading = false,
  a11y,
  className,
  children,
  onAction
}: A2uiButtonProps) {
  const blocked = disabled || loading
  const ariaLabel = (a11y && a11y.label) || (typeof label === 'string' && label) || undefined
  const iconColor = variant === 'primary' ? 'onPrimary' : 'primary'
  const hoverClass = blocked ? 'none' : 'a2ui-button--pressed'
  const hasLabel = label !== undefined && label !== null && label !== ''

  function handleClick() {
    if (blocked) return
    if (typeof onAction === 'function') onAction()
  }

  return (
    <View
      className={classNames('a2ui-button', `a2ui-button--${variant || 'default'}`, blocked ? 'is-disabled' : '', className)}
      hoverClass={hoverClass}
      hoverStayTime={80}
      onClick={handleClick}
      {...a11yProps(a11y, { role: 'button', label: typeof ariaLabel === 'string' ? ariaLabel : undefined })}
      aria-disabled={blocked ? 'true' : 'false'}
    >
      {loading ? (
        <View className='a2ui-button-spinner' />
      ) : iconName ? (
        <A2uiIcon name={iconName} size={34} color={iconColor} />
      ) : null}
      {hasLabel ? (
        <Text className='a2ui-button-label'>{label}</Text>
      ) : !iconName && !loading ? (
        children
      ) : null}
    </View>
  )
}

export interface A2uiEmptyProps {
  title?: string
  description?: string
}

/** Surface 无根节点时的空态。 */
export function A2uiSurfaceEmpty({ title, description }: A2uiEmptyProps) {
  const messages = useA2uiMessages()
  return (
    <View className='a2ui-surface-empty'>
      <View className='a2ui-surface-empty-art'>
        <View className='a2ui-surface-empty-dot' />
        <View className='a2ui-surface-empty-bar a2ui-surface-empty-bar--long' />
        <View className='a2ui-surface-empty-bar a2ui-surface-empty-bar--short' />
      </View>
      <Text className='a2ui-surface-empty-title'>{title || messages.surfaceEmptyTitle}</Text>
      <Text className='a2ui-surface-empty-desc'>{description || messages.surfaceEmptyDescription}</Text>
    </View>
  )
}
