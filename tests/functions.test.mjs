import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createBasicFunctions,
  createTheme,
  themeToCssVars,
  renderMarkdownBlocks,
  PRESET_THEMES
} from '../dist/core/index.js'

test('validation functions return structured results', () => {
  const fn = createBasicFunctions({ locale: 'zh-CN' })
  assert.equal(fn.required({ value: 'A2UI' }).valid, true)
  assert.equal(fn.required({ value: '' }).valid, false)
  assert.equal(fn.required({ value: false }).valid, true)
  assert.equal(fn.required({ value: 0 }).valid, true)
  assert.equal(fn.email({ value: 'hello@a2ui.dev' }).valid, true)
  assert.equal(fn.email({ value: 'not-an-email' }).valid, false)
  assert.equal(fn.numeric({ value: 5, min: 1, max: 10 }).valid, true)
  assert.equal(fn.numeric({ value: 'x', min: 1, max: 10 }).valid, false)
  assert.equal(fn.length({ value: '你好A2UI', min: 2, max: 6 }).valid, true)
  assert.equal(fn.length({ value: ['a'], min: 2 }).valid, false)
  assert.equal(fn.regex({ value: 'A2UI-2026', pattern: '^[A-Z0-9-]+$' }).valid, true)
  assert.throws(() => fn.regex({ value: 'aaaa', pattern: '(a+)+$' }))
})

test('boolean combinators coerce A2UI validation results and literals', () => {
  const fn = createBasicFunctions()
  assert.equal(fn.and({ values: [true, 'true', { valid: true }] }), true)
  assert.equal(fn.and({ values: [true, { valid: false }] }), false)
  assert.equal(fn.or({ values: [false, '', { valid: true }] }), true)
  assert.equal(fn.or({ values: [] }), false)
  assert.equal(fn.not({ value: { valid: true } }), false)
  assert.equal(fn.not({ value: 'false' }), true)
})

test('number, currency, date and plural formatting are deterministic', () => {
  const fn = createBasicFunctions({ locale: 'en-US' })
  assert.equal(fn.formatNumber({ value: 1234.5, decimals: 2, grouping: true, locale: 'en-US' }), '1,234.50')
  assert.equal(fn.formatNumber({ value: 1234.5, decimals: 1, grouping: false, locale: 'en-US' }), '1234.5')
  const usd = fn.formatCurrency({ value: 12.5, currency: 'USD', locale: 'en-US' })
  assert.ok(usd.includes('$') && usd.includes('12.50'))
  const jpy = fn.formatCurrency({ value: 1200, currency: 'JPY', locale: 'en-US' })
  assert.ok(jpy.includes('1,200') && !jpy.includes('.'))
  assert.equal(fn.formatDate({ value: '2026-12-28', format: 'yyyy-MM-dd', locale: 'zh-CN' }), '2026-12-28')
  assert.equal(fn.formatDate({ value: '2026-12-28T14:30:00', format: 'yyyy年M月d日 HH:mm', locale: 'zh-CN' }), '2026年12月28日 14:30')
  assert.equal(fn.formatDate({ value: '2026-12-28T00:05:00', format: 'h:mm a', locale: 'en-US' }), '12:05 AM')
  assert.equal(fn.formatDate({ value: '2026-12-28', format: 'EEE, MMM d', locale: 'en-US' }), 'Mon, Dec 28')
  assert.equal(fn.pluralize({ value: 1, one: '1 item', other: '${n} items', locale: 'en-US' }), '1 item')
  assert.equal(fn.pluralize({ value: 0, zero: 'empty', other: 'items', locale: 'en-US' }), 'empty')
  assert.equal(fn.pluralize({ value: 2, zero: 'zero', one: 'one', two: 'two', other: 'other' }), 'two')
  assert.equal(fn.pluralize({ value: 5, one: 'one', other: 'other', locale: 'en-US' }), 'other')
})

test('every preset theme exposes valid CSS custom properties', () => {
  for (const key of Object.keys(PRESET_THEMES)) {
    const vars = themeToCssVars(createTheme(key))
    assert.match(vars['--a2ui-color-primary'], /^#[0-9a-f]{6}$/i)
    assert.match(vars['--a2ui-color-background'], /^#[0-9a-f]{6}$/i)
    assert.ok(vars['--a2ui-radius-lg'])
    assert.ok(vars['--a2ui-font-size-md'])
    assert.ok(vars['--a2ui-shadow-card'])
  }
  const custom = createTheme({ color: { primary: '#ff5500' }, spacing: { md: '24px' } })
  const vars = themeToCssVars(custom)
  assert.equal(vars['--a2ui-color-primary'], '#ff5500')
  assert.equal(vars['--a2ui-spacing-md'], '24px')
  assert.equal(vars['--a2ui-color-text'], '#0f172a')
  assert.ok(vars['--a2ui-font-size-md'])
  assert.ok(vars['--a2ui-font-weight-semibold'])
  const sized = themeToCssVars(createTheme({ typography: { sizeMd: '30px', weightSemibold: '700' } }))
  assert.equal(sized['--a2ui-font-size-md'], '30px')
  assert.equal(sized['--a2ui-font-weight-semibold'], '700')
})

test('markdown blocks keep container styles out of inline text segments', () => {
  const theme = createTheme('aurora')
  const blocks = renderMarkdownBlocks('# 标题\n\n普通 **强调** 与 `代码`\n\n> 引用\n\n```a2ui\n{"ok":true}\n```', theme)
  const kinds = blocks.map((b) => b.kind)
  assert.ok(kinds.includes('h1'))
  assert.ok(kinds.includes('paragraph'))
  assert.ok(kinds.includes('quote'))
  assert.ok(kinds.includes('code-block'))
  const quote = blocks.find((b) => b.kind === 'quote')
  assert.ok(quote.style.borderLeft)
  assert.equal(quote.segments[0].style.borderLeft, undefined)
  assert.equal(quote.segments[0].style.padding, undefined)
  const code = blocks.find((b) => b.kind === 'code-block')
  assert.equal(code.segments[0].style.backgroundColor, undefined)
  assert.ok(code.style.backgroundColor)
  const bold = blocks.find((b) => b.kind === 'paragraph').segments.find((s) => s.text === '强调')
  assert.equal(bold.style.fontWeight, theme.typography.weightSemibold)
})
