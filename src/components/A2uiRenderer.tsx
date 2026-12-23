import React from 'react'
import { View } from '@tarojs/components'
import type { A2uiSession, ThemeInput } from '../types.js'
import { useSessionRevision } from '../runtime/use-session.js'
import { classNames } from '../runtime/props.js'
import { A2uiSurface } from './A2uiSurface.js'

export interface A2uiRendererProps {
  session: A2uiSession
  theme?: ThemeInput
  className?: string
}

/** 渲染 session 中当前存在的全部 Surface（按创建顺序）。 */
export function A2uiRenderer({ session, theme = '', className }: A2uiRendererProps) {
  const revision = useSessionRevision(session)
  void revision
  const surfaceIds = session && typeof session.getSurfaceIds === 'function' ? session.getSurfaceIds() : []
  return (
    <View className={classNames('a2ui-renderer', className)}>
      {surfaceIds.map((id) => (
        <A2uiSurface key={id} session={session} surfaceId={id} theme={theme} />
      ))}
    </View>
  )
}

export default A2uiRenderer
