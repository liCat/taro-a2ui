import test from 'node:test'
import assert from 'node:assert/strict'
import { createA2uiSession } from '../dist/core/index.js'
import { createShowcaseMessages } from '../examples/demo-app/src/demo/demo-data.mjs'
import {
  A2UI_LLM_CATALOG_ID,
  parseA2uiContent,
  attachLlmActionAgent,
  getLlmConfig
} from '../examples/demo-app/src/demo/llm-agent.mjs'

test('Demo 静态消息覆盖全部 18 个 Basic Catalog 组件', () => {
  const expected = [
    'Text', 'Image', 'Icon', 'Video', 'AudioPlayer', 'Row', 'Column', 'List', 'Card',
    'Tabs', 'Modal', 'Divider', 'Button', 'TextField', 'CheckBox', 'ChoicePicker', 'Slider', 'DateTimeInput'
  ]
  const messages = createShowcaseMessages()
  const seen = new Set()
  function walk(value) {
    if (!value || typeof value !== 'object') return
    if (Array.isArray(value.components)) value.components.forEach((component) => seen.add(component.component))
    Object.values(value).forEach(walk)
  }
  messages.forEach(walk)
  for (const name of expected) assert.ok(seen.has(name), `missing demo component: ${name}`)
  assert.equal(seen.size >= 18, true)
})

test('LLM response normalization repairs common model mistakes into valid A2UI', () => {
  const raw = '```json\n' + JSON.stringify({
    components: [
      { id: 'title', component: 'Text', text: '周末咖啡店', variant: 'h1', weight: 'bold' },
      { id: 'icon', component: 'Icon', name: 'home', size: '30rpx' },
      { id: 'drink', component: 'ChoicePicker', label: '饮品', value: { '@path': '/drink' }, options: [{ label: '拿铁', value: 'latte' }] },
      { id: 'submit', component: 'Button', child: { id: 'submitText', component: 'Text', text: '提交' }, action: { event: { name: 'submitOrder' } } },
      { id: 'status', component: 'Text', text: '' }
    ],
    dataModel: { drink: 'latte' }
  }) + '\n```'
  const { messages, componentsCount } = parseA2uiContent(raw)
  const surface = messages[0].createSurface
  assert.equal(surface.surfaceId, 'ai')
  assert.equal(surface.catalogId, A2UI_LLM_CATALOG_ID)
  const byId = Object.fromEntries(surface.components.map((component) => [component.id, component]))
  assert.ok(byId.root)
  assert.equal(byId.root.component, 'Column')
  assert.ok(byId.root.children.includes('title'))
  assert.equal(byId.title.variant, 'body')
  assert.equal(byId.title.weight, undefined)
  assert.equal(byId.icon.size, undefined)
  assert.equal(byId.submit.child, 'submitText')
  assert.ok(byId.submitText)
  assert.deepEqual(surface.dataModel.drink, ['latte'])
  assert.deepEqual(byId.status.text, { '@path': '/status' })
  assert.equal(typeof surface.dataModel.status, 'string')
  assert.ok(componentsCount >= 7)

  const session = createA2uiSession()
  session.ingest(messages)
  const errors = session.getDiagnostics().filter((item) => item.code === 'VALIDATION_FAILED')
  assert.deepEqual(errors, [])
  assert.ok(session.getComponent('ai', 'root'))
})

test('LLM action handler writes action status into the ai surface', () => {
  const session = createA2uiSession()
  session.ingest(parseA2uiContent(JSON.stringify({
    components: [
      { id: 'root', component: 'Column', children: ['btn', 'status'] },
      { id: 'btn', component: 'Button', child: 'label', action: { event: { name: 'order', context: { size: 'large' } } } },
      { id: 'label', component: 'Text', text: '下单' },
      { id: 'status', component: 'Text', text: { '@path': '/status' } }
    ],
    dataModel: { status: '等待操作' }
  })).messages)
  const disconnect = attachLlmActionAgent(session)
  session.dispatchAction('ai', 'btn')
  const status = session.resolveComponent('ai', 'status')
  assert.match(status.props.text, /order/)
  assert.match(status.props.text, /size/)
  disconnect()
})

test('LLM config can be overridden by the host global', () => {
  globalThis.__A2UI_LLM_CONFIG__ = { endpoint: 'https://example.test/v1/chat/completions', model: 'demo-model', apiKey: 'x' }
  try {
    const cfg = getLlmConfig()
    assert.equal(cfg.endpoint, 'https://example.test/v1/chat/completions')
    assert.equal(cfg.model, 'demo-model')
    assert.equal(cfg.apiKey, 'x')
  } finally {
    delete globalThis.__A2UI_LLM_CONFIG__
  }
})
