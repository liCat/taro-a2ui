import test from 'node:test'
import assert from 'node:assert/strict'
import { createA2uiSession, BASIC_CATALOG_ID } from '../dist/core/index.js'

function createActionSurface(session, action) {
  session.ingest({
    version: '1.0',
    createSurface: {
      surfaceId: 's',
      catalogId: BASIC_CATALOG_ID,
      dataModel: { name: 'Ada', count: 3 },
      components: [
        { id: 'root', component: 'Column', children: ['run'] },
        { id: 'run', component: 'Button', child: 'label', action },
        { id: 'label', component: 'Text', text: 'Run' }
      ]
    }
  })
}

test('action.functionCall falls back to callAgentFunction and resolves agentFunctionResponse', async () => {
  const outbound = []
  const responses = []
  const session = createA2uiSession({
    onAgentFunctionResponse(outcome, meta) {
      responses.push({ outcome, meta })
    }
  })
  session.onOutbound((envelope) => outbound.push(envelope))
  createActionSurface(session, {
    functionCall: {
      '@call': 'weatherFor',
      args: { city: { '@path': '/name' }, count: { '@path': '/count' } }
    }
  })

  const pendingResult = session.dispatchAction('s', 'run')
  assert.ok(pendingResult instanceof Promise)
  assert.equal(outbound.length, 1)
  const call = outbound[0].callAgentFunction
  assert.ok(call.functionCallId)
  assert.equal(call.surfaceId, 's')
  assert.equal(call.callFunction['@call'], 'weatherFor')
  assert.equal(call.callFunction.catalogId, BASIC_CATALOG_ID)
  assert.deepEqual(call.callFunction.args, { city: 'Ada', count: 3 })
  assert.equal(session.getPendingAgentCalls('s').length, 1)
  assert.equal(session.getPendingAgentCalls('s')[0].componentId, 'run')

  // Malformed responses do not settle the pending call.
  session.ingest({ version: '1.0', agentFunctionResponse: { functionCallId: call.functionCallId, value: 1, error: { code: 'X' } } })
  session.ingest({ version: '1.0', agentFunctionResponse: { functionCallId: call.functionCallId } })
  assert.equal(session.getPendingAgentCalls('s').length, 1)
  assert.equal(session.getDiagnostics().filter((item) => item.code === 'INVALID_FUNCTION_CALL').length, 2)

  session.ingest({
    version: '1.0',
    agentFunctionResponse: { functionCallId: call.functionCallId, value: { temperature: 21 } }
  })
  const result = await pendingResult
  assert.deepEqual(result, { ok: true, value: { temperature: 21 } })
  assert.deepEqual(responses[0].outcome, { ok: true, value: { temperature: 21 } })
  assert.equal(responses[0].meta.name, 'weatherFor')
  assert.equal(session.getPendingAgentCalls().length, 0)

  // A duplicate/late response is ignored with a diagnostic.
  session.ingest({ version: '1.0', agentFunctionResponse: { functionCallId: call.functionCallId, value: null } })
  assert.equal(session.getDiagnostics().at(-1).code, 'LATE_AGENT_RESPONSE')
})

test('agentFunctionResponse errors settle pending calls with structured errors', async () => {
  const session = createA2uiSession()
  createActionSurface(session, { functionCall: { '@call': 'remoteOnly', args: {} } })
  const pendingResult = session.dispatchAction('s', 'run')
  let sent = null
  // The outbound packet was emitted synchronously before this listener was read.
  sent = session.getPendingAgentCalls()[0]
  session.ingest({
    version: '1.0',
    agentFunctionResponse: {
      functionCallId: sent.functionCallId,
      error: { code: 'UNKNOWN_FUNCTION', message: 'service unavailable' }
    }
  })
  const result = await pendingResult
  assert.equal(result.ok, false)
  assert.equal(result.error.code, 'UNKNOWN_FUNCTION')
  assert.equal(result.error.message, 'service unavailable')
})

test('pending agent calls time out and cancel when a surface is deleted', async () => {
  const outbound = []
  const session = createA2uiSession({ agentTimeout: 25 })
  session.onOutbound((envelope) => outbound.push(envelope))
  createActionSurface(session, { functionCall: { '@call': 'slowAgent', args: {} } })
  const timedOut = await session.dispatchAction('s', 'run')
  assert.equal(timedOut.ok, false)
  assert.equal(timedOut.error.code, 'EXECUTION_ERROR')
  assert.match(timedOut.error.message, /timed out/)
  assert.equal(session.getPendingAgentCalls().length, 0)
  assert.equal(session.getDiagnostics().at(-1).code, 'AGENT_FUNCTION_TIMEOUT')
  assert.equal(outbound.at(-1).error.functionCallId, session.getDiagnostics().at(-1).functionCallId)

  createActionSurface(session, { functionCall: { '@call': 'slowAgent2', args: {} } })
  const cancelled = session.dispatchAction('s', 'run')
  assert.equal(session.getPendingAgentCalls().length, 1)
  session.ingest({ version: '1.0', deleteSurface: { surfaceId: 's' } })
  const cancelledResult = await cancelled
  assert.equal(cancelledResult.ok, false)
  assert.equal(cancelledResult.error.code, 'CANCELLED')
  assert.equal(session.getPendingAgentCalls().length, 0)
})

test('local functionCall actions still return their value synchronously', () => {
  const session = createA2uiSession({
    functions: {
      double({ value }) {
        return Number(value) * 2
      }
    }
  })
  createActionSurface(session, { functionCall: { '@call': 'double', args: { value: 21 } } })
  const result = session.dispatchAction('s', 'run')
  assert.equal(result, 42)
  assert.equal(session.getPendingAgentCalls().length, 0)
})

test('envelope validation rejects unknown versions and multi-message envelopes', () => {
  const session = createA2uiSession()
  session.ingest({ version: '2.0', deleteSurface: { surfaceId: 'x' } })
  assert.equal(session.getDiagnostics().at(-1).code, 'VALIDATION_FAILED')
  assert.match(session.getDiagnostics().at(-1).message, /version/)
  session.ingest({ version: '1.0', updateDataModel: { surfaceId: 'x', path: '/a', value: 1 }, deleteSurface: { surfaceId: 'x' } })
  assert.equal(session.getDiagnostics().at(-1).code, 'VALIDATION_FAILED')
  assert.deepEqual(session.getDiagnostics().at(-1).messageTypes, ['updateDataModel', 'deleteSurface'])
  session.ingest({ version: '1.0', somethingElse: {} })
  assert.equal(session.getDiagnostics().at(-1).code, 'VALIDATION_FAILED')
})

test('callRendererFunction keeps returning rendererFunctionResponse', () => {
  const session = createA2uiSession()
  const outbound = []
  session.onOutbound((envelope) => outbound.push(envelope))
  session.ingest({
    version: '1.0',
    callRendererFunction: {
      functionCallId: 'fn-1',
      surfaceId: '',
      callFunction: { '@call': 'formatNumber', catalogId: BASIC_CATALOG_ID, args: { value: 1234.5, decimals: 1, locale: 'en-US' } }
    }
  })
  assert.equal(outbound[0].rendererFunctionResponse.functionCallId, 'fn-1')
  assert.equal(outbound[0].rendererFunctionResponse.value, '1,234.5')
})
