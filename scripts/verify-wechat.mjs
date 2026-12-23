#!/usr/bin/env node
/**
 * taro-app-a2ui 微信小程序真实运行时验收（微信开发者工具 + miniprogram-automator + 模拟器）。
 *
 * 运行前置：
 *   1) 组件库已构建，且 examples/demo-app/dist/weapp 为最新产物；
 *   2) 已用微信开发者工具打开 examples/demo-app，并启用自动化端口：
 *        cli.bat auto --project <repo>/examples/demo-app --auto-port 9421 --trust-project
 *      （project.config.json 的 AppID 为占位 touristappid；本机运行可在被 gitignore 的
 *        project.private.config.json 中配置自己的测试号 AppID）
 *   3) 根目录 npm install（包含 miniprogram-automator devDependency）。
 * 运行：
 *   node scripts/verify-wechat.mjs
 *
 * 驱动方式（真实微信开发者工具模拟器运行时 + 真实 WXML/AppService）：
 *   - 主题/圆角/Tab：miniprogram-automator Element.tap() 真实原生点击；
 *   - Taro 把部分子节点渲染在 `<comp>` 边界内，Automator 的 page.$ 无法直接选取；对这类控件
 *     （TextField、ChoicePicker、Slider、CheckBox、Button、DateTimeInput Picker）读取真实
 *     outerWxml 的 data-sid，再调用当前页面的原生 `eh(event)` 事件分发器，payload 形态与
 *     原生 tap/input/change 事件一致，走完整的 Taro → React → session → setData → WXML 链路；
 *   - Modal 内的选择/确认/关闭依赖真实窗口指针点击（CUA），脚本会暂停并打印提示，等待操作者点击；
 *     设置 WECHAT_NONINTERACTIVE=1 可跳过 Modal 内部交互（只验证打开与内容，再点遮罩关闭）。
 *
 * 环境变量：WECHAT_AUTO_PORT（默认 9421）、SHOT_DIR、RESULTS_FILE、WECHAT_MODAL_TIMEOUT_MS（默认 180000）。
 * 本脚本不会上传、预览发布或修改微信账号；仅在本地开发者工具模拟器中运行/操作演示页面。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import automator from 'miniprogram-automator'
import { JSDOM } from 'jsdom'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = process.env.WECHAT_AUTO_PORT || '9421'
const SHOT_DIR = process.env.SHOT_DIR || path.join(root, 'docs/assets')
const RESULTS_FILE = process.env.RESULTS_FILE || path.join(root, 'docs/evidence/wechat-results.json')
const MODAL_TIMEOUT = Number(process.env.WECHAT_MODAL_TIMEOUT_MS || 180000)
const NONINTERACTIVE = process.env.WECHAT_NONINTERACTIVE === '1'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const results = {
  generatedAt: new Date().toISOString(),
  runtime: '微信开发者工具 2.02.2612010 Stable · 模拟器 iPhone 12/13 Pro (390×753)',
  baseLibrary: '3.18.2',
  driver: 'miniprogram-automator 0.13.0 + 真实 WXML/AppService 事件 + CUA 真实窗口指针（Modal 内部）',
  ok: false,
  passed: 0,
  checks: [],
  modalPointer: { steps: [], driver: 'CUA 真实窗口指针点击（桌面微信开发者工具模拟器）' },
  exceptions: [],
  consoleEvents: [],
  notes: [],
  failure: null
}
let mp = null
let page = null
const exceptions = []
const consoleEvents = []

function check(name, condition, detail = '') {
  if (!condition) throw new Error(`检查失败：${name}${detail ? ` — ${detail}` : ''}`)
  results.checks.push({ name, ok: true, ...(detail ? { detail: String(detail).slice(0, 600) } : {}) })
  console.log(`  ✓ ${name}`)
}

async function waitFor(fn, description, timeout = 9000, interval = 150) {
  const start = Date.now()
  let lastError = null
  while (Date.now() - start < timeout) {
    try {
      const value = await fn()
      if (value) return value
    } catch (error) {
      lastError = error
    }
    await sleep(interval)
  }
  throw new Error(`等待超时：${description}${lastError ? `（${lastError.message}）` : ''}`)
}

async function model(pointer) {
  return mp.evaluate((p) => {
    const demo = globalThis.__A2UI_DEMO__
    if (!demo || !demo.session) return undefined
    const snapshot = demo.session.getSurfaceSnapshot('showcase')
    if (!snapshot) return undefined
    return String(p)
      .split('/')
      .filter(Boolean)
      .reduce((value, key) => (value === null || value === undefined ? undefined : value[key]), snapshot.dataModel)
  }, pointer)
}

async function waitModel(pointer, expected, timeout = 8000) {
  await waitFor(async () => {
    const actual = await model(pointer)
    if (typeof expected === 'function') return expected(actual)
    return JSON.stringify(actual) === JSON.stringify(expected)
  }, `数据模型 ${pointer} -> ${typeof expected === 'function' ? '(predicate)' : JSON.stringify(expected)}`, timeout)
}

async function getDom() {
  const surface = await page.$('.a2ui-surface')
  if (!surface) return null
  const wxml = await surface.outerWxml()
  const dom = new JSDOM('<body>' + wxml + '</body>')
  return dom.window.document.body
}

const sid = (element) => (element ? element.getAttribute('data-sid') || element.id || null : null)

/** 调用真实页面注册的原生事件分发器 `eh`，payload 与微信原生 tap/input/change 的 detail 一致。 */
async function dispatch(sidValue, type, detail = {}) {
  if (!sidValue) throw new Error(`缺少 data-sid，无法派发 ${type}`)
  await mp.evaluate(
    (sidArg, typeArg, detailArg) => {
      const current = getCurrentPages()[0]
      const target = { id: sidArg, dataset: { sid: sidArg } }
      current.eh({
        type: typeArg,
        timeStamp: Date.now(),
        target,
        currentTarget: target,
        detail: detailArg,
        touches: [],
        changedTouches: []
      })
    },
    sidValue,
    type,
    detail
  )
  await sleep(520)
}

async function tapNth(selector, index) {
  const elements = await page.$$(selector)
  if (!elements[index]) throw new Error(`未找到 ${selector}[${index}]`)
  await elements[index].tap()
  await sleep(420)
}

async function tapTab(index) {
  const tabs = await page.$$('.a2ui-tab')
  if (!tabs[index]) throw new Error(`未找到第 ${index} 个 Tab`)
  await tabs[index].tap()
  await sleep(720)
}

function buttonByText(scope, text) {
  const buttons = Array.from(scope.querySelectorAll('.a2ui-button'))
  return buttons.find((button) => (button.textContent || '').trim() === text) || null
}

async function surfaceStyle() {
  const surface = await page.$('.a2ui-surface')
  return surface.attribute('style')
}

function styleVar(style, name) {
  const match = String(style || '').match(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ': ([^;]+)'))
  return match ? match[1].trim() : ''
}

async function waitSurfaceVar(name, expected, timeout = 6000) {
  await waitFor(async () => styleVar(await surfaceStyle(), name) === expected, `Surface ${name} = ${expected}`, timeout)
}

async function screenshot(name) {
  fs.mkdirSync(SHOT_DIR, { recursive: true })
  await mp.screenshot({ path: path.join(SHOT_DIR, name) })
  console.log(`  · 截图 ${name}`)
}

async function main() {
  fs.mkdirSync(SHOT_DIR, { recursive: true })
  fs.mkdirSync(path.dirname(RESULTS_FILE), { recursive: true })
  console.log(`连接微信开发者工具自动化端口 ws://127.0.0.1:${PORT} ...`)
  mp = await automator.connect({ wsEndpoint: `ws://127.0.0.1:${PORT}` })
  mp.on('console', (entry) => {
    consoleEvents.push(entry)
    if (entry && (entry.type === 'error' || entry.level === 'error')) results.consoleErrors = (results.consoleErrors || []).concat(entry)
  })
  mp.on('exception', (entry) => exceptions.push(entry))
  console.log('  ✓ 已连接模拟器自动化通道')

  page = await mp.reLaunch('/pages/index/index')
  await sleep(2000)
  check('页面重新加载为 pages/index/index', Boolean(page && page.path === 'pages/index/index'), page && page.path)
  await waitFor(
    () => mp.evaluate(() => Boolean(globalThis.__A2UI_DEMO__ && globalThis.__A2UI_DEMO__.session)),
    'Demo 会话调试句柄就绪'
  )
  check('AppService 中 Demo 会话可用，运行环境为真实微信模拟器', (await model('/ui/runtime')) === 'Taro 3')

  console.log('1. 初始渲染、真实微信内联主题变量与图标')
  const initial = await getDom()
  const initialStyle = await surfaceStyle()
  check('真实小程序 Surface 渲染：CSS 变量 primary/background 与主题一致', styleVar(initialStyle, '--a2ui-color-primary') === '#2563eb' && styleVar(initialStyle, '--a2ui-color-background') === '#f3f6fb', `${styleVar(initialStyle, '--a2ui-color-primary')} / ${styleVar(initialStyle, '--a2ui-color-background')}`)
  const fontVar = styleVar(initialStyle, '--a2ui-font-size-md')
  check('运行时主题变量由 Taro.pxTransform 解析为 390 视口 px（28 设计 px → 14px）', fontVar === '14px' && styleVar(initialStyle, '--a2ui-size-control-md') === '45px' && styleVar(initialStyle, '--a2ui-shadow-card').includes('8px 22px'), `font-md=${fontVar}, control-md=${styleVar(initialStyle, '--a2ui-size-control-md')}, shadow=${styleVar(initialStyle, '--a2ui-shadow-card')}`)
  results.notes.push('Taro 3.6.37 在微信模拟器中的运行时内联 CSS 变量为解析后的 px（390 视口：28 设计 px → 14px）；静态 WXSS 仍为 rpx（341 处）。')
  const initialText = initial.querySelector('.a2ui-surface').textContent
  check('首屏数据绑定文本正常（问候、目的地、指标）', ['下午好，体验官', '为你精选', '松间温泉 · 山野疗愈', '云上书房 · 灵感夜谈', '港湾晚宴 · 主厨餐桌', '¥1,280'].every((text) => initialText.includes(text)))
  check('模板 List 渲染 3 张目的地 Card，全套卡片/图标节点存在', initial.querySelectorAll('.a2ui-card').length === 12 && initial.querySelectorAll('.a2ui-icon').length >= 8, `cards=${initial.querySelectorAll('.a2ui-card').length}, icons=${initial.querySelectorAll('.a2ui-icon').length}`)
  // 注意：data URI 的 style 属性内含未转义双引号，JSDOM 会像浏览器一样在 url( 处截断该属性；
  // 因此这里直接对真实 outerWxml 原文做断言。
  const rawInitialWxml = await (await page.$('.a2ui-surface')).outerWxml()
  check(
    'CSS mask + SVG data URI 图标样式进入真实 WXML',
    /-webkit-mask-image:\s*url\("data:image\/svg\+xml/.test(rawInitialWxml) && /-webkit-mask-repeat:\s*no-repeat/.test(rawInitialWxml)
  )
  const card = await page.$('.a2ui-card')
  const cardSize = await card.size()
  check('Card 实际布局尺寸随 390 视口缩放（约 358px 宽）并呈现主题表面色', Math.abs(parseFloat(cardSize.width) - 358) < 3 && (await card.style('background-color')) === 'rgb(255, 255, 255)', `width=${cardSize.width}, height=${cardSize.height}, bg=${await card.style('background-color')}`)
  await screenshot('wechat-aurora-home.png')

  console.log('2. 主题切换、深色主题与圆角覆盖（原生 Element.tap）')
  await tapNth('.demo-theme-option', 1)
  await waitModel('/ui/themeName', '松石青')
  await waitSurfaceVar('--a2ui-color-primary', '#0f766e')
  await waitSurfaceVar('--a2ui-color-background', '#f1f7f4')
  check('松石青：原生点击主题卡后 session 数据与 Surface Token 同步', styleVar(await surfaceStyle(), '--a2ui-color-primary') === '#0f766e')
  await screenshot('wechat-jade-home.png')

  await tapNth('.demo-theme-option', 2)
  await waitModel('/ui/themeName', '曜石黑')
  await waitSurfaceVar('--a2ui-color-primary', '#8aa7ff')
  await waitSurfaceVar('--a2ui-color-background', '#0a1120')
  await sleep(300)
  const darkCardBg = await (await page.$('.a2ui-card')).style('background-color')
  check('曜石黑：深色主题同步到真实卡片渲染（表面色 #121c30）与文字 Token', darkCardBg === 'rgb(18, 28, 48)' && styleVar(await surfaceStyle(), '--a2ui-color-text') === '#f2f6ff', darkCardBg)
  await screenshot('wechat-midnight-home.png')

  await tapNth('.demo-theme-option', 0)
  await waitModel('/ui/themeName', '云境蓝')
  await waitSurfaceVar('--a2ui-color-primary', '#2563eb')
  const baseRadius = parseFloat(styleVar(await surfaceStyle(), '--a2ui-radius-lg'))
  await tapNth('.demo-radius-chip', 0)
  await sleep(350)
  const compactRadius = parseFloat(styleVar(await surfaceStyle(), '--a2ui-radius-lg'))
  await tapNth('.demo-radius-chip', 2)
  await sleep(350)
  const roundRadius = parseFloat(styleVar(await surfaceStyle(), '--a2ui-radius-lg'))
  await tapNth('.demo-radius-chip', 1)
  await sleep(350)
  const standardRadius = parseFloat(styleVar(await surfaceStyle(), '--a2ui-radius-lg'))
  check('圆角三档覆盖（紧凑 < 标准 < 圆润）实时改变 Surface Token', compactRadius < baseRadius && roundRadius > baseRadius && standardRadius === baseRadius, `${compactRadius} / ${baseRadius} / ${roundRadius} px`)

  console.log('3. Tabs 与组件画廊（真实 WXML/AppService 事件）')
  await tapTab(1)
  const galleryPanels = await waitFor(async () => {
    const body = await getDom()
    const panels = Array.from(body.querySelectorAll('.a2ui-tab-panel'))
    return panels[1] && /display:\s*block/.test(panels[1].getAttribute('style') || '') ? panels : null
  }, '画廊 Tab 激活并显示面板')
  check('Tabs 原生点击切换：场景隐藏、画廊显示、表单隐藏', /display:\s*none/.test(galleryPanels[0].getAttribute('style') || '') && /display:\s*block/.test(galleryPanels[1].getAttribute('style') || '') && /display:\s*none/.test(galleryPanels[2].getAttribute('style') || ''))
  let gallery = galleryPanels[1]
  const galleryText = gallery.textContent
  check('画廊渲染 Markdown 排版、图标体系、场景图片、输入与按钮卡片', ['排版与内容', '图标体系', '图像与场景', '输入与选择', '动作与反馈'].every((text) => galleryText.includes(text)) && gallery.querySelectorAll('.a2ui-icon-wrap').length >= 6)
  check('画廊引用块/代码块/图片正常渲染（真实节点）', gallery.querySelectorAll('.a2ui-text-line').length > 10 && Boolean(gallery.querySelector('img, image, taro-image-core')))

  const nickname = gallery.querySelector('input.a2ui-field-input[placeholder="输入昵称，体验本地双向绑定"]')
  await dispatch(sid(nickname), 'input', { value: 'Nova' })
  await waitModel('/profile/name', 'Nova')
  gallery = (await getDom()).querySelectorAll('.a2ui-tab-panel')[1]
  check('TextField 输入事件写回 /profile/name，WXML value 属性同步为 Nova', gallery.querySelector('input.a2ui-field-input[placeholder="输入昵称，体验本地双向绑定"]').getAttribute('value') === 'Nova')

  const searchInput = gallery.querySelector('input.a2ui-choice-search')
  check('ChoicePicker 初始展示 4 个可筛选 tags', gallery.querySelectorAll('.a2ui-chip').length === 4)
  await dispatch(sid(searchInput), 'input', { value: '智能' })
  await waitFor(async () => {
    const panel = (await getDom()).querySelectorAll('.a2ui-tab-panel')[1]
    const chips = Array.from(panel.querySelectorAll('.a2ui-chip'))
    return chips.length === 1 && chips[0].textContent.trim() === '智能体'
  }, '搜索过滤后画廊仅显示智能体')
  check('ChoicePicker 筛选：输入“智能”只保留「智能体」一项', true)
  gallery = (await getDom()).querySelectorAll('.a2ui-tab-panel')[1]
  await dispatch(sid(gallery.querySelector('.a2ui-chip')), 'tap')
  await waitModel('/profile/interests', ['design', 'agent'])
  gallery = (await getDom()).querySelectorAll('.a2ui-tab-panel')[1]
  await dispatch(sid(gallery.querySelector('input.a2ui-choice-search')), 'input', { value: '' })
  await waitFor(async () => (await getDom()).querySelectorAll('.a2ui-tab-panel')[1].querySelectorAll('.a2ui-chip').length === 4, '清空搜索后恢复 4 项')
  gallery = (await getDom()).querySelectorAll('.a2ui-tab-panel')[1]
  const selectedChips = Array.from(gallery.querySelectorAll('.a2ui-chip.is-selected')).map((chip) => chip.textContent.trim())
  check('ChoicePicker 多选：保留 design、加入 agent，选中态渲染在 WXML', JSON.stringify(selectedChips) === JSON.stringify(['界面设计', '智能体']), JSON.stringify(selectedChips))

  const slider = gallery.querySelector('slider.a2ui-slider-control')
  await dispatch(sid(slider), 'change', { value: 3000 })
  await waitModel('/profile/budget', 3000)
  gallery = (await getDom()).querySelectorAll('.a2ui-tab-panel')[1]
  const sliderAfter = gallery.querySelector('slider.a2ui-slider-control')
  check('Slider change 事件写回 /profile/budget=3000，slider 的 value 与数值标签同步', sliderAfter.getAttribute('value') === '3000' && gallery.querySelector('.a2ui-slider-value').textContent.trim() === '3000', `slider value=${sliderAfter.getAttribute('value')}`)

  const galleryCheckRow = gallery.querySelector('.a2ui-check-row')
  await dispatch(sid(galleryCheckRow), 'tap')
  await waitModel('/profile/agree', false)
  gallery = (await getDom()).querySelectorAll('.a2ui-tab-panel')[1]
  check('CheckBox 点击写回 /profile/agree=false，勾选标记从 WXML 消失', !gallery.querySelector('.a2ui-check-box').classList.contains('is-checked') && !gallery.querySelector('.a2ui-check-mark'))

  gallery = (await getDom()).querySelectorAll('.a2ui-tab-panel')[1]
  await dispatch(sid(buttonByText(gallery, '默认按钮')), 'tap')
  await waitModel('/notify/message', '默认按钮已触发 A2UI action。')
  check('Button action 出站 → mock Agent → updateDataModel 回写 /notify/message', true)

  // 滚动画廊 Tab 栏到顶部后截取实际模拟器截图
  await mp.pageScrollTo(0)
  await sleep(250)
  const bar = await page.$('.a2ui-tabs-bar')
  const barOffset = await bar.offset()
  await mp.pageScrollTo(Math.max(0, Number(barOffset.top) - 8))
  await sleep(500)
  await screenshot('wechat-gallery-filled.png')
  await mp.pageScrollTo(0)
  await sleep(300)

  console.log('4. Modal：子节点模板、DateTimeInput、真实窗口指针交互')
  await tapTab(0)
  const sceneReady = await waitFor(async () => {
    const body = await getDom()
    const tabs = Array.from(body.querySelectorAll('.a2ui-tab'))
    return tabs[0] && /is-active/.test(tabs[0].getAttribute('class') || '') ? body : null
  }, '切回场景 Tab')
  const trigger = sceneReady.querySelector('.a2ui-modal-trigger')
  await dispatch(sid(trigger), 'tap')
  await waitFor(async () => Boolean(await page.$('.a2ui-modal-overlay')), 'Modal 覆盖层出现')
  let modalBody = await getDom()
  let sheet = modalBody.querySelector('.a2ui-modal-sheet')
  check('Modal 在真实微信运行时打开（覆盖层 + 底部弹层 + 触发器/内容子节点）', Boolean(await page.$('.a2ui-modal-overlay')) && Boolean(sheet))
  const sheetText = sheet ? sheet.textContent : ''
  check('Modal 内容渲染：日期时间、方案选择器、确认按钮、状态文本', ['预订体验名额', '到访日期与时间', '2026-12-29', '15:00', '体验方案', '标准体验', '深度体验', '确认预订'].every((text) => sheetText.includes(text)))
  const dtCells = Array.from(sheet.querySelectorAll('.a2ui-datetime-cell'))
  const datePicker = dtCells.find((el) => el.getAttribute('mode') === 'date')
  const timePicker = dtCells.find((el) => el.getAttribute('mode') === 'time')
  check('DateTimeInput 渲染为微信原生 picker（mode=date/time）', Boolean(datePicker && timePicker && datePicker.getAttribute('value') === '2026-12-29' && timePicker.getAttribute('value') === '15:00'))
  await dispatch(sid(datePicker), 'change', { value: '2026-12-30' })
  await waitModel('/quick/dateTime', '2026-12-30T15:00')
  modalBody = await getDom()
  sheet = modalBody.querySelector('.a2ui-modal-sheet')
  let refreshedTime = Array.from(sheet.querySelectorAll('.a2ui-datetime-cell')).find((el) => el.getAttribute('mode') === 'time')
  await dispatch(sid(refreshedTime), 'change', { value: '16:45' })
  await waitModel('/quick/dateTime', '2026-12-30T16:45')
  modalBody = await getDom()
  sheet = modalBody.querySelector('.a2ui-modal-sheet')
  check('DateTimeInput 日期+时间组合变更写回 /quick/dateTime，并同步显示 2026-12-30 / 16:45', sheet.textContent.includes('2026-12-30') && sheet.textContent.includes('16:45'))

  if (NONINTERACTIVE) {
    results.modalPointer.skipped = true
    results.notes.push('WECHAT_NONINTERACTIVE=1：跳过 Modal 内部真实指针交互，仅通过遮罩原生点击关闭。')
    const overlay = await page.$('.a2ui-modal-overlay')
    await overlay.tap()
    await sleep(600)
    await waitFor(async () => !(await page.$('.a2ui-modal-overlay')), '点击遮罩关闭 Modal')
  } else {
    console.log('')
    console.log('  >>> [REAL-CLICK] 请在已打开的微信开发者工具模拟器中点击「深度体验」选项')
    console.log('      （若窗口位置与截图不同，以模拟器实际画面为准；脚本会等待并校验数据模型）')
    const started = Date.now()
    await waitFor(async () => JSON.stringify(await model('/quick/plan')) === JSON.stringify(['deep']), '真实点击选择“深度体验”后 /quick/plan=["deep"]', MODAL_TIMEOUT, 200)
    results.modalPointer.steps.push({ step: 'click-chip-deep', elapsedMs: Date.now() - started, result: 'quick.plan=["deep"]' })
    check('真实指针点击 Modal 内「深度体验」：session /quick/plan=["deep"] 并重渲染选中态', true, `clicked in ${Date.now() - started}ms`)
    await sleep(350)
    await screenshot('wechat-modal.png')
    console.log('  >>> [REAL-CLICK] 请在模拟器中点击「确认预订」按钮')
    const confirmStart = Date.now()
    await waitFor(async () => {
      const status = await model('/quick/status')
      return String(status).includes('已为你保留 2026-12-30 16:45 的深度体验名额')
    }, '真实点击“确认预订”后 Agent 回写 quick/status', MODAL_TIMEOUT, 200)
    results.modalPointer.steps.push({ step: 'click-confirm', elapsedMs: Date.now() - confirmStart, result: 'quick.status updated' })
    check('真实指针点击「确认预订」：action → mock Agent → /quick/status 即时回写日期 2026-12-30 16:45 / 深度体验', true, `confirmed in ${Date.now() - confirmStart}ms`)
    await sleep(650)
    await screenshot('wechat-modal-confirmed.png')
    console.log('  >>> [REAL-CLICK] 请在模拟器中点击弹层右上角「×」关闭按钮')
    const closeStart = Date.now()
    await waitFor(async () => !(await page.$('.a2ui-modal-overlay')), '真实点击关闭按钮后 Modal 覆盖层移除', MODAL_TIMEOUT, 200)
    results.modalPointer.steps.push({ step: 'click-close', elapsedMs: Date.now() - closeStart, result: 'overlay removed' })
    check('真实指针点击 Modal 关闭按钮：覆盖层从 WXML 移除', true, `closed in ${Date.now() - closeStart}ms`)
  }
  await sleep(450)

  console.log('5. 表单校验、action 上下文、Agent 回写与重置')
  await mp.pageScrollTo(0)
  await sleep(250)
  await tapTab(2)
  await waitFor(async () => {
    const panels = (await getDom()).querySelectorAll('.a2ui-tab-panel')
    return panels[2] && /display:\s*block/.test(panels[2].getAttribute('style') || '')
  }, '表单 Tab 激活并显示')
  let form = (await getDom()).querySelectorAll('.a2ui-tab-panel')[2]
  check('表单切换后显示预约卡片，初始提交按钮带 is-disabled 类且校验错误可见', buttonByText(form, '提交预约').className.includes('is-disabled') && form.querySelector('.a2ui-check').className.includes('has-error') && form.textContent.includes('请先同意预约说明'))
  const initialStatus = await model('/booking/status')
  await dispatch(sid(buttonByText(form, '提交预约')), 'tap')
  await sleep(450)
  check('初始禁用态按钮点击不触发表单提交，/booking/status 未改变', (await model('/booking/status')) === initialStatus)

  let nameInput = Array.from(form.querySelectorAll('input.a2ui-field-input')).find((input) => input.getAttribute('placeholder') === '请输入姓名')
  await dispatch(sid(nameInput), 'input', { value: '林克' })
  await waitModel('/booking/name', '林克')
  form = (await getDom()).querySelectorAll('.a2ui-tab-panel')[2]
  check('姓名输入写回 /booking/name=林克；邮箱/同意项未就绪时提交仍禁用', form.querySelector('input.a2ui-field-input[placeholder="请输入姓名"]').getAttribute('value') === '林克' && buttonByText(form, '提交预约').className.includes('is-disabled'))

  let emailInput = Array.from(form.querySelectorAll('input.a2ui-field-input')).find((input) => input.getAttribute('placeholder') === 'name@example.com')
  await dispatch(sid(emailInput), 'input', { value: 'not-an-email' })
  await waitModel('/booking/email', 'not-an-email')
  await waitFor(async () => (await getDom()).querySelectorAll('.a2ui-tab-panel')[2].textContent.includes('邮箱格式似乎不正确'), '邮箱校验错误提示出现')
  form = (await getDom()).querySelectorAll('.a2ui-tab-panel')[2]
  check('邮箱格式错误：@checks 消息「邮箱格式似乎不正确」渲染，提交保持禁用', buttonByText(form, '提交预约').className.includes('is-disabled'))

  emailInput = Array.from(form.querySelectorAll('input.a2ui-field-input')).find((input) => input.getAttribute('placeholder') === 'name@example.com')
  await dispatch(sid(emailInput), 'input', { value: 'link@example.com' })
  await waitModel('/booking/email', 'link@example.com')
  await waitFor(async () => !(await getDom()).querySelectorAll('.a2ui-tab-panel')[2].textContent.includes('邮箱格式似乎不正确'), '邮箱校验错误清除')
  form = (await getDom()).querySelectorAll('.a2ui-tab-panel')[2]
  check('合法邮箱清除错误提示；未勾选同意项时仍被布尔校验锁定', buttonByText(form, '提交预约').className.includes('is-disabled') && form.textContent.includes('请先同意预约说明'))

  const photoAddon = Array.from(form.querySelectorAll('.a2ui-choice-row')).find((row) => row.textContent.includes('摄影记录'))
  await dispatch(sid(photoAddon), 'tap')
  await waitModel('/booking/addons', ['window', 'photo'])
  check('表单 ChoicePicker 多选：点击「摄影记录」后 /booking/addons=["window","photo"]', true)

  form = (await getDom()).querySelectorAll('.a2ui-tab-panel')[2]
  await dispatch(sid(form.querySelector('.a2ui-check-row')), 'tap')
  await waitModel('/booking/agree', true)
  await waitFor(async () => !buttonByText((await getDom()).querySelectorAll('.a2ui-tab-panel')[2], '提交预约').className.includes('is-disabled'), '勾选同意后提交按钮解锁')
  form = (await getDom()).querySelectorAll('.a2ui-tab-panel')[2]
  check('勾选同意项后布尔校验通过：has-error 文案消失、提交按钮移除 is-disabled', !form.textContent.includes('请先同意预约说明') && !form.querySelector('.a2ui-check').className.includes('has-error'))

  await dispatch(sid(buttonByText(form, '提交预约')), 'tap')
  await waitFor(async () => String(await model('/booking/status')).includes('预约已提交'), '提交后 mock Agent 回写状态')
  await waitFor(async () => (await getDom()).querySelectorAll('.a2ui-tab-panel')[2].textContent.includes('预约已提交'), '表单提交状态渲染到 WXML')
  form = (await getDom()).querySelectorAll('.a2ui-tab-panel')[2]
  const booking = await mp.evaluate(() => JSON.parse(JSON.stringify(globalThis.__A2UI_DEMO__.session.getSurfaceSnapshot('showcase').dataModel.booking)))
  check('提交 action → mock Agent → updateDataModel：状态与确认邮箱文案渲染', form.textContent.includes('预约已提交') && form.textContent.includes('确认邮件将发送至 link@example.com'), JSON.stringify(booking.status).slice(0, 150))
  check('提交后的数据模型保留最新输入（姓名/邮箱/附加项/同意）', booking.name === '林克' && booking.email === 'link@example.com' && JSON.stringify(booking.addons) === JSON.stringify(['window', 'photo']) && booking.agree === true)

  // 滚动到预约卡片靠底部区域，截图展示提交结果（视图高约 753 CSS px）
  await mp.pageScrollTo(0)
  await sleep(300)
  const cards = await page.$$('.a2ui-card')
  const formCard = cards[cards.length - 1]
  const formOffset = await formCard.offset()
  const formSize = await formCard.size()
  await mp.pageScrollTo(Math.max(0, Number(formOffset.top) + parseFloat(formSize.height) - 690))
  await sleep(550)
  await screenshot('wechat-form-submitted.png')
  await mp.pageScrollTo(0)
  await sleep(250)

  form = (await getDom()).querySelectorAll('.a2ui-tab-panel')[2]
  await dispatch(sid(buttonByText(form, '重置表单')), 'tap')
  await waitModel('/booking/name', '')
  await waitModel('/booking/status', '表单已重置，请重新填写。')
  await waitFor(async () => {
    const panel = (await getDom()).querySelectorAll('.a2ui-tab-panel')[2]
    return panel.querySelector('input.a2ui-field-input[placeholder="请输入姓名"]').getAttribute('value') === '' && buttonByText(panel, '提交预约').className.includes('is-disabled') && panel.textContent.includes('请先同意预约说明')
  }, '重置后字段、禁用态与错误提示恢复')
  const resetBooking = await mp.evaluate(() => JSON.parse(JSON.stringify(globalThis.__A2UI_DEMO__.session.getSurfaceSnapshot('showcase').dataModel.booking)))
  check('重置表单：字段清空、agree 复位、状态回写、提交锁定与错误提示重新出现', resetBooking.name === '' && resetBooking.email === '' && resetBooking.agree === false && resetBooking.addons.length === 1)

  check('微信开发者工具运行时无未捕获异常（mp exception）', exceptions.length === 0, JSON.stringify(exceptions.slice(0, 2)).slice(0, 500))
  const consoleErrors = (results.consoleErrors || []).length
  check('运行期间未收到 console error 级日志事件', consoleErrors === 0, `${consoleEvents.length} console events, ${consoleErrors} errors`)
  results.exceptions = exceptions
  results.consoleEvents = consoleEvents.slice(0, 30)
  results.runtimeLogEventCount = consoleEvents.length
  results.ok = true

  // 验收结束后回到全新页面，保持模拟器处于演示首页状态
  await mp.reLaunch('/pages/index/index')
  await sleep(800)
  console.log(`\n全部通过：${results.checks.length} 项检查（真实微信开发者工具模拟器运行时）`)
}

try {
  await main()
} catch (error) {
  results.ok = false
  results.failure = error && error.stack ? error.stack : String(error)
  results.exceptions = exceptions
  console.error('\n微信小程序验收失败：', error && error.message ? error.message : error)
  try {
    if (page) {
      const surface = await page.$('.a2ui-surface')
      console.error('当前页面文本片段：', surface ? (await surface.text()).slice(0, 300) : '(no surface)')
    }
  } catch (diagError) {
    // ignore diagnostics failure
  }
  process.exitCode = 1
} finally {
  results.passed = results.checks.length
  results.consoleEvents = consoleEvents.slice(0, 30)
  results.exceptions = exceptions
  fs.mkdirSync(path.dirname(RESULTS_FILE), { recursive: true })
  fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2) + '\n')
  if (mp) await mp.disconnect().catch(() => {})
}
