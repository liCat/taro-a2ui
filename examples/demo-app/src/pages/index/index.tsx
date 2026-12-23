import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import {
  A2uiSurface,
  createA2uiSession,
  createTheme,
  themeToCssVars,
  themeToStyleString
} from '@keliyxyz/taro-app-a2ui'
import type { A2uiSession } from '@keliyxyz/taro-app-a2ui'
import { createShowcaseMessages } from '../../demo/demo-data.mjs'
import { attachDemoAgent } from '../../demo/mock-agent.mjs'
import './index.css'

const THEME_OPTIONS = [
  { key: 'aurora', name: '云境蓝', caption: '清透 · 专业', colors: ['#2563eb', '#eaf1ff', '#0f172a'] },
  { key: 'jade', name: '松石青', caption: '温和 · 松弛', colors: ['#0f766e', '#e3f5f1', '#102a2a'] },
  { key: 'midnight', name: '曜石黑', caption: '沉浸 · 专注', colors: ['#8aa7ff', '#1c2a4b', '#f2f6ff'] }
]

// 圆角覆盖值同样是 750 设计稿 px，Surface 会在运行时统一转换为 rpx / rem。
const RADIUS_OPTIONS = [
  { key: 'compact', name: '紧凑', radius: { sm: '10px', md: '14px', lg: '20px', xl: '26px' } },
  { key: 'standard', name: '标准', radius: {} },
  { key: 'round', name: '圆润', radius: { sm: '18px', md: '26px', lg: '36px', xl: '46px' } }
] as Array<{ key: string; name: string; radius: Record<string, string> }>

function createDemoSession(): { session: A2uiSession; disconnect: () => void } {
  const session = createA2uiSession({ locale: 'zh-CN' })
  const disconnect = attachDemoAgent(session)
  session.ingest(createShowcaseMessages())
  return { session, disconnect: typeof disconnect === 'function' ? disconnect : () => {} }
}

export default function IndexPage() {
  const [themeKey, setThemeKey] = useState('aurora')
  const [radiusKey, setRadiusKey] = useState('standard')
  const demoRef = useRef<{ session: A2uiSession; disconnect: () => void } | null>(null)
  if (!demoRef.current) demoRef.current = createDemoSession()
  const { session, disconnect } = demoRef.current

  useEffect(() => {
    // Demo 暴露只读调试句柄，便于 H5 / 微信小程序的自动化验收与宿主集成时观察 A2UI 数据模型。
    if (typeof globalThis !== 'undefined') {
      ;(globalThis as any).__A2UI_DEMO__ = { session }
    }
    return () => {
      if (typeof disconnect === 'function') disconnect()
      session.dispose()
    }
  }, [session, disconnect])

  const activeTheme = useMemo(() => {
    const base = createTheme(themeKey)
    const option = RADIUS_OPTIONS.find((item) => item.key === radiusKey)
    return createTheme({ ...base, radius: { ...base.radius, ...(option ? option.radius : {}) } })
  }, [themeKey, radiusKey])
  const pageStyle = useMemo(() => themeToStyleString(activeTheme), [activeTheme])

  function changeTheme(key: string) {
    if (key === themeKey) return
    setThemeKey(key)
    const option = THEME_OPTIONS.find((item) => item.key === key)
    session.ingest({
      version: '1.0',
      updateDataModel: {
        surfaceId: 'showcase',
        path: '/ui/themeName',
        value: option ? option.name : key
      }
    })
  }

  function copyTokens() {
    const vars = themeToCssVars(activeTheme)
    const lines = Object.keys(vars).map((key) => `  ${key}: ${vars[key]};`)
    const cssText = `.a2ui-theme-custom {\n${lines.join('\n')}\n}`
    try {
      const result: any = Taro.setClipboardData({
        data: cssText,
        success() {
          Taro.showToast({ title: '已复制主题 CSS', icon: 'none' })
        }
      })
      if (result && typeof result.catch === 'function') result.catch(() => {})
    } catch (error) {
      // 某些宿主禁用了剪贴板能力，复制失败不影响页面演示。
    }
  }

  return (
    <View className='demo-page' style={pageStyle}>
      <View className='demo-backdrop demo-backdrop--one' />
      <View className='demo-backdrop demo-backdrop--two' />

      <View className='demo-shell'>
        <View className='demo-topbar'>
          <View className='demo-brand'>
            <View className='demo-brand-mark'>
              <View className='demo-brand-leaf demo-brand-leaf--one' />
              <View className='demo-brand-leaf demo-brand-leaf--two' />
            </View>
            <View className='demo-brand-copy'>
              <Text className='demo-brand-name'>A2UI</Text>
              <Text className='demo-brand-sub'>Taro 3 component library</Text>
            </View>
          </View>
          <View className='demo-version'>
            <View className='demo-version-dot' />
            <Text className='demo-version-text'>v0.1 · Token Ready</Text>
          </View>
        </View>

        <View className='demo-hero'>
          <Text className='demo-hero-kicker'>GENERATIVE UI · TARO 3 ECOSYSTEM</Text>
          <Text className='demo-hero-title'>为智能体而生的</Text>
          <Text className='demo-hero-title demo-hero-title--accent'>界面语言</Text>
          <Text className='demo-hero-desc'>
            声明式消息驱动，Taro 3 React 原生渲染。清晰、克制、值得信任的界面表达，在 H5 与微信小程序中同样精致。
          </Text>
          <View className='demo-platforms'>
            <View className='demo-platform-pill'>
              <View className='demo-platform-dot' />
              <Text className='demo-platform-text'>Taro 3 · React</Text>
            </View>
            <View className='demo-platform-pill'>
              <View className='demo-platform-dot demo-platform-dot--soft' />
              <Text className='demo-platform-text'>微信小程序</Text>
            </View>
            <View className='demo-platform-pill'>
              <View className='demo-platform-dot demo-platform-dot--line' />
              <Text className='demo-platform-text'>H5</Text>
            </View>
          </View>
        </View>

        <View className='demo-theme-panel'>
          <View className='demo-theme-head'>
            <View>
              <Text className='demo-theme-title'>Theme Tokens</Text>
              <Text className='demo-theme-sub'>实时切换 · 组件同步响应</Text>
            </View>
            <View className='demo-theme-chip'>
              <Text className='demo-theme-chip-text'>--a2ui-*</Text>
            </View>
          </View>
          <View className='demo-theme-options'>
            {THEME_OPTIONS.map((option, index) => (
              <View
                key={option.key}
                className={
                  'demo-theme-option' +
                  (themeKey === option.key ? ' is-active' : '') +
                  (index === THEME_OPTIONS.length - 1 ? ' is-last' : '')
                }
                data-theme-key={option.key}
                hoverClass='demo-theme-option--pressed'
                hoverStayTime={60}
                onClick={() => changeTheme(option.key)}
              >
                <View
                  className='demo-theme-swatch'
                  style={{ background: 'linear-gradient(135deg, ' + option.colors[0] + ', ' + option.colors[1] + ')' }}
                >
                  <View className='demo-theme-swatch-core' style={{ background: option.colors[2] }} />
                </View>
                <View className='demo-theme-copy'>
                  <Text className='demo-theme-name'>{option.name}</Text>
                  <Text className='demo-theme-caption'>{option.caption}</Text>
                </View>
              </View>
            ))}
          </View>
          <View className='demo-theme-tools'>
            <View className='demo-theme-radius'>
              <Text className='demo-theme-tools-label'>圆角</Text>
              {RADIUS_OPTIONS.map((option) => (
                <View
                  key={option.key}
                  className={'demo-radius-chip' + (radiusKey === option.key ? ' is-active' : '')}
                  data-radius-key={option.key}
                  onClick={() => setRadiusKey(option.key)}
                >
                  <Text className='demo-radius-chip-text'>{option.name}</Text>
                </View>
              ))}
            </View>
            <View className='demo-copy-tokens' role='button' aria-label='复制当前主题 CSS 变量' onClick={copyTokens}>
              <Text className='demo-copy-tokens-text'>复制 CSS</Text>
            </View>
          </View>
        </View>

        <View className='demo-surface-wrap'>
          <A2uiSurface session={session} surfaceId='showcase' theme={activeTheme} />
        </View>

        <View className='demo-footer'>
          <View className='demo-footer-line' />
          <Text className='demo-footer-text'>@keliyxyz/taro-app-a2ui · A2UI v1.0 · Taro 3 React · 由消息实时驱动</Text>
        </View>
      </View>
    </View>
  )
}
