import React from 'react'
import { Text, View } from '@tarojs/components'
import { renderMarkdownBlocks } from '../core/markdown.js'
import { useA2uiTheme } from '../runtime/context.js'
import { scaleStyleObject } from '../runtime/units.js'
import { a11yProps, classNames } from '../runtime/props.js'
import type { A2uiA11y } from '../types.js'

export interface A2uiTextProps {
  text?: string | number | null
  variant?: string
  weight?: string | number | null
  componentId?: string
  a11y?: A2uiA11y
  className?: string
}

/**
 * A2UI Text：将安全 Markdown 子集渲染为纯文本分段（无 HTML 注入）。
 * 所有样式值来自主题 Token 或 Markdown 解析结果，并经运行时单位转换。
 */
export function A2uiText({ text = '', variant = 'body', a11y, className }: A2uiTextProps) {
  const theme = useA2uiTheme()
  const blocks = renderMarkdownBlocks(String(text === null || text === undefined ? '' : text), theme, variant)
  const ariaLabel = a11y && a11y.label ? a11y.label : undefined
  const ariaHidden = a11y && a11y.hidden ? 'true' : undefined
  const live = a11y && a11y.live ? a11y.live : undefined

  return (
    <View
      className={classNames('a2ui-text', `a2ui-text--${variant}`, className)}
      aria-label={ariaLabel}
      aria-hidden={ariaHidden}
      aria-live={live}
    >
      {blocks.map((block, blockIndex) => {
        const blockStyle: Record<string, any> = block.style
        const style = scaleStyleObject({
          ...blockStyle,
          marginBottom:
            blockIndex < blocks.length - 1 ? blockStyle.marginBottom || theme.spacing.sm : blockStyle.marginBottom
        })
        if (block.kind === 'divider') {
          return <View key={blockIndex} className='a2ui-text-rule' style={style as any} />
        }
        return (
          <Text key={blockIndex} className='a2ui-text-line' style={style as any}>
            {block.segments.map((segment, segmentIndex) => (
              <Text key={segmentIndex} style={scaleStyleObject(segment.style) as any}>
                {segment.text}
              </Text>
            ))}
          </Text>
        )
      })}
    </View>
  )
}

export default A2uiText
