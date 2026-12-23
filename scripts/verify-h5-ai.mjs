#!/usr/bin/env node
/**
 * Live LLM smoke + screenshots for the H5 demo.
 *
 * Prerequisites:
 *   cd examples/demo-app && npm run build:h5
 *   cd dist/build/h5 && python3 -m http.server 8765 --bind 127.0.0.1
 * Run:
 *   CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node scripts/verify-h5-ai.mjs
 *
 * Environment:
 *   H5_URL / A2UI_URL       demo URL (default http://127.0.0.1:4173/)
 *   A2UI_LLM_PROMPT         prompt sent to the real model (defaults to the demo prompt)
 *   A2UI_LLM_TIMEOUT_MS     wait timeout (default 120000)
 *   SHOT_DIR                screenshot directory (default docs/assets)
 *   RESULTS_FILE            evidence JSON path (default docs/evidence/llm-results.json)
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const URL = process.env.H5_URL || process.env.A2UI_URL || 'http://127.0.0.1:4173/'
const SHOT_DIR = process.env.SHOT_DIR || path.join(root, 'docs/assets')
const RESULTS_FILE = process.env.RESULTS_FILE || path.join(root, 'docs/evidence/llm-results.json')
const PROMPT = process.env.A2UI_LLM_PROMPT || ''
const TIMEOUT = Number(process.env.A2UI_LLM_TIMEOUT_MS || 120000)
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
fs.mkdirSync(SHOT_DIR, { recursive: true })
fs.mkdirSync(path.dirname(RESULTS_FILE), { recursive: true })

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--disable-gpu'] })
const page = await browser.newPage()
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
const consoleErrors = []
const failedRequests = []
page.on('console', (message) => {
  const location = typeof message.location === 'function' ? message.location() : null
  if (location && String(location.url || '').includes('cdn.dcloud.net.cn/img/shadow-grey.png')) return
  if (message.type() === 'error') consoleErrors.push(message.text())
})
page.on('pageerror', (error) => consoleErrors.push(String(error)))
page.on('requestfailed', (request) => {
  if (String(request.url()).includes('cdn.dcloud.net.cn/img/shadow-grey.png')) return
  failedRequests.push(`${request.url()} ${request.failure()?.errorText}`)
})

const results = { ok: false, generatedAt: new Date().toISOString(), url: URL, prompt: PROMPT, model: '', actualModel: '', componentsCount: 0, messagesCount: 0, statusText: '', consoleErrors: [], failedRequests: [] }
try {
  await page.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 })
  await page.waitForSelector('.demo-ai-panel', { timeout: 30000 })
  if (PROMPT) {
    await page.evaluate((prompt) => {
      const root = document.querySelector('.demo-ai-input')
      const input = root && (root.matches('textarea, input') ? root : root.querySelector('textarea, input'))
      if (!input) return
      const proto = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
      setter?.call(input, prompt)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }, PROMPT)
    await sleep(200)
  }
  const beforePrompt = await page.evaluate(() => {
    const root = document.querySelector('.demo-ai-input')
    const input = root && (root.matches('textarea, input') ? root : root.querySelector('textarea, input'))
    return input ? (input.value || '') : ''
  })
  await page.evaluate(() => document.querySelector('.demo-ai-panel')?.scrollIntoView({ block: 'start' }))
  await sleep(300)
  await page.screenshot({ path: path.join(SHOT_DIR, 'h5-ai-panel.png') })

  await page.evaluate(() => document.querySelector('.demo-ai-generate')?.click())
  let state = null
  const started = Date.now()
  while (Date.now() - started < TIMEOUT) {
    await sleep(500)
    state = await page.evaluate(() => {
      const demo = globalThis.__A2UI_DEMO__
      const statusText = (document.querySelector('.demo-ai-status') || {}).textContent || ''
      const errorText = (document.querySelector('.demo-ai-error') || {}).textContent || ''
      const hasRoot = Boolean(demo && demo.session && demo.session.getComponent('ai', 'root'))
      return { statusText, errorText, hasRoot, lastLlm: demo && demo.lastLlm ? demo.lastLlm : null }
    })
    if (state.errorText || state.hasRoot) break
  }
  if (!state) throw new Error('No state observed while waiting for the real LLM')
  if (state.errorText) throw new Error(`Real LLM generation failed: ${state.errorText}`)
  if (!state.hasRoot) throw new Error(`Timed out waiting for real LLM output: ${state.statusText}`)
  await sleep(900)
  const panel = await page.$('.demo-ai-panel')
  if (panel) await panel.screenshot({ path: path.join(SHOT_DIR, 'h5-ai-generated.png') })
  const snapshot = await page.evaluate(() => {
    const demo = globalThis.__A2UI_DEMO__
    const session = demo && demo.session
    const model = session && typeof session.getSurfaceSnapshot === 'function' ? session.getSurfaceSnapshot('ai') : null
    const status = session && typeof session.resolveComponent === 'function' ? session.resolveComponent('ai', 'status') : null
    return {
      dataModel: model ? model.dataModel : null,
      statusText: status && status.props ? status.props.text : '',
      lastLlm: demo && demo.lastLlm ? demo.lastLlm : null
    }
  })
  results.ok = true
  results.prompt = (snapshot.lastLlm && snapshot.lastLlm.prompt) || beforePrompt
  results.model = (snapshot.lastLlm && snapshot.lastLlm.model) || ''
  results.actualModel = (snapshot.lastLlm && snapshot.lastLlm.actualModel) || ''
  results.endpoint = (snapshot.lastLlm && snapshot.lastLlm.endpoint) || ''
  results.componentsCount = (snapshot.lastLlm && snapshot.lastLlm.componentsCount) || 0
  results.messagesCount = (snapshot.lastLlm && snapshot.lastLlm.messagesCount) || 0
  results.statusText = (snapshot.lastLlm && snapshot.lastLlm.statusText) || state.statusText
  results.aiStatusText = snapshot.statusText
  results.aiDataModel = snapshot.dataModel
  results.elapsedMs = Date.now() - started
  results.screenshots = { panel: path.join(SHOT_DIR, 'h5-ai-panel.png'), generated: path.join(SHOT_DIR, 'h5-ai-generated.png') }
  results.consoleErrors = consoleErrors
  results.failedRequests = failedRequests
  fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2) + '\n')
  console.log(JSON.stringify(results, null, 2))
} catch (error) {
  results.failure = error && error.message ? error.message : String(error)
  results.consoleErrors = consoleErrors
  results.failedRequests = failedRequests
  if (SHOT_DIR && fs.existsSync(SHOT_DIR)) {
    try {
      await page.screenshot({ path: path.join(SHOT_DIR, 'h5-ai-error.png') })
    } catch (shotError) {
      // ignore failure screenshot errors
    }
  }
  fs.writeFileSync(RESULTS_FILE, JSON.stringify(results, null, 2) + '\n')
  console.error(JSON.stringify(results, null, 2))
  process.exitCode = 1
} finally {
  await browser.close()
}
