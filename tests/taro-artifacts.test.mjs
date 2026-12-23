import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const demoDist = path.join(root, 'examples/demo-app/dist')
const h5Dir = path.join(demoDist, 'h5')
const weappDir = path.join(demoDist, 'weapp')
const hasH5 = fs.existsSync(path.join(h5Dir, 'index.html'))
const hasWeapp = fs.existsSync(path.join(weappDir, 'pages/index/index.wxss'))

function collectFiles(dir, extension) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...collectFiles(full, extension))
    else if (entry.name.endsWith(extension)) out.push(full)
  }
  return out
}

test('H5 演示产物包含组件库样式与运行时（真实 H5 构建后执行）', { skip: !hasH5 }, () => {
  const html = fs.readFileSync(path.join(h5Dir, 'index.html'), 'utf8')
  assert.ok(html.includes('id="app"'))
  const cssFiles = collectFiles(h5Dir, '.css').filter((file) => !file.includes('app.'))
  const css = cssFiles.map((file) => fs.readFileSync(file, 'utf8')).join('\n')
  assert.ok(css.includes('.a2ui-card'), 'library component CSS missing from H5 build')
  assert.ok(css.includes('.a2ui-field-input'), 'input CSS missing from H5 build')
  assert.ok(css.includes('.demo-page'), 'demo page CSS missing from H5 build')
  assert.ok(css.includes('@keyframes a2ui-spin'))
  assert.ok(css.includes('.7rem'), 'Taro pxtransform should convert 28px design radius to .7rem')
  assert.equal(/\d+rpx/.test(css), false, 'H5 CSS must not contain rpx units')
  const js = collectFiles(h5Dir, '.js')
    .filter((file) => !file.endsWith('.LICENSE.txt'))
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n')
  for (const probe of ['a2ui-field-input', 'a2ui-slider-control', 'a2ui-datetime-picker', 'a2ui-modal-sheet', 'taro-input-core', 'taro-slider-core']) {
    assert.ok(js.includes(probe), `H5 bundle missing ${probe}`)
  }
  assert.ok(js.includes('data:image/svg+xml'), 'icon data URI mask logic missing from H5 bundle')
  assert.ok(fs.existsSync(path.join(root, 'examples/demo-app/dist/h5/static/showcase-cover.png')))
})

test('微信小程序产物完成 px -> rpx 转换并包含组件库代码（真实 weapp 构建后执行）', { skip: !hasWeapp }, () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(weappDir, 'app.json'), 'utf8'))
  assert.deepEqual(appJson.pages, ['pages/index/index'])
  assert.equal(appJson.window.navigationBarTitleText, 'A2UI · Taro 3')
  const wxss = fs.readFileSync(path.join(weappDir, 'pages/index/index.wxss'), 'utf8')
  for (const className of [
    '.a2ui-surface',
    '.a2ui-card',
    '.a2ui-button',
    '.a2ui-icon-fallback',
    '.a2ui-field',
    '.a2ui-field-input',
    '.a2ui-check-row',
    '.a2ui-choice-row',
    '.a2ui-chip',
    '.a2ui-slider-control',
    '.a2ui-datetime-picker',
    '.a2ui-modal-overlay',
    '.a2ui-unknown',
    '.demo-page'
  ]) {
    assert.ok(wxss.includes(className), `weapp WXSS missing ${className}`)
  }
  assert.ok(wxss.includes('@keyframes a2ui-spin'))
  assert.ok(/\d+(\.\d+)?rpx/.test(wxss), 'weapp WXSS should contain rpx units after Taro pxtransform')
  assert.equal(/(?<![a-z-])\d+(\.\d+)?px/.test(wxss), false, 'weapp WXSS should not contain unconverted design px values')
  assert.ok(wxss.includes('border-radius:var(--a2ui-radius-lg,28rpx)'), 'theme token fallback should be 28rpx')
  const pageJs = fs.readFileSync(path.join(weappDir, 'pages/index/index.js'), 'utf8')
  assert.ok(pageJs.length > 80000, 'demo page bundle unexpectedly small')
  assert.ok(pageJs.includes('-webkit-mask-image'), 'icon mask inline style must survive mini-program bundling')
  assert.ok(pageJs.includes('createInnerAudioContext'), 'AudioPlayer Taro API usage missing from weapp bundle')
  assert.ok(pageJs.includes('a2ui-unknown'), 'unknown-component fallback missing from weapp bundle')
  assert.ok(fs.existsSync(path.join(weappDir, 'static/showcase-cover.png')))
  assert.ok(fs.readFileSync(path.join(weappDir, 'base.wxml'), 'utf8').length > 1000)
})
