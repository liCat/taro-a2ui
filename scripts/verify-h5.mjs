/**
 * taro-app-a2ui H5 真实浏览器交互验收（Puppeteer Core + 本机 Chrome，无头模式）。
 *
 * 前置：
 *   cd examples/demo-app && npm run build:h5
 *   node scripts/serve-h5.mjs            # 默认 http://127.0.0.1:4173/
 * 执行：
 *   node scripts/verify-h5.mjs
 *
 * 环境变量：A2UI_URL（默认 http://127.0.0.1:4173/）、CHROME_PATH、SHOT_DIR、RESULTS_FILE。
 * 脚本通过真实点击 / 键盘输入 / 触摸拖拽驱动 Taro 3 H5 生产产物，并用窗口调试句柄
 * window.__A2UI_DEMO__.session 校验 A2UI 数据模型、action 上下文与 Agent 回写。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BASE_URL = process.env.A2UI_URL || 'http://127.0.0.1:4173/'
const SHOT_DIR = process.env.SHOT_DIR || path.join(root, 'docs/assets')
const RESULTS_FILE = process.env.RESULTS_FILE || path.join(root, 'docs/evidence/h5-results.json')
const DESIGN_WIDTH = 750
const VIEW_WIDTH = 390

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe') : '',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].filter(Boolean)
  const found = candidates.find((candidate) => fs.existsSync(candidate))
  if (!found) throw new Error('未找到 Chrome，可通过 CHROME_PATH 指定可执行文件')
  return found
}

const results = {
  generatedAt: new Date().toISOString(),
  runtime: 'Taro 3.6.37 · React 18 · Chrome headless · 390x844',
  url: BASE_URL,
  ok: false,
  checks: [],
  failure: null,
  consoleErrors: []
}
let checksPassed = 0
let browser = null
let page = null

function check(name, condition, detail = '') {
  if (!condition) throw new Error(`检查失败：${name}${detail ? ` — ${detail}` : ''}`)
  checksPassed += 1
  results.checks.push({ name, ok: true, ...(detail ? { detail: String(detail).slice(0, 500) } : {}) })
  console.log(`  ✓ ${name}`)
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitUntil(fn, description, timeout = 8000) {
  const start = Date.now()
  let lastError = null
  while (Date.now() - start < timeout) {
    try {
      if (await fn()) return
    } catch (error) {
      lastError = error
    }
    await sleep(100)
  }
  throw new Error(`等待超时：${description}${lastError ? ` (${lastError.message})` : ''}`)
}

async function model(pathname) {
  return page.evaluate((pointer) => {
    const session = window.__A2UI_DEMO__ && window.__A2UI_DEMO__.session
    if (!session) return undefined
    const snapshot = session.getSurfaceSnapshot('showcase')
    if (!snapshot) return undefined
    return String(pointer)
      .split('/')
      .filter(Boolean)
      .reduce((value, key) => (value === null || value === undefined ? undefined : value[key]), snapshot.dataModel)
  }, pathname)
}

async function waitModel(pathname, expected, timeout = 6000) {
  await waitUntil(async () => {
    const actual = await model(pathname)
    if (typeof expected === 'function') return expected(actual)
    return JSON.stringify(actual) === JSON.stringify(expected)
  }, `数据模型 ${pathname} -> ${typeof expected === 'function' ? '(predicate)' : JSON.stringify(expected)}`, timeout)
}

async function surfaceVar(name) {
  return page.evaluate((property) => {
    const surface = document.querySelector('.a2ui-surface')
    return surface ? surface.style.getPropertyValue(property) : ''
  }, name)
}

async function clickByText(selector, text, rootSelector = '') {
  const handle = await page.evaluateHandle(
    (sel, expected, scopeSel) => {
      const scope = scopeSel ? document.querySelector(scopeSel) : document
      if (!scope) return null
      const elements = Array.from(scope.querySelectorAll(sel))
      return (
        elements.find((element) => (element.textContent || '').trim() === expected) ||
        elements.find((element) => (element.textContent || '').trim().includes(expected)) ||
        null
      )
    },
    selector,
    text,
    rootSelector
  )
  const element = handle.asElement()
  if (!element) throw new Error(`未找到文本为「${text}」的元素：${selector}${rootSelector ? ` @ ${rootSelector}` : ''}`)
  await element.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest' }))
  await sleep(80)
  await element.click()
  await sleep(140)
}

async function clickSelectors(selector) {
  const element = await page.$(selector)
  if (!element) throw new Error(`未找到元素：${selector}`)
  await element.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest' }))
  await sleep(80)
  await element.click()
  await sleep(160)
}

async function typeInto(selector, text, { clear = false } = {}) {
  const element = await page.$(selector)
  if (!element) throw new Error(`未找到输入元素：${selector}`)
  await element.evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'nearest' }))
  await sleep(80)
  await element.click()
  await sleep(60)
  if (clear) {
    // Use the native value setter + input event; OS keyboard select-all
    // shortcuts differ between macOS/Linux and are fragile in headless Chrome.
    await element.evaluate((el) => {
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
      setter?.call(el, '')
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await sleep(180)
  }
  await page.keyboard.type(text, { delay: 25 })
  await sleep(180)
}

async function captureViewport(name, height) {
  fs.mkdirSync(SHOT_DIR, { recursive: true })
  const previous = page.viewport()
  if (height && height !== previous.height) {
    await page.setViewport({ ...previous, height: Math.min(Math.max(Math.ceil(height), 500), 5000) })
    await sleep(350)
  }
  await page.evaluate(() => {
    const scroller = document.querySelector('.taro_page')
    if (scroller) scroller.scrollTop = 0
  })
  await sleep(200)
  await page.screenshot({ path: path.join(SHOT_DIR, name) })
  if (height && height !== previous.height) {
    await page.setViewport(previous)
    await sleep(280)
  }
  console.log(`  · 截图 ${name}`)
}

async function captureFull(name) {
  const height = await page.evaluate(() => {
    const demo = document.querySelector('.demo-page')
    const scroller = document.querySelector('.taro_page')
    return Math.ceil(Math.max(demo ? demo.getBoundingClientRect().height : 0, scroller ? scroller.scrollHeight : 0, 844))
  })
  await captureViewport(name, height)
}

async function captureFocused(name, selector, height = 1100) {
  fs.mkdirSync(SHOT_DIR, { recursive: true })
  const previous = page.viewport()
  await page.setViewport({ ...previous, height })
  await sleep(300)
  await page.evaluate((sel) => {
    const scroller = document.querySelector('.taro_page')
    const target = document.querySelector(sel)
    if (!scroller || !target) return
    const top = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop
    const desired = Math.max(0, top - 14)
    // 仅在最大滚动距离不足时临时垫高底部，保证目标卡片对齐顶部且不留大片空白。
    let spacer = document.getElementById('e2e-scroll-spacer')
    if (!spacer) {
      spacer = document.createElement('div')
      spacer.id = 'e2e-scroll-spacer'
      spacer.style.height = '0px'
      scroller.appendChild(spacer)
    }
    const maxScroll = scroller.scrollHeight - scroller.clientHeight
    spacer.style.height = `${Math.max(0, desired - maxScroll) + 12}px`
    scroller.scrollTop = desired
  }, selector)
  await sleep(250)
  await page.screenshot({ path: path.join(SHOT_DIR, name) })
  await page.evaluate(() => {
    const spacer = document.getElementById('e2e-scroll-spacer')
    if (spacer) spacer.remove()
  })
  await page.setViewport(previous)
  await sleep(250)
  console.log(`  · 截图 ${name}`)
}

async function captureByText(name, text) {
  fs.mkdirSync(SHOT_DIR, { recursive: true })
  const found = await page.evaluate((text) => {
    const scroller = document.querySelector('.taro_page')
    const normalize = (value) => (value || '').replace(/\s+/g, ' ').trim()
    const target = [...document.querySelectorAll('.a2ui-text')].find((element) => normalize(element.innerText) === text)
    if (!scroller || !target) return false
    const top = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop
    scroller.scrollTop = Math.max(0, top - 90)
    return true
  }, text)
  if (!found) throw new Error(`截图目标文本未找到：${text}`)
  await sleep(350)
  await page.screenshot({ path: path.join(SHOT_DIR, name) })
  console.log(`  · 截图 ${name}`)
}

async function main() {
  fs.mkdirSync(SHOT_DIR, { recursive: true })
  fs.mkdirSync(path.dirname(RESULTS_FILE), { recursive: true })
  browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none']
  })
  page = await browser.newPage()
  page.setDefaultTimeout(15000)
  await page.setViewport({ width: VIEW_WIDTH, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const errors = []
  page.on('console', async (message) => {
    if (message.type() !== 'error') return
    const parts = []
    for (const arg of message.args()) {
      try {
        parts.push(
          await arg.evaluate((value) => {
            if (value instanceof Error) return value.stack || value.message
            return typeof value === 'string' ? value : JSON.stringify(value)
          })
        )
      } catch (error) {
        parts.push('[unserializable]')
      }
    }
    errors.push(parts.join(' ') || message.text())
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))

  console.log('1. 加载 Taro 3 H5 生产产物')
  await page.goto(BASE_URL, { waitUntil: 'networkidle0', timeout: 30000 })
  await page.waitForSelector('.a2ui-surface .a2ui-card', { timeout: 20000 })
  await waitUntil(() => page.evaluate(() => Boolean(window.__A2UI_DEMO__ && window.__A2UI_DEMO__.session)), '演示 session 就绪')
  await sleep(500)
  check('页面标题为 A2UI · Taro 3', (await page.title()) === 'A2UI · Taro 3')
  await page.evaluate(() => {
    const panels = document.querySelectorAll('.a2ui-tab-panel')
    const names = ['scene', 'gallery', 'form']
    panels.forEach((panel, index) => {
      if (names[index]) panel.setAttribute('data-test-panel', names[index])
    })
  })

  console.log('2. 首屏结构、主题变量与 px -> rem 运行时转换')
  const initial = await page.evaluate(() => {
    const surface = document.querySelector('.a2ui-surface')
    const pageEl = document.querySelector('.demo-page')
    const card = document.querySelector('.a2ui-card')
    const icon = document.querySelector('.a2ui-icon')
    const cardStyle = getComputedStyle(card)
    const iconStyle = getComputedStyle(icon)
    return {
      surfacePrimary: surface.style.getPropertyValue('--a2ui-color-primary'),
      pagePrimary: pageEl.style.getPropertyValue('--a2ui-color-primary'),
      surfaceFontSize: surface.style.getPropertyValue('--a2ui-font-size-md'),
      surfaceRadius: surface.style.getPropertyValue('--a2ui-radius-lg'),
      surfaceShadow: surface.style.getPropertyValue('--a2ui-shadow-card'),
      rootFontSize: parseFloat(getComputedStyle(document.documentElement).fontSize),
      cardRadius: parseFloat(cardStyle.borderTopLeftRadius),
      cardPadding: parseFloat(cardStyle.paddingLeft),
      cardBackground: cardStyle.backgroundColor,
      iconWidth: icon.getBoundingClientRect().width,
      iconMask: iconStyle.webkitMaskImage || iconStyle.maskImage || '',
      text: surface.innerText,
      cards: document.querySelectorAll('.a2ui-card').length,
      icons: document.querySelectorAll('.a2ui-icon').length,
      tabs: document.querySelectorAll('.a2ui-tab').length
    }
  })
  check('Surface 与宿主页面共享同一套主题变量', initial.surfacePrimary === '#2563eb' && initial.pagePrimary === '#2563eb')
  check('主题字号/圆角/阴影 Token 在 H5 运行时转换为 rem 并可被组件继承', /^0\.7rem$/.test(initial.surfaceFontSize) && initial.surfaceRadius === '0.7rem' && initial.surfaceShadow.includes('rem'), JSON.stringify({ font: initial.surfaceFontSize, radius: initial.surfaceRadius, shadow: initial.surfaceShadow }))
  const expectedFontPx = (28 / DESIGN_WIDTH) * VIEW_WIDTH
  check('卡片字号/圆角/内边距与 750 设计稿缩放一致（约 14.56px）', Math.abs(initial.cardRadius - expectedFontPx) < 0.3 && Math.abs(initial.cardPadding - expectedFontPx) < 0.3, `${initial.cardRadius}px / ${initial.cardPadding}px`)
  check('卡片使用主题表面色', initial.cardBackground === 'rgb(255, 255, 255)', initial.cardBackground)
  check('图标以 CSS mask + SVG data URI 渲染，尺寸随设计稿缩放', initial.iconMask.startsWith('url("data:image/svg+xml') && Math.abs(initial.iconWidth - (40 / DESIGN_WIDTH) * VIEW_WIDTH) < 0.6, `mask=${initial.iconMask.slice(0, 32)} width=${initial.iconWidth}`)
  check('场景数据绑定文本正常渲染（问候、指标、金额）', initial.text.includes('下午好，体验官') && initial.text.includes('为你精选') && initial.text.includes('¥1,280'))
  check('模板 List 将 3 条目的地渲染为卡片', ['松间温泉 · 山野疗愈', '云上书房 · 灵感夜谈', '港湾晚宴 · 主厨餐桌'].every((name) => initial.text.includes(name)))
  check('界面包含 18 组件演示所需的卡片、图标与 3 个 Tab', initial.cards >= 4 && initial.icons >= 4 && initial.tabs === 3, `cards=${initial.cards} icons=${initial.icons} tabs=${initial.tabs}`)
  check('初始 A2UI 数据模型 runtime 为 Taro 3', (await model('/ui/runtime')) === 'Taro 3')
  await captureFull('h5-aurora-home.png')

  console.log('3. 主题切换（松石青 / 曜石黑 / 云境蓝）与圆角覆盖')
  await clickSelectors('.demo-theme-option[data-theme-key="midnight"]')
  await waitUntil(async () => (await surfaceVar('--a2ui-color-background')) === '#0a1120', 'midnight 主题变量生效')
  await waitModel('/ui/themeName', '曜石黑')
  const dark = await page.evaluate(() => {
    const card = document.querySelector('.a2ui-card')
    const pageEl = document.querySelector('.demo-page')
    return {
      cardBg: getComputedStyle(card).backgroundColor,
      pageText: pageEl.innerText,
      surfaceText: document.querySelector('.a2ui-surface').innerText,
      active: document.querySelector('.demo-theme-option.is-active')?.getAttribute('data-theme-key'),
      textVar: document.querySelector('.a2ui-surface').style.getPropertyValue('--a2ui-color-text')
    }
  })
  check('曜石黑主题同步到数据模型、组件表面色与激活态', dark.active === 'midnight' && dark.cardBg === 'rgb(18, 28, 48)' && dark.textVar === '#f2f6ff' && dark.surfaceText.includes('曜石黑'), `cardBg=${dark.cardBg} textVar=${dark.textVar}`)
  check('曜石黑主题下 A2UI 数据绑定文案正确回显', dark.surfaceText.includes('曜石黑') && dark.pageText.includes('下午好，体验官'))
  await captureFull('h5-midnight-home.png')

  await clickSelectors('.demo-theme-option[data-theme-key="jade"]')
  await waitUntil(async () => (await surfaceVar('--a2ui-color-primary')) === '#0f766e', 'jade 主题变量生效')
  await waitModel('/ui/themeName', '松石青')
  // .demo-page 对背景色有 240ms 过渡，等待计算样式稳定后再断言。
  await waitUntil(
    () => page.evaluate(() => getComputedStyle(document.querySelector('.demo-page')).backgroundColor === 'rgb(241, 247, 244)'),
    '松石青页面背景过渡完成'
  )
  const jade = await page.evaluate(() => {
    const pageEl = document.querySelector('.demo-page')
    return {
      background: pageEl.style.getPropertyValue('--a2ui-color-background'),
      bgComputed: getComputedStyle(pageEl).backgroundColor,
      active: document.querySelector('.demo-theme-option.is-active')?.getAttribute('data-theme-key')
    }
  })
  check('松石青主题变量与宿主背景色同步', jade.active === 'jade' && jade.background === '#f1f7f4' && jade.bgComputed === 'rgb(241, 247, 244)', JSON.stringify(jade))
  await captureFull('h5-jade-home.png')

  await clickSelectors('.demo-theme-option[data-theme-key="aurora"]')
  await waitUntil(async () => (await surfaceVar('--a2ui-color-primary')) === '#2563eb', 'aurora 主题恢复')
  await waitModel('/ui/themeName', '云境蓝')

  const baseRadius = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.a2ui-card')).borderTopLeftRadius))
  await clickSelectors('.demo-radius-chip[data-radius-key="compact"]')
  await waitUntil(async () => (await surfaceVar('--a2ui-radius-lg')) === '0.5rem', '紧凑圆角生效')
  const compactRadius = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.a2ui-card')).borderTopLeftRadius))
  check('紧凑圆角覆盖实时改变卡片 border-radius', compactRadius < baseRadius && Math.abs(compactRadius - (20 / DESIGN_WIDTH) * VIEW_WIDTH) < 0.3, `${baseRadius}px -> ${compactRadius}px`)
  await clickSelectors('.demo-radius-chip[data-radius-key="round"]')
  await waitUntil(async () => (await surfaceVar('--a2ui-radius-lg')) === '0.9rem', '圆润圆角生效')
  const roundRadius = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.a2ui-card')).borderTopLeftRadius))
  check('圆润圆角覆盖实时改变卡片 border-radius', roundRadius > baseRadius, `${baseRadius}px -> ${roundRadius}px`)
  await clickSelectors('.demo-radius-chip[data-radius-key="standard"]')
  await waitUntil(async () => (await surfaceVar('--a2ui-radius-lg')) === '0.7rem', '标准圆角恢复')

  console.log('4. Tabs 切换与组件画廊交互')
  check('切换前表单提交按钮为禁用态（A2UI @checks 驱动）', (await buttonDisabledByText('提交预约', '[data-test-panel="form"]')) === 'true')
  await clickByText('.a2ui-tab', '组件画廊')
  await waitUntil(() => page.evaluate(() => document.querySelectorAll('.a2ui-tab')[1].getAttribute('aria-selected') === 'true'), '画廊 Tab 激活')
  const panels = await page.evaluate(() => Array.from(document.querySelectorAll('.a2ui-tab-panel')).map((panel) => getComputedStyle(panel).display))
  check('Tabs 面板显示切换（场景隐藏、画廊显示）', panels[0] === 'none' && panels[1] !== 'none' && panels[2] === 'none', JSON.stringify(panels))
  await captureFull('h5-gallery-aurora.png')

  await typeInto('[data-test-panel="gallery"] .a2ui-field-input input', 'Nova')
  await waitModel('/profile/name', 'Nova')
  check('画廊 TextField 输入实时写回 /profile/name', (await page.$eval('[data-test-panel="gallery"] .a2ui-field-input input', (el) => el.value)) === 'Nova')

  await typeInto('[data-test-panel="gallery"] .a2ui-choice-search input', '智能')
  await waitUntil(() => page.evaluate(() => {
    const chips = Array.from(document.querySelectorAll('[data-test-panel="gallery"] .a2ui-chip'))
    return chips.length === 1 && chips[0].textContent.trim() === '智能体'
  }), 'ChoicePicker 搜索过滤为 1 项')
  check('ChoicePicker 可搜索筛选：输入「智能」只显示智能体', true)
  await clickByText('[data-test-panel="gallery"] .a2ui-chip', '智能体')
  await waitModel('/profile/interests', ['design', 'agent'])
  check('ChoicePicker 多选：保留已选项 design 并加入 agent', true)
  await typeInto('[data-test-panel="gallery"] .a2ui-choice-search input', '', { clear: true })
  await waitUntil(() => page.evaluate(() => document.querySelectorAll('[data-test-panel="gallery"] .a2ui-chip').length === 4), '恢复全部 4 个选项')
  const chipStates = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-test-panel="gallery"] .a2ui-chip')).map((chip) => ({
      text: chip.textContent.trim(),
      pressed: chip.getAttribute('aria-pressed')
    }))
  )
  check('ChoicePicker 恢复全部选项且选中态正确（design、agent）', chipStates.find((item) => item.text === '界面设计')?.pressed === 'true' && chipStates.find((item) => item.text === '智能体')?.pressed === 'true' && chipStates.find((item) => item.text === '前端工程')?.pressed === 'false', JSON.stringify(chipStates))

  // Taro H5 的 Slider 仅监听触摸手势；用 CDP 真实触摸拖拽把 2500 拖到更高比例。
  const sliderGeometry = await page.evaluate(() => {
    const slider = document.querySelector('[data-test-panel="gallery"] .a2ui-slider-control')
    slider.scrollIntoView({ block: 'center' })
    const inner = slider.querySelector('.weui-slider__inner')
    const handler = slider.querySelector('.weui-slider__handler')
    const innerRect = inner.getBoundingClientRect()
    const handlerRect = handler.getBoundingClientRect()
    return {
      startX: handlerRect.left + handlerRect.width / 2,
      startY: handlerRect.top + handlerRect.height / 2,
      endX: innerRect.left + innerRect.width * 0.82,
      width: innerRect.width,
      valueBefore: document.querySelector('[data-test-panel="gallery"] .a2ui-slider-value')?.textContent
    }
  })
  await sleep(200)
  const touch = await page.touchscreen.touchStart(sliderGeometry.startX, sliderGeometry.startY)
  for (let step = 1; step <= 8; step += 1) {
    await touch.move(sliderGeometry.startX + ((sliderGeometry.endX - sliderGeometry.startX) * step) / 8, sliderGeometry.startY)
    await sleep(35)
  }
  await touch.end()
  await sleep(250)
  const sliderAfter = await page.evaluate(() => ({
    value: window.__A2UI_DEMO__.session.getSurfaceSnapshot('showcase').dataModel.profile.budget,
    label: document.querySelector('[data-test-panel="gallery"] .a2ui-slider-value')?.textContent
  }))
  check(
    'Slider 真实触摸拖拽后写回 /profile/budget 并更新数值标签',
    typeof sliderAfter.value === 'number' && sliderAfter.value > 2500 && sliderAfter.value <= 5000 && sliderAfter.value % 500 === 0 && sliderAfter.label === String(sliderAfter.value),
    `${sliderGeometry.valueBefore} -> ${JSON.stringify(sliderAfter)} (width=${sliderGeometry.width})`
  )

  const agreeBox = '[data-test-panel="gallery"] .a2ui-check-row'
  await clickSelectors(agreeBox)
  await waitModel('/profile/agree', false)
  check('CheckBox 点击切换 /profile/agree 为 false 并更新 aria-checked', (await page.$eval(agreeBox, (el) => el.getAttribute('aria-checked'))) === 'false')

  await captureFocused('h5-gallery-filled.png', '.a2ui-tabs-bar', 1200)
  await captureByText('h5-gallery-media.png', '媒体与分隔')
  await captureByText('h5-catalog-matrix.png', '全部 18 个 Basic Catalog 组件')

  await clickByText('.a2ui-tab', '场景体验')
  await waitUntil(() => page.evaluate(() => document.querySelectorAll('.a2ui-tab')[0].getAttribute('aria-selected') === 'true'), '场景 Tab 激活')
  check('回到场景 Tab 后面板重新显示', (await page.evaluate(() => getComputedStyle(document.querySelectorAll('.a2ui-tab-panel')[0]).display)) !== 'none')

  console.log('5. Modal 弹层：事件触发、子节点模板、表单动作与关闭')
  await clickSelectors('.a2ui-modal-trigger .a2ui-button')
  await page.waitForSelector('.a2ui-modal-overlay .a2ui-modal-sheet', { timeout: 5000 })
  const modalInfo = await page.evaluate(() => {
    const overlay = document.querySelector('.a2ui-modal-overlay')
    const sheet = document.querySelector('.a2ui-modal-sheet')
    const overlayStyle = getComputedStyle(overlay)
    const sheetStyle = getComputedStyle(sheet)
    return {
      role: sheet.getAttribute('role'),
      ariaModal: sheet.getAttribute('aria-modal'),
      ariaLabel: sheet.getAttribute('aria-label'),
      position: overlayStyle.position,
      zIndex: overlayStyle.zIndex,
      overlayBg: overlayStyle.backgroundColor,
      sheetBg: sheetStyle.backgroundColor,
      sheetRadius: sheetStyle.borderTopLeftRadius,
      text: sheet.innerText
    }
  })
  check('Modal 打开后显示原生 View 弹层（fixed、z-index 900、role=dialog）', modalInfo.role === 'dialog' && modalInfo.ariaModal === 'true' && modalInfo.ariaLabel === '弹窗内容' && modalInfo.position === 'fixed' && modalInfo.zIndex === '900', JSON.stringify(modalInfo).slice(0, 200))
  check('弹层使用当前主题的遮罩/表面色/圆角 Token', modalInfo.overlayBg === 'rgba(15, 23, 42, 0.48)' && modalInfo.sheetBg === 'rgb(255, 255, 255)' && parseFloat(modalInfo.sheetRadius) > 10, `${modalInfo.overlayBg} / ${modalInfo.sheetBg} / ${modalInfo.sheetRadius}`)
  check('Modal 内容节点渲染日期时间、方案选择器与确认按钮', modalInfo.text.includes('到访日期与时间') && modalInfo.text.includes('2026-12-29') && modalInfo.text.includes('15:00') && modalInfo.text.includes('确认预订'))
  await clickByText('.a2ui-chip', '深度体验', '.a2ui-modal-sheet')
  await waitModel('/quick/plan', ['deep'])
  await captureViewport('h5-booking-modal.png')

  await clickByText('.a2ui-button', '确认预订', '.a2ui-modal-sheet')
  await waitUntil(() => page.evaluate(() => (document.querySelector('.a2ui-modal-sheet')?.innerText || '').includes('已为你保留 2026-12-29 15:00 的深度体验名额')), '模拟 Agent 回写 quick/status')
  const quickStatus = await model('/quick/status')
  check('Modal 确认触发 quick_confirm action，Agent 回写并即时显示名额信息', String(quickStatus).includes('2026-12-29 15:00') && String(quickStatus).includes('深度体验'), String(quickStatus))
  await clickSelectors('.a2ui-modal-close')
  await waitUntil(() => page.evaluate(() => !document.querySelector('.a2ui-modal-overlay')), 'Modal 关闭')
  check('关闭按钮收起弹层 DOM', true)

  console.log('6. 表单校验、action 上下文、Agent 回写与重置')
  await clickByText('.a2ui-tab', '表单校验')
  await waitUntil(() => page.evaluate(() => document.querySelectorAll('.a2ui-tab')[2].getAttribute('aria-selected') === 'true'), '表单 Tab 激活')
  const form = '[data-test-panel="form"]'
  const disabledInitial = await buttonDisabledByText('提交预约', form)
  check('表单初始：提交按钮 aria-disabled=true', disabledInitial === 'true', disabledInitial)
  check('表单初始：同意项未勾选并展示校验错误', (await page.$eval(`${form} .a2ui-check-row`, (el) => el.getAttribute('aria-checked'))) === 'false' && (await page.$eval(form, (el) => el.innerText)).includes('请先同意预约说明'))

  await typeInto(`${form} .a2ui-field-input input[placeholder="请输入姓名"]`, '林克')
  await waitModel('/booking/name', '林克')
  check('姓名输入写回模型，但误填邮箱与未同意时提交仍禁用', (await buttonDisabledByText('提交预约', form)) === 'true')

  await typeInto(`${form} .a2ui-field-input input[placeholder="name@example.com"]`, 'not-an-email')
  await waitModel('/booking/email', 'not-an-email')
  await waitUntil(() => page.evaluate((sel) => (document.querySelector(sel)?.innerText || '').includes('邮箱格式似乎不正确'), form), '邮箱格式错误提示')
  check('邮箱校验失败：展示 @checks 消息且保持禁用', (await buttonDisabledByText('提交预约', form)) === 'true')

  await typeInto(`${form} .a2ui-field-input input[placeholder="name@example.com"]`, 'link@example.com', { clear: true })
  await waitModel('/booking/email', 'link@example.com')
  await waitUntil(() => page.evaluate((sel) => !(document.querySelector(sel)?.innerText || '').includes('邮箱格式似乎不正确'), form), '邮箱错误清除')
  check('合法邮箱清除错误，但未同意预约说明时仍锁定', (await buttonDisabledByText('提交预约', form)) === 'true')

  await clickByText(`${form} .a2ui-choice-row`, '摄影记录')
  await waitModel('/booking/addons', ['window', 'photo'])
  check('表单 ChoicePicker 多选写回 /booking/addons', true)

  await clickSelectors(`${form} .a2ui-check-row`)
  await waitModel('/booking/agree', true)
  await waitUntil(async () => (await buttonDisabledByText('提交预约', form)) === 'false', '提交按钮解锁')
  check('勾选同意项后布尔校验通过、提交按钮解锁', (await page.$eval(`${form} .a2ui-check-row`, (el) => el.getAttribute('aria-checked'))) === 'true' && !(await page.$eval(form, (el) => el.innerText)).includes('请先同意预约说明'))

  await clickByText('.a2ui-button', '提交预约', form)
  await waitUntil(() => page.evaluate((sel) => (document.querySelector(sel)?.innerText || '').includes('预约已提交'), form), 'Agent 回写预约状态')
  const booking = await page.evaluate(() => window.__A2UI_DEMO__.session.getSurfaceSnapshot('showcase').dataModel.booking)
  const formText = await page.$eval(form, (el) => el.innerText)
  check('提交 action → mock Agent → updateDataModel：预约状态即时显示', String(booking.status).includes('林克') && String(booking.status).includes('link@example.com') && formText.includes('预约已提交') && formText.includes('确认邮件将发送至 link@example.com'), String(booking.status).slice(0, 120))
  check('提交后数据模型保留最新输入（姓名/邮箱/附加项/同意）', booking.name === '林克' && booking.email === 'link@example.com' && JSON.stringify(booking.addons) === JSON.stringify(['window', 'photo']) && booking.agree === true)
  await captureFocused('h5-form-submitted.png', `${form} .a2ui-card`, 1000)

  await clickByText('.a2ui-button', '重置表单', form)
  await waitModel('/booking/name', '')
  await waitUntil(async () => (await buttonDisabledByText('提交预约', form)) === 'true', '重置后按钮重新禁用')
  const resetState = await page.evaluate((sel) => ({
    data: window.__A2UI_DEMO__.session.getSurfaceSnapshot('showcase').dataModel.booking,
    nameValue: document.querySelector(`${sel} .a2ui-field-input input[placeholder="请输入姓名"]`).value,
    text: document.querySelector(sel).innerText
  }), form)
  check('重置表单：字段清空、状态回写、校验错误重现并重新锁定', resetState.nameValue === '' && resetState.data.agree === false && resetState.data.email === '' && resetState.text.includes('表单已重置，请重新填写。') && resetState.text.includes('请先同意预约说明'))

  await clickByText('.a2ui-tab', '场景体验')
  await sleep(250)
  check('浏览器 console 无 error 且无未捕获异常', errors.length === 0, errors.slice(0, 3).join(' | '))
  results.ok = true
  results.failure = null
  results.consoleErrors = errors
  console.log(`\n全部通过：${checksPassed} 项检查`)
}

async function buttonDisabledByText(text, rootSelector) {
  return page.evaluate(
    (label, scopeSel) => {
      const scope = document.querySelector(scopeSel)
      if (!scope) return null
      const button = Array.from(scope.querySelectorAll('.a2ui-button')).find((el) => (el.textContent || '').trim() === label)
      return button ? button.getAttribute('aria-disabled') : null
    },
    text,
    rootSelector
  )
}

try {
  await main()
} catch (error) {
  results.ok = false
  results.failure = error && error.stack ? error.stack : String(error)
  results.consoleErrors = results.consoleErrors || []
  console.error('\n验收失败：', error && error.message ? error.message : error)
  if (page) {
    try {
      fs.mkdirSync(path.join(root, '.e2e'), { recursive: true })
      await page.screenshot({ path: path.join(root, '.e2e/failure.png') })
      const collected = await page.evaluate(() => ({
        surfaceText: (document.querySelector('.a2ui-surface')?.innerText || '').slice(0, 800)
      }))
      console.error('当前页面文本片段：', collected.surfaceText.slice(0, 400))
    } catch (shotError) {
      // ignore diagnostics failure
    }
  }
  process.exitCode = 1
} finally {
  results.passed = checksPassed
  fs.mkdirSync(path.dirname(RESULTS_FILE), { recursive: true })
  fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2) + '\n')
  if (browser) await browser.close().catch(() => {})
}
