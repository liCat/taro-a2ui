// Vitest 用的 @tarojs/components 替身：把 Taro 组件映射为可查询、可交互的 DOM 元素，
// 并将 Taro 的 { detail: { value } } 事件形态转换为原生事件回调。
import React from 'react'

export function parseStyle(style: any): any {
  if (!style || typeof style !== 'string') return style
  const output: Record<string, string> = {}
  style.split(';').forEach((declaration) => {
    const index = declaration.indexOf(':')
    if (index <= 0) return
    const key = declaration.slice(0, index).trim()
    const value = declaration.slice(index + 1).trim()
    if (!key || !value) return
    if (key.startsWith('--')) {
      output[key] = value
      return
    }
    const camel = key.replace(/^-webkit-/, 'Webkit').replace(/^-moz-/, 'Moz').replace(/-([a-z])/g, (_m, c) => c.toUpperCase())
    output[camel] = value
  })
  return output
}

export function View({ hoverClass, hoverStayTime, children, style, ...rest }: any) {
  return (
    <div {...rest} style={parseStyle(style)}>
      {children}
    </div>
  )
}

export function Text({ children, style, ...rest }: any) {
  return (
    <span {...rest} style={parseStyle(style)}>
      {children}
    </span>
  )
}

export function Image({ src, mode, onError, className, ...rest }: any) {
  return (
    <img
      className={className}
      src={src}
      data-mode={mode}
      onError={onError}
      aria-label={rest['aria-label']}
      aria-hidden={rest['aria-hidden']}
    />
  )
}

export function Video({ src, poster, onError, className, controls, objectFit, showCenterPlayBtn, enableProgressGesture, ...rest }: any) {
  return (
    <video
      className={className}
      src={src}
      poster={poster}
      controls={controls}
      data-object-fit={objectFit}
      onError={onError}
      aria-label={rest['aria-label']}
    />
  )
}

export function Input({ value, onInput, onFocus, onBlur, password, type, placeholder, placeholderClass, maxlength, ...rest }: any) {
  return (
    <input
      className={rest.className}
      type={password ? 'password' : type || 'text'}
      value={value === undefined || value === null ? '' : value}
      placeholder={placeholder}
      maxLength={maxlength}
      disabled={rest.disabled}
      aria-label={rest['aria-label']}
      aria-hidden={rest['aria-hidden']}
      onChange={(event) => {
        if (onInput) onInput({ detail: { value: event.target.value }, target: { value: event.target.value } })
      }}
      onFocus={(event) => {
        if (onFocus) onFocus({ detail: {}, type: 'focus' })
      }}
      onBlur={(event) => {
        if (onBlur) onBlur({ detail: {}, type: 'blur' })
      }}
    />
  )
}

export function Textarea({ value, onInput, onFocus, onBlur, placeholder, placeholderClass, maxlength, autoHeight, ...rest }: any) {
  return (
    <textarea
      className={rest.className}
      value={value === undefined || value === null ? '' : value}
      placeholder={placeholder}
      maxLength={maxlength}
      disabled={rest.disabled}
      aria-label={rest['aria-label']}
      onChange={(event) => {
        if (onInput) onInput({ detail: { value: event.target.value }, target: { value: event.target.value } })
      }}
      onFocus={() => {
        if (onFocus) onFocus({ detail: {}, type: 'focus' })
      }}
      onBlur={() => {
        if (onBlur) onBlur({ detail: {}, type: 'blur' })
      }}
    />
  )
}

export function Slider({ value, min, max, step, disabled, onChanging, onChange, activeColor, backgroundColor, blockColor, blockSize, className, ...rest }: any) {
  return (
    <input
      className={className}
      data-taro='slider'
      type='range'
      value={value}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      aria-label={rest['aria-label']}
      onChange={(event) => {
        if (onChange) onChange({ detail: { value: event.target.value } })
      }}
      onInput={(event) => {
        if (onChanging) onChanging({ detail: { value: event.target.value } })
      }}
    />
  )
}

export function Picker({ mode, value, start, end, onChange, children, className, ...rest }: any) {
  return (
    <div className={className} data-taro='picker' data-mode={mode} data-value={value} data-start={start} data-end={end}>
      {children}
      {mode === 'date' ? (
        <input
          type='date'
          aria-label={`mock-${mode}-picker`}
          value={value || ''}
          onChange={(event) => {
            if (onChange) onChange({ detail: { value: event.target.value } })
          }}
        />
      ) : null}
      {mode === 'time' ? (
        <input
          type='time'
          aria-label={`mock-${mode}-picker`}
          value={value || ''}
          onChange={(event) => {
            if (onChange) onChange({ detail: { value: event.target.value } })
          }}
        />
      ) : null}
    </div>
  )
}
