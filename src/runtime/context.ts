import { createContext, useContext } from 'react'
import { DEFAULT_THEME } from '../core/theme.js'
import { DEFAULT_MESSAGES } from '../core/i18n.js'
import type { A2uiMessages, A2uiTheme } from '../types.js'

/** 由 <A2uiSurface> 注入；独立使用组件时回退到默认主题。 */
export const A2uiThemeContext = createContext<A2uiTheme>(DEFAULT_THEME as A2uiTheme)

/** 由 <A2uiSurface> 按 session.locale 注入；独立使用时回退到 zh-CN。 */
export const A2uiMessagesContext = createContext<A2uiMessages>(DEFAULT_MESSAGES as A2uiMessages)

export function useA2uiTheme(): A2uiTheme {
  return useContext(A2uiThemeContext)
}

export function useA2uiMessages(): A2uiMessages {
  return useContext(A2uiMessagesContext)
}
