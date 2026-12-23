import { useState } from 'react'
import type { A2uiSession, JsonValue } from '../types.js'

export interface UseFieldValueOptions<T> {
  session?: A2uiSession | null
  surfaceId?: string
  valuePath?: string | null
  /** 绑定到协议数据模型时由 session 解析出的当前值；独立使用时为受控值。 */
  value?: T
  defaultValue: T
}

export interface FieldValueController<T> {
  current: T
  isBound: boolean
  isControlled: boolean
  write: (next: T, onChange?: (value: T) => void) => void
}

/**
 * 统一协议绑定值与非受控/受控独立使用：
 * - 传入 session + surfaceId + valuePath：写回 A2UI 数据模型，由 session 订阅驱动刷新；
 * - 只传入 value：标准受控组件；
 * - 都不传：组件内部维护状态，并照常触发 onChange。
 */
export function useFieldValue<T>(options: UseFieldValueOptions<T>): FieldValueController<T> {
  const { session, surfaceId, valuePath, value, defaultValue } = options
  const [internal, setInternal] = useState<T>(defaultValue)
  const isBound = Boolean(session && surfaceId && valuePath)
  const isControlled = value !== undefined
  const current = isBound || isControlled ? (value === undefined ? defaultValue : (value as T)) : internal

  function write(next: T, onChange?: (nextValue: T) => void): void {
    if (isBound && session && surfaceId && valuePath) {
      session.writeValue(surfaceId, valuePath, next as unknown as JsonValue)
    }
    if (!isControlled && !isBound) setInternal(next)
    if (typeof onChange === 'function') onChange(next)
  }

  return { current, isBound, isControlled, write }
}
