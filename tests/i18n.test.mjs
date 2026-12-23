import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createA2uiSession,
  createMessages,
  normalizeLocale,
  MESSAGES,
  DEFAULT_MESSAGES,
  SUPPORTED_LOCALES
} from '../dist/core/index.js'

test('normalizeLocale maps language variants to supported locales', () => {
  assert.equal(normalizeLocale('zh-CN'), 'zh-CN')
  assert.equal(normalizeLocale('zh-Hans'), 'zh-CN')
  assert.equal(normalizeLocale('en-US'), 'en-US')
  assert.equal(normalizeLocale('en-GB'), 'en-US')
  assert.equal(normalizeLocale(''), 'zh-CN')
  assert.equal(normalizeLocale('fr-FR'), 'zh-CN')
})

test('messages dictionaries are complete and localized', () => {
  assert.deepEqual(SUPPORTED_LOCALES, ['zh-CN', 'en-US'])
  const zh = createMessages('zh-CN')
  const en = createMessages('en-US')
  const keys = Object.keys(DEFAULT_MESSAGES).filter((key) => key !== 'locale')
  assert.deepEqual(Object.keys(MESSAGES['en-US']).sort(), Object.keys(MESSAGES['zh-CN']).sort())
  for (const key of keys) {
    assert.equal(typeof zh[key], 'string')
    assert.ok(zh[key].length > 0)
    assert.equal(typeof en[key], 'string')
    assert.ok(en[key].length > 0)
  }
  assert.equal(zh.locale, 'zh-CN')
  assert.equal(en.locale, 'en-US')
  assert.equal(en.surfaceEmptyTitle, 'Waiting for UI data')
  assert.equal(en.modalClose, 'Close dialog')
  assert.notEqual(en.choiceSearchPlaceholder, zh.choiceSearchPlaceholder)
  // Built-in copy must not leak Chinese text into the English dictionary.
  assert.ok(!/[\u4e00-\u9fff]/.test(Object.values(MESSAGES['en-US']).join(' ')))
})

test('sessions expose their locale for renderer i18n', () => {
  assert.equal(createA2uiSession().locale, 'zh-CN')
  assert.equal(createA2uiSession({ locale: 'en-US' }).locale, 'en-US')
  assert.equal(createA2uiSession({ locale: 'en' }).locale, 'en')
})
