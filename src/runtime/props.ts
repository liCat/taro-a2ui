import type { A2uiA11y } from '../types.js'

/**
 * 将 A2UI 的 @accessibility 映射为可透传到 Taro View/Text 的 aria 属性。
 * H5 端作为标准 ARIA 属性输出；小程序端由 Taro 运行时写入同名属性。
 */
export function a11yProps(
  a11y?: A2uiA11y | null,
  defaults: { role?: string; label?: string; hidden?: boolean; live?: boolean } = {}
): Record<string, any> {
  const output: Record<string, any> = {}
  const label = a11y && a11y.label !== undefined && a11y.label !== null && a11y.label !== '' ? String(a11y.label) : defaults.label
  const hidden = a11y && a11y.hidden !== undefined ? Boolean(a11y.hidden) : Boolean(defaults.hidden)
  const live = a11y && a11y.live ? String(a11y.live) : defaults.live ? 'polite' : ''
  if (defaults.role) output.role = defaults.role
  if (label) output['aria-label'] = label
  if (hidden) output['aria-hidden'] = 'true'
  if (live) output['aria-live'] = live
  return output
}

export function classNames(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ')
}

export function readEventValue(event: any, fallback = ''): string {
  if (event && event.detail && event.detail.value !== undefined && event.detail.value !== null) {
    return String(event.detail.value)
  }
  if (event && event.target && event.target.value !== undefined && event.target.value !== null) {
    return String(event.target.value)
  }
  return fallback
}
