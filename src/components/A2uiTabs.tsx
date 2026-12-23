import React, { useState } from 'react'
import { Text, View } from '@tarojs/components'
import type { A2uiA11y } from '../types.js'
import { a11yProps, classNames } from '../runtime/props.js'

export interface A2uiTabItem {
  title?: React.ReactNode
  child?: string
  [key: string]: any
}

export interface A2uiTabsProps {
  tabs?: A2uiTabItem[]
  /** 受控激活项；不传时组件内部维护状态（初始为 defaultActiveIndex）。 */
  activeIndex?: number
  defaultActiveIndex?: number
  componentId?: string
  a11y?: A2uiA11y
  className?: string
  children?: React.ReactNode
  onChange?: (index: number) => void
}

export function A2uiTabs({
  tabs = [],
  activeIndex,
  defaultActiveIndex = 0,
  a11y,
  className,
  children,
  onChange
}: A2uiTabsProps) {
  const [innerActive, setInnerActive] = useState<number>(defaultActiveIndex)
  const isControlled = activeIndex !== undefined
  const rawActive = isControlled ? Number(activeIndex) || 0 : innerActive
  const safeActive = Math.min(Math.max(rawActive, 0), Math.max(0, tabs.length - 1))

  function selectTab(index: number) {
    if (index === safeActive) return
    if (!isControlled) setInnerActive(index)
    if (typeof onChange === 'function') onChange(index)
  }

  return (
    <View className={classNames('a2ui-tabs', className)} {...a11yProps(a11y)}>
      <View className='a2ui-tabs-bar' role='tablist'>
        {tabs.map((tab, index) => {
          const active = index === safeActive
          return (
            <View
              key={index}
              className={classNames('a2ui-tab', active ? 'is-active' : '')}
              role='tab'
              aria-selected={active ? 'true' : 'false'}
              onClick={() => selectTab(index)}
            >
              <Text className='a2ui-tab-text'>{tab.title}</Text>
            </View>
          )
        })}
      </View>
      <View className='a2ui-tabs-content'>{children}</View>
    </View>
  )
}

export default A2uiTabs
