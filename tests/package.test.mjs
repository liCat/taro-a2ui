import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))

test('npm 发布清单与导出入口完整', () => {
  assert.equal(pkg.name, '@keliyxyz/taro-app-a2ui')
  assert.equal(pkg.publishConfig.access, 'public')
  assert.equal(pkg.publishConfig.registry, 'https://registry.npmjs.org/')
  assert.equal(pkg.repository.url, 'git+https://github.com/liCat/taro-a2ui.git')
  assert.equal(pkg.main, 'dist/index.js')
  assert.equal(pkg.module, 'dist/esm/index.js')
  assert.equal(pkg.types, 'dist/index.d.ts')
  assert.equal(pkg.exports['.'].types, './dist/index.d.ts')
  assert.equal(pkg.exports['.'].import, './dist/esm/index.js')
  assert.equal(pkg.exports['.'].require, './dist/index.js')
  assert.equal(pkg.exports['./styles.css'], './dist/styles/index.css')
  assert.equal(pkg.exports['./theme.css'], './dist/theme/tokens.css')
  assert.equal(pkg.files.includes('dist'), true)
  assert.equal(pkg.peerDependencies['@tarojs/taro'], '>=3.4.0 <4')
  assert.equal(pkg.peerDependencies['@tarojs/components'], '>=3.4.0 <4')
  assert.equal(pkg.peerDependencies.react, '>=17.0.0')
  for (const file of ['dist/index.js', 'dist/esm/index.js', 'dist/esm/styles/index.css', 'dist/index.d.ts', 'dist/styles/index.css', 'dist/theme/tokens.css', 'LICENSE', 'NOTICE']) {
    assert.equal(fs.existsSync(path.join(root, file)), true, `${file} should exist`)
  }
})

test('组件库入口引用样式，类型声明导出 Surface 与全部组件 Props', () => {
  const entry = fs.readFileSync(path.join(root, 'dist/index.js'), 'utf8')
  assert.match(entry, /require\(["']\.\/styles\/index\.css["']\)/)
  const types =
    fs.readFileSync(path.join(root, 'dist/index.d.ts'), 'utf8') +
    fs.readFileSync(path.join(root, 'dist/core-api.d.ts'), 'utf8') +
    fs.readFileSync(path.join(root, 'dist/runtime/units.d.ts'), 'utf8')
  for (const name of [
    'A2uiSurface',
    'A2uiRenderer',
    'A2uiNode',
    'A2uiText',
    'A2uiImage',
    'A2uiIcon',
    'A2uiVideo',
    'A2uiAudioPlayer',
    'A2uiRow',
    'A2uiColumn',
    'A2uiList',
    'A2uiCard',
    'A2uiTabs',
    'A2uiModal',
    'A2uiDivider',
    'A2uiButton',
    'A2uiTextField',
    'A2uiCheckBox',
    'A2uiChoicePicker',
    'A2uiSlider',
    'A2uiDateTimeInput',
    'createA2uiSession',
    'createTheme',
    'themeToStyleString'
  ]) {
    assert.ok(types.includes(name), `${name} should be exported from dist/index.d.ts`)
  }
})

test('ESM 产物保留 @tarojs/components 的命名导入，避免 Taro H5 tree-shaking 误删组件', () => {
  const esmEntry = fs.readFileSync(path.join(root, 'dist/esm/index.js'), 'utf8')
  assert.ok(esmEntry.includes("import './styles/index.css'"))
  assert.ok(esmEntry.includes("from './core-api.js'"))
  assert.ok(esmEntry.includes("from './components/A2uiSurface.js'"))
  const media = fs.readFileSync(path.join(root, 'dist/esm/components/A2uiMedia.js'), 'utf8')
  assert.ok(media.includes("import { Image, Text, Video, View } from '@tarojs/components'"))
  const field = fs.readFileSync(path.join(root, 'dist/esm/components/A2uiTextField.js'), 'utf8')
  assert.ok(field.includes("import { Input, Text, Textarea, View } from '@tarojs/components'"))
  const checkbox = fs.readFileSync(path.join(root, 'dist/esm/components/A2uiCheckBox.js'), 'utf8')
  assert.ok(checkbox.includes("from '@tarojs/components'"))
  // CJS 入口继续保留 require 形式的 Taro 组件访问，供 Node/CommonJS 消费方使用。
  const cjsField = fs.readFileSync(path.join(root, 'dist/components/A2uiTextField.js'), 'utf8')
  assert.ok(cjsField.includes('require("@tarojs/components")'))
})

test('统一组件样式使用 750 设计 px 且覆盖所有 A2UI 组件类名', () => {
  const css = fs.readFileSync(path.join(root, 'dist/styles/index.css'), 'utf8')
  assert.equal(/\d+rpx/.test(css), false, 'source CSS should use design px for Taro pxtransform')
  for (const className of [
    'a2ui-surface',
    'a2ui-text',
    'a2ui-image-wrap',
    'a2ui-icon',
    'a2ui-video-wrap',
    'a2ui-audio',
    'a2ui-row',
    'a2ui-column',
    'a2ui-list',
    'a2ui-card',
    'a2ui-tabs',
    'a2ui-modal-overlay',
    'a2ui-divider',
    'a2ui-button',
    'a2ui-field',
    'a2ui-check',
    'a2ui-choice',
    'a2ui-slider',
    'a2ui-datetime',
    'a2ui-unknown'
  ]) {
    assert.ok(css.includes(`.${className}`), `${className} style missing`)
  }
  assert.ok(css.includes('@keyframes a2ui-spin'))
  const icon = fs.readFileSync(path.join(root, 'dist/components/A2uiIcon.js'), 'utf8')
  assert.ok(icon.includes('-webkit-mask-image'))
  assert.ok(icon.includes('mask-image'))
})

test('主题 Token 默认值已从 rpx 迁移为 Taro 设计 px', () => {
  const tokens = fs.readFileSync(path.join(root, 'dist/theme/tokens.css'), 'utf8')
  assert.equal(/\d+rpx/.test(tokens), false)
  assert.ok(tokens.includes('--a2ui-color-primary: #2563eb'))
  assert.ok(tokens.includes('--a2ui-radius-lg: 28px'))
  assert.ok(tokens.includes('.a2ui-theme-jade'))
  assert.ok(tokens.includes('.a2ui-theme-midnight'))
})
