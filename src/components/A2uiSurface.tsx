import React, { useMemo } from 'react'
import { View } from '@tarojs/components'
import { createTheme } from '../core-api.js'
import { createMessages } from '../core-api.js'
import type { A2uiSession, ThemeInput } from '../types.js'
import { A2uiMessagesContext, A2uiThemeContext } from '../runtime/context.js'
import { useSessionRevision } from '../runtime/use-session.js'
import { themeToStyleString } from '../runtime/units.js'
import { classNames } from '../runtime/props.js'
import { A2uiNode } from './A2uiNode.js'
import { A2uiSurfaceEmpty } from './A2uiLayout.js'

export interface A2uiSurfaceProps {
  session: A2uiSession
  surfaceId: string
  /** 预设名（aurora/jade/midnight）、部分 Token 对象或 { key, overrides }。 */
  theme?: ThemeInput
  className?: string
  /** 自定义空态文案；缺省使用 session.locale 对应的内置文案。 */
  emptyTitle?: string
  emptyDescription?: string
}

/**
 * 单个 A2UI Surface 的渲染入口：订阅 session、注入主题与内置文案、应用根主题 CSS 变量。
 * 主题变量以字符串 style 写到根 View，子组件通过 var(--a2ui-*) 继承，
 * 因此能在 H5 与小程序中跨层级换肤。
 */
export function A2uiSurface({
  session,
  surfaceId,
  theme,
  className,
  emptyTitle,
  emptyDescription
}: A2uiSurfaceProps) {
  const revision = useSessionRevision(session)
  const resolvedTheme = useMemo(() => createTheme(theme || {}), [theme])
  const themeStyleText = useMemo(() => themeToStyleString(resolvedTheme), [resolvedTheme])
  const messages = useMemo(() => createMessages(session && session.locale), [session])
  void revision
  const hasRoot = Boolean(
    session && typeof session.getComponent === 'function' && session.getComponent(surfaceId, 'root')
  )

  return (
    <A2uiThemeContext.Provider value={resolvedTheme}>
      <A2uiMessagesContext.Provider value={messages}>
        <View className={classNames('a2ui-surface', className)} style={themeStyleText}>
          {hasRoot ? (
            <A2uiNode
              session={session}
              surfaceId={surfaceId}
              componentId='root'
              scopePath='/'
              index={-1}
              revision={revision}
            />
          ) : (
            <A2uiSurfaceEmpty title={emptyTitle} description={emptyDescription} />
          )}
        </View>
      </A2uiMessagesContext.Provider>
    </A2uiThemeContext.Provider>
  )
}

export default A2uiSurface
