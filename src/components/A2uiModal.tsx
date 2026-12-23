import React, { useState } from 'react'
import { Text, View } from '@tarojs/components'
import type { A2uiA11y } from '../types.js'
import { useA2uiMessages } from '../runtime/context.js'
import { a11yProps, classNames } from '../runtime/props.js'

export interface A2uiModalProps {
  /** 受控打开状态；不传时使用 defaultOpen 并由内部状态管理。 */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  onOpen?: () => void
  onClose?: () => void
  /** 触发区域内容（A2UI 的 trigger 子节点）。 */
  trigger?: React.ReactNode
  /** 弹层内容（A2UI 的 content 子节点）。 */
  children?: React.ReactNode
  componentId?: string
  a11y?: A2uiA11y
  className?: string
}

/**
 * 底部弹层。默认通过普通 View 覆盖层 + fixed 定位实现，不依赖宿主选择原生弹窗组件，
 * 因此在 H5 与小程序内都能随 Surface 的主题 Token 自动换肤。
 */
export function A2uiModal({
  open,
  defaultOpen = false,
  onOpenChange,
  onOpen,
  onClose,
  trigger,
  children,
  a11y,
  className
}: A2uiModalProps) {
  const messages = useA2uiMessages()
  const [innerOpen, setInnerOpen] = useState(Boolean(defaultOpen))
  const isControlled = open !== undefined
  const isOpen = isControlled ? Boolean(open) : innerOpen
  const ariaLabel = (a11y && a11y.label) || messages.modalAria

  function update(next: boolean) {
    if (!isControlled) setInnerOpen(next)
    if (next) {
      if (typeof onOpen === 'function') onOpen()
    } else if (typeof onClose === 'function') onClose()
    if (typeof onOpenChange === 'function') onOpenChange(next)
  }

  function stop(event: any) {
    if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
  }

  return (
    <View className={classNames('a2ui-modal-root', className)}>
      <View className='a2ui-modal-trigger' onClick={() => update(true)}>
        {trigger}
      </View>
      {isOpen ? (
        <View className='a2ui-modal-overlay' onClick={() => update(false)}>
          <View
            className='a2ui-modal-sheet'
            onClick={stop}
            {...a11yProps(null, { role: 'dialog', label: ariaLabel })}
            aria-modal='true'
          >
            <View className='a2ui-modal-handle-row'>
              <View className='a2ui-modal-handle' />
              <Text className='a2ui-modal-eyebrow'>A2UI</Text>
            </View>
            <View
              className='a2ui-modal-close'
              {...a11yProps(null, { role: 'button', label: messages.modalClose })}
              onClick={(event) => {
                stop(event)
                update(false)
              }}
            >
              <Text className='a2ui-modal-close-text'>×</Text>
            </View>
            <View className='a2ui-modal-body'>{children}</View>
          </View>
        </View>
      ) : null}
    </View>
  )
}

export default A2uiModal
