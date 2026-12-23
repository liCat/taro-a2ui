import React from 'react'
import { Text, View } from '@tarojs/components'
import { ICON_BODIES, buildIconDataUri } from '../core/icons.js'
import { useA2uiTheme } from '../runtime/context.js'
import { transformPx, scaleCssValue } from '../runtime/units.js'
import { a11yProps, classNames } from '../runtime/props.js'
import type { A2uiA11y } from '../types.js'

export type A2uiIconName = string | { svgPath?: string; color?: string; [key: string]: any }

export interface A2uiIconProps {
  name?: A2uiIconName | null
  /** 750 设计稿数值（如 40）或带单位字符串（如 '40px'）。缺省使用主题 size.iconMd。 */
  size?: string | number | null
  color?: string
  a11y?: A2uiA11y
  className?: string
}

const ALLOWED_COLOR_TOKENS = new Set(['primary', 'text', 'textSecondary', 'success', 'warning', 'danger', 'muted', 'onPrimary'])
const SVG_PATH_PATTERN = /^[0-9A-Za-z\s,.\-+#%()]+$/

/**
 * 图标使用内联 data-URI SVG + CSS mask 着色，兼容 Taro H5 与小程序。
 * style 以字符串形式传入，避免小程序编译阶段改写 `-webkit-mask-*` 前缀属性。
 */
export function A2uiIcon({ name = '', size = '', color = '', a11y, className }: A2uiIconProps) {
  const theme = useA2uiTheme()
  let iconBody = ''
  if (name && typeof name === 'object') {
    const svgPath = name.svgPath
    if (typeof svgPath === 'string' && svgPath.length <= 8000 && SVG_PATH_PATTERN.test(svgPath)) {
      iconBody =
        '<path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="' +
        svgPath +
        '"/>'
    }
  } else if (typeof name === 'string') {
    iconBody = (ICON_BODIES as Record<string, string>)[name] || ''
  }

  let resolvedSize: string
  if (size === '' || size === null || size === undefined) {
    resolvedSize = `var(--a2ui-size-icon-md, ${scaleCssValue(theme.size.iconMd || '40px')})`
  } else if (typeof size === 'number') {
    resolvedSize = transformPx(size)
  } else {
    resolvedSize = /^\d+(\.\d+)?$/.test(String(size)) ? transformPx(Number(size)) : scaleCssValue(size)
  }

  const key = color || (name && typeof name === 'object' ? name.color : '') || 'primary'
  let resolvedColor: string
  if (ALLOWED_COLOR_TOKENS.has(key)) {
    if (key === 'muted') resolvedColor = 'var(--a2ui-color-text-muted, #94a3b8)'
    else if (key === 'onPrimary') resolvedColor = 'var(--a2ui-color-on-primary, #ffffff)'
    else {
      const cssKey = key.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)
      resolvedColor = `var(--a2ui-color-${cssKey}, var(--a2ui-color-primary, #2563eb))`
    }
  } else if (String(key).startsWith('var(--a2ui-')) {
    resolvedColor = String(key)
  } else {
    resolvedColor = 'var(--a2ui-color-primary, #2563eb)'
  }

  let iconStyle = ''
  if (iconBody) {
    const uri = buildIconDataUri(iconBody)
    iconStyle =
      `width:${resolvedSize};height:${resolvedSize};` +
      `background-color:${resolvedColor};` +
      `-webkit-mask-image:url("${uri}");mask-image:url("${uri}");` +
      '-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;' +
      '-webkit-mask-position:center;mask-position:center;' +
      '-webkit-mask-size:contain;mask-size:contain;'
  }

  const ariaLabel = a11y && a11y.label ? String(a11y.label) : undefined
  const ariaHidden = a11y && a11y.hidden ? 'true' : ariaLabel ? undefined : 'true'
  const fallbackGlyph = typeof name === 'string' && name ? name.slice(0, 1).toUpperCase() : '•'

  return (
    <View className={classNames('a2ui-icon-wrap', className)} {...a11yProps(null, { hidden: false })} aria-hidden='false'>
      {iconBody ? (
        <View
          className='a2ui-icon'
          style={iconStyle}
          role='img'
          aria-label={ariaLabel}
          aria-hidden={ariaHidden}
        />
      ) : (
        <Text
          className='a2ui-icon-fallback'
          style={{
            width: resolvedSize,
            height: resolvedSize,
            lineHeight: resolvedSize,
            fontSize: `calc(${resolvedSize} * 0.48)`,
            color: resolvedColor
          }}
          aria-label={ariaLabel}
          aria-hidden={ariaHidden}
        >
          {fallbackGlyph}
        </Text>
      )}
    </View>
  )
}

export default A2uiIcon
