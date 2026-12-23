import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'
import { createA2uiSession, BASIC_CATALOG_ID } from '../dist/core/index.js'
import { createShowcaseMessages } from '../examples/demo-app/src/demo/demo-data.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const schemaDir = path.join(root, 'schemas/upstream')
const fixtureDir = path.join(root, 'tests/conformance/fixtures')
const basicValidationId = 'https://a2ui.org/conformance/basic-validation.json'

function createAjv() {
  const ajv = new Ajv2020({ strict: false, allErrors: true })
  addFormats(ajv)
  for (const relative of [
    'v1_0/common_types.json',
    'v1_0/agent_to_renderer.json',
    'v1_0/renderer_to_agent.json',
    'v1_0/catalog_definition.json',
    'catalogs/basic/v1/catalog.json'
  ]) {
    ajv.addSchema(JSON.parse(fs.readFileSync(path.join(schemaDir, relative), 'utf8')))
  }
  const basicValidationSchema = JSON.parse(
    fs.readFileSync(path.join(schemaDir, 'conformance/test_v10_basic_validation_schema.json'), 'utf8')
  )
  basicValidationSchema.$id = basicValidationId
  ajv.addSchema(basicValidationSchema)
  return ajv
}

const ajv = createAjv()
const validateInbound = ajv.getSchema('https://a2ui.org/specification/v1_0/agent_to_renderer.json')
const validateOutbound = ajv.getSchema('https://a2ui.org/specification/v1_0/renderer_to_agent.json')
const validateCatalog = ajv.getSchema('https://a2ui.org/specification/v1_0/catalog_definition.json')

test('vendored official schemas and Basic Catalog compile', () => {
  assert.equal(typeof validateInbound, 'function')
  assert.equal(typeof validateOutbound, 'function')
  assert.equal(typeof validateCatalog, 'function')
  const catalog = JSON.parse(fs.readFileSync(path.join(schemaDir, 'catalogs/basic/v1/catalog.json'), 'utf8'))
  assert.equal(catalog.catalogId, BASIC_CATALOG_ID)
  assert.equal(validateCatalog(catalog), true, JSON.stringify(validateCatalog.errors || [], null, 2))
})

test('selected official schema fixtures match their expected validity', () => {
  const files = fs.readdirSync(fixtureDir).filter((name) => name.endsWith('.json')).sort()
  // Schema-shape fixtures only; official catalog-aware cases (e.g. Button
  // deprecated props, Tabs non-empty items) require catalog validation and
  // remain part of the broader v0.2 conformance work.
  assert.ok(files.length >= 2)
  let cases = 0
  for (const file of files) {
    const fixture = JSON.parse(fs.readFileSync(path.join(fixtureDir, file), 'utf8'))
    const validate = fixture.schema === 'renderer_to_agent.json' ? validateOutbound : validateInbound
    assert.equal(typeof validate, 'function', `${file}: unknown schema ${fixture.schema}`)
    for (const item of fixture.tests || []) {
      cases += 1
      const actual = Boolean(validate(item.data))
      assert.equal(
        actual,
        item.valid,
        `${file}: ${item.description}\n${JSON.stringify(validate.errors || [], null, 2)}`
      )
    }
  }
  assert.ok(cases >= 18)
})

test('renderer outbound action, rendererFunctionResponse and callAgentFunction match official schema', async () => {
  const outbound = []
  const session = createA2uiSession({ agentTimeout: 1000 })
  session.onOutbound((envelope) => outbound.push(envelope))
  session.ingest({
    version: '1.0',
    createSurface: {
      surfaceId: 's',
      catalogId: BASIC_CATALOG_ID,
      dataModel: { name: 'Ada' },
      components: [
        { id: 'root', component: 'Column', children: ['event', 'remote'] },
        { id: 'event', component: 'Button', child: 't1', action: { event: { name: 'submit', context: { name: { '@path': '/name' } } } } },
        { id: 'remote', component: 'Button', child: 't2', action: { functionCall: { '@call': 'weatherFor', args: { city: { '@path': '/name' } } } } },
        { id: 't1', component: 'Text', text: 'Submit' },
        { id: 't2', component: 'Text', text: 'Weather' }
      ]
    }
  })
  const actionEnvelope = session.dispatchAction('s', 'event')
  assert.equal(validateOutbound(actionEnvelope), true, JSON.stringify(validateOutbound.errors, null, 2))
  const pending = session.dispatchAction('s', 'remote')
  const callEnvelope = outbound.find((item) => item.callAgentFunction)
  assert.ok(callEnvelope)
  assert.equal(validateOutbound(callEnvelope), true, JSON.stringify(validateOutbound.errors, null, 2))
  session.ingest({
    version: '1.0',
    agentFunctionResponse: { functionCallId: callEnvelope.callAgentFunction.functionCallId, value: { temperature: 21 } }
  })
  assert.deepEqual(await pending, { ok: true, value: { temperature: 21 } })

  session.ingest({
    version: '1.0',
    callRendererFunction: {
      functionCallId: 'renderer-1',
      callFunction: { '@call': 'formatNumber', catalogId: BASIC_CATALOG_ID, args: { value: 1234.5, decimals: 1, locale: 'en-US' } }
    }
  })
  const response = outbound.find((item) => item.rendererFunctionResponse)
  assert.ok(response)
  assert.equal(validateOutbound(response), true, JSON.stringify(validateOutbound.errors, null, 2))
  const messages = createShowcaseMessages()
  assert.ok(messages.length > 0)
  let validatedComponents = 0
  function validateComponents(value) {
    if (!value || typeof value !== 'object') return
    if (Array.isArray(value.components)) {
      for (const component of value.components) {
        if (!component || !component.component) continue
        const validate = ajv.getSchema(`${basicValidationId}#/components/${component.component}`)
        if (!validate) continue
        validatedComponents += 1
        assert.equal(
          validate(component),
          true,
          `${component.id} (${component.component}): ${JSON.stringify(validate.errors || [], null, 2)}`
        )
      }
    }
    for (const child of Object.values(value)) validateComponents(child)
  }
  for (const message of messages) {
    assert.equal(
      validateInbound(message),
      true,
      `${Object.keys(message).join(',')}: ${JSON.stringify(validateInbound.errors || [], null, 2)}`
    )
    validateComponents(message)
  }
  assert.ok(validatedComponents > 100, `expected demo components to be validated, got ${validatedComponents}`)
})

test('agentFunctionResponse inbound envelopes with value or error match official schema', () => {
  const session = createA2uiSession()
  const outbound = []
  session.onOutbound((envelope) => outbound.push(envelope))
  session.ingest({
    version: '1.0',
    createSurface: {
      surfaceId: 's',
      catalogId: BASIC_CATALOG_ID,
      components: [
        { id: 'root', component: 'Column', children: ['remote'] },
        { id: 'remote', component: 'Button', child: 't', action: { functionCall: { '@call': 'agentFn', args: {} } } },
        { id: 't', component: 'Text', text: 'Go' }
      ]
    }
  })
  session.dispatchAction('s', 'remote')
  const firstId = outbound[0].callAgentFunction.functionCallId
  const okEnvelope = { version: '1.0', agentFunctionResponse: { functionCallId: firstId, value: { ok: true } } }
  assert.equal(validateInbound(okEnvelope), true, JSON.stringify(validateInbound.errors, null, 2))
  session.ingest(okEnvelope)

  session.dispatchAction('s', 'remote')
  const secondId = outbound[1].callAgentFunction.functionCallId
  const errorEnvelope = {
    version: '1.0',
    agentFunctionResponse: { functionCallId: secondId, error: { code: 'UNKNOWN_FUNCTION', message: 'service unavailable' } }
  }
  assert.equal(validateInbound(errorEnvelope), true, JSON.stringify(validateInbound.errors, null, 2))
  session.ingest(errorEnvelope)
})

test('renderer timeout error envelope matches official schema', async () => {
  const outbound = []
  const session = createA2uiSession({ agentTimeout: 15 })
  session.onOutbound((envelope) => outbound.push(envelope))
  session.ingest({
    version: '1.0',
    createSurface: {
      surfaceId: 's',
      catalogId: BASIC_CATALOG_ID,
      components: [
        { id: 'root', component: 'Column', children: ['remote'] },
        { id: 'remote', component: 'Button', child: 't', action: { functionCall: { '@call': 'slowAgent', args: {} } } },
        { id: 't', component: 'Text', text: 'Go' }
      ]
    }
  })
  const result = await session.dispatchAction('s', 'remote')
  assert.equal(result.ok, false)
  const errorEnvelope = outbound.find((item) => item.error)
  assert.ok(errorEnvelope)
  assert.equal(validateOutbound(errorEnvelope), true, JSON.stringify(validateOutbound.errors, null, 2))
})

test('strict runtime validation matches official catalog-aware Button and Tabs fixtures', () => {
  const catalogAwareDir = path.join(fixtureDir, 'catalog-aware')
  const files = fs.readdirSync(catalogAwareDir).filter((name) => name.endsWith('.json')).sort()
  assert.ok(files.length >= 2)
  let cases = 0
  for (const file of files) {
    const fixture = JSON.parse(fs.readFileSync(path.join(catalogAwareDir, file), 'utf8'))
    for (const item of fixture.tests || []) {
      cases += 1
      const session = createA2uiSession()
      const update = item.data && item.data.updateComponents
      if (update && update.surfaceId) {
        session.ingest({
          version: '1.0',
          createSurface: {
            surfaceId: update.surfaceId,
            catalogId: BASIC_CATALOG_ID,
            components: [{ id: 'base', component: 'Text', text: 'base' }]
          }
        })
      }
      const before = session.getDiagnostics().length
      session.ingest(item.data)
      const diagnostics = session.getDiagnostics().slice(before)
      const validationFailed = diagnostics.some((item) => item.code === 'VALIDATION_FAILED')
      assert.equal(
        validationFailed,
        !item.valid,
        `${file}: ${item.description}\n${JSON.stringify(diagnostics, null, 2)}`
      )
    }
  }
  assert.ok(cases >= 10)
})
