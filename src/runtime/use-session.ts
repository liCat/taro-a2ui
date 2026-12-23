import { useEffect, useState } from 'react'
import type { A2uiSession } from '../types.js'

/**
 * 订阅 A2uiSession 的外部 store 变更并返回当前 revision。
 * 使用函数组件局部状态触发重渲染，兼容 React 17/18 与 Taro 3 各端运行时。
 */
export function useSessionRevision(session: A2uiSession | null | undefined): number {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!session || typeof session.subscribe !== 'function') return undefined
    let active = true
    let notified = false
    const unsubscribe = session.subscribe(() => {
      if (!active) return
      notified = true
      setTick((tick) => tick + 1)
    })
    // 补偿 render 与 effect 订阅之间可能发生的同步更新。
    if (!notified) setTick((tick) => tick + 1)
    return () => {
      active = false
      if (typeof unsubscribe === 'function') unsubscribe()
    }
  }, [session])
  return session && typeof session.revision === 'number' ? session.revision : 0
}
