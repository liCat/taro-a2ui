/**
 * Taro 3 运行时单位适配。
 *
 * 组件样式、主题 Token、Markdown 内联样式统一使用 750 设计稿下的 `px` 数值。
 * 静态 CSS 由 Taro 构建期的 postcss-pxtransform 转换；这里的运行时函数负责
 * 转换内联 style 与 CSS 变量中的设计值，使 H5（rem）与小程序（rpx）一致。
 */
import Taro from '@tarojs/taro'
import { themeToCssVars } from '../core/theme.js'
import type { ThemeInput } from '../types.js'

export type CssStyle = Record<string, string | number | undefined | null>

/** 将 750 设计稿数值转换为当前端单位（rpx / rem / px）。 */
export function transformPx(size: number): string {
  if (!Number.isFinite(size) || size === 0) return '0'
  try {
    const api: any = Taro as any
    const fn = api.pxTransform || (api.default && api.default.pxTransform)
    if (typeof fn === 'function') {
      const output = fn.call(api, size)
      if (typeof output === 'string' && output) return output
      if (typeof output === 'number') return `${output}px`
    }
  } catch (error) {
    // 单元测试或非 Taro 环境回退为设计 px，保证渲染不中断。
  }
  return `${size}px`
}

/** 将任意 CSS 值中的设计像素长度（如 `16px 24px`、`1px solid`）转换为目标端单位。 */
export function scaleCssValue(value: unknown): string {
  const text = String(value === null || value === undefined ? '' : value)
  if (text.indexOf('px') === -1) return text
  return text.replace(/(-?(?:\d+\.?\d*|\.\d+))px\b/g, (_match, raw) => transformPx(Number(raw)))
}

/** 转换内联样式对象中的 px 设计值；仅用于组件内部生成的样式对象。 */
export function scaleStyleObject<T extends CssStyle>(style: T): T {
  const output: CssStyle = {}
  Object.keys(style || {}).forEach((key) => {
    const value = style[key]
    output[key] = typeof value === 'string' ? scaleCssValue(value) : value
  })
  return output as T
}

/** 主题 Token -> 当前端可用的 CSS 自定义属性（值已转换单位）。 */
export function themeToTaroVars(input: ThemeInput = {}): Record<string, string> {
  const vars = themeToCssVars(input)
  const output: Record<string, string> = {}
  Object.keys(vars).forEach((key) => {
    output[key] = scaleCssValue(vars[key])
  })
  return output
}

export function cssVarsToStyleString(vars: Record<string, string>): string {
  return Object.keys(vars)
    .map((key) => `${key}:${vars[key]}`)
    .join(';')
}

/**
 * 主题 Token -> 可直接传给 Taro `<View style={...}>` 的 style 字符串。
 * 宿主页面可用于同步页面背景、字体等 CSS 变量。
 */
export function themeToStyleString(input: ThemeInput = {}): string {
  return cssVarsToStyleString(themeToTaroVars(input))
}
