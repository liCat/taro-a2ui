/**
 * Safe, mini-program-friendly Markdown subset renderer.
 * Produces plain text segments with inline style objects, so the renderer can
 * use <view>/<text> and never injects raw HTML into rich-text or the DOM.
 */

function inlineSegments(text, theme, baseStyle = {}) {
  const source = String(text == null ? '' : text)
  const segments = []
  const pattern = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g
  let lastIndex = 0
  let match
  while ((match = pattern.exec(source))) {
    if (match.index > lastIndex) {
      segments.push({ text: source.slice(lastIndex, match.index), style: { ...baseStyle } })
    }
    const token = match[0]
    if (token.startsWith('**')) {
      segments.push({
        text: token.slice(2, -2),
        style: { ...baseStyle, fontWeight: theme.typography.weightSemibold }
      })
    } else if (token.startsWith('`')) {
      segments.push({
        text: token.slice(1, -1),
        style: {
          ...baseStyle,
          fontFamily: theme.typography.monoFamily,
          backgroundColor: theme.color.surfaceStrong,
          color: theme.color.primary,
          padding: '2px 8px',
          borderRadius: theme.radius.xs
        }
      })
    } else {
      segments.push({
        text: token.slice(1, -1),
        style: { ...baseStyle, fontStyle: 'italic', color: theme.color.textSecondary }
      })
    }
    lastIndex = pattern.lastIndex
  }
  if (lastIndex < source.length) {
    segments.push({ text: source.slice(lastIndex), style: { ...baseStyle } })
  }
  if (!segments.length) segments.push({ text: '', style: { ...baseStyle } })
  return segments
}

const INLINE_STYLE_KEYS = [
  'color',
  'fontSize',
  'lineHeight',
  'fontWeight',
  'fontFamily',
  'fontStyle',
  'whiteSpace',
  'letterSpacing',
  'textDecoration'
]

function textOnlyStyle(style) {
  const result = {}
  INLINE_STYLE_KEYS.forEach((key) => {
    if (style[key] !== undefined) result[key] = style[key]
  })
  return result
}

function block(kind, text, theme, style = {}) {
  const baseStyle = {
    color: theme.color.text,
    fontSize: theme.typography.sizeMd,
    lineHeight: theme.typography.lineRelaxed,
    fontWeight: theme.typography.weightRegular,
    whiteSpace: 'pre-wrap',
    ...style
  }
  return {
    kind,
    style: baseStyle,
    segments: inlineSegments(text, theme, textOnlyStyle(baseStyle))
  }
}

export function renderMarkdownBlocks(input, inputTheme, variant = 'body') {
  const theme = inputTheme
  const isCaption = variant === 'caption'
  const bodySize = isCaption ? theme.typography.sizeSm : theme.typography.sizeMd
  const bodyColor = isCaption ? theme.color.textSecondary : theme.color.text
  const bodyLineHeight = isCaption ? theme.typography.lineNormal : theme.typography.lineRelaxed
  const paragraphStyle = {
    color: bodyColor,
    fontSize: bodySize,
    lineHeight: bodyLineHeight,
    fontWeight: theme.typography.weightRegular
  }
  const source = String(input == null ? '' : input).replace(/\r\n?/g, '\n')
  const lines = source.split('\n')
  const blocks = []
  let paragraphLines = []
  let paragraphKind = 'paragraph'
  let quoteLines = []
  let inCode = false
  let codeLines = []

  const flushParagraph = () => {
    if (!paragraphLines.length) return
    const text = paragraphLines.join('\n')
    if (paragraphKind === 'quote') {
      blocks.push(
        block('quote', text, theme, {
          ...paragraphStyle,
          borderLeft: `6px solid ${theme.color.primary}`,
          backgroundColor: theme.color.primarySoft,
          color: theme.color.textSecondary,
          padding: `${theme.spacing.sm} ${theme.spacing.md}`,
          borderRadius: theme.radius.sm
        })
      )
    } else if (paragraphKind === 'ul') {
      blocks.push(block('list-item', `•  ${text}`, theme, { ...paragraphStyle, paddingLeft: '4px' }))
    } else if (paragraphKind === 'ol') {
      blocks.push(block('list-item', text, theme, { ...paragraphStyle, paddingLeft: '4px' }))
    } else if (paragraphKind === 'inline-code') {
      blocks.push(block('code-inline', text, theme, { ...paragraphStyle }))
    } else {
      blocks.push(block('paragraph', text, theme, paragraphStyle))
    }
    paragraphLines = []
    paragraphKind = 'paragraph'
  }

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i]
    const line = rawLine.replace(/\s+$/, '')
    if (inCode) {
      if (/^\s*```/.test(line)) {
        blocks.push(
          block('code-block', codeLines.join('\n'), theme, {
            color: theme.color.text,
            fontFamily: theme.typography.monoFamily,
            fontSize: theme.typography.sizeSm,
            lineHeight: theme.typography.lineNormal,
            backgroundColor: theme.color.surfaceMuted,
            border: `1px solid ${theme.color.border}`,
            borderRadius: theme.radius.md,
            padding: theme.spacing.lg
          })
        )
        inCode = false
        codeLines = []
      } else {
        codeLines.push(rawLine)
      }
      continue
    }
    if (/^\s*```/.test(line)) {
      flushParagraph()
      inCode = true
      codeLines = []
      continue
    }
    if (!line.trim()) {
      flushParagraph()
      continue
    }
    const heading = /^(#{1,5})\s+(.+)$/.exec(line)
    if (heading) {
      flushParagraph()
      const level = heading[1].length
      const sizes = {
        1: theme.typography.size3xl,
        2: theme.typography.size2xl,
        3: theme.typography.sizeXl,
        4: theme.typography.sizeLg,
        5: theme.typography.sizeMd
      }
      blocks.push(
        block(`h${level}`, heading[2], theme, {
          color: theme.color.text,
          fontSize: sizes[level],
          fontWeight: level <= 3 ? theme.typography.weightBold : theme.typography.weightSemibold,
          lineHeight: theme.typography.lineTight,
          marginBottom: theme.spacing.xs
        })
      )
      continue
    }
    const unordered = /^\s*[-*+]\s+(.+)$/.exec(line)
    if (unordered) {
      flushParagraph()
      paragraphKind = 'ul'
      paragraphLines.push(unordered[1])
      flushParagraph()
      continue
    }
    const ordered = /^\s*(\d+)\.\s+(.+)$/.exec(line)
    if (ordered) {
      flushParagraph()
      paragraphKind = 'ol'
      paragraphLines.push(`${ordered[1]}.  ${ordered[2]}`)
      flushParagraph()
      continue
    }
    const quote = /^\s*>\s?(.*)$/.exec(line)
    if (quote) {
      if (paragraphKind !== 'quote') flushParagraph()
      paragraphKind = 'quote'
      paragraphLines.push(quote[1])
      continue
    }
    if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) {
      flushParagraph()
      blocks.push({
        kind: 'divider',
        style: {
          height: '1px',
          width: '100%',
          backgroundColor: theme.color.border,
          marginTop: theme.spacing.xs,
          marginBottom: theme.spacing.xs
        },
        segments: []
      })
      continue
    }
    if (paragraphKind !== 'paragraph') flushParagraph()
    paragraphKind = 'paragraph'
    paragraphLines.push(line)
  }
  if (inCode) {
    blocks.push(
      block('code-block', codeLines.join('\n'), theme, {
        color: theme.color.text,
        fontFamily: theme.typography.monoFamily,
        fontSize: theme.typography.sizeSm,
        lineHeight: theme.typography.lineNormal,
        backgroundColor: theme.color.surfaceMuted,
        border: `1px solid ${theme.color.border}`,
        borderRadius: theme.radius.md,
        padding: theme.spacing.lg
      })
    )
  }
  flushParagraph()
  return blocks
}

export function markdownToPlainText(input) {
  return String(input == null ? '' : input)
    .replace(/```[\s\S]*?```/g, (match) => match.replace(/```/g, ''))
    .replace(/^#{1,5}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`(.*?)`/g, '$1')
    .trim()
}
