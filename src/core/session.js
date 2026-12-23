/**
 * A transport-agnostic A2UI v1.0 surface session.
 *
 * It implements the portions of the protocol needed by the Taro 3 renderer:
 * createSurface/updateComponents/updateDataModel/deleteSurface, data bindings,
 * template scopes, basic catalog functions, checks, actions and outbound
 * metadata. No DOM, React, Taro API or uni API is referenced in this module.
 */

import {
  cloneJson,
  getByPointer,
  isObjectLike,
  isPlainObject,
  isUnsafeKey,
  joinPointer,
  normalizePointer,
  setByPointer
} from './json-pointer.js'
import {
  coerceBoolean,
  coerceNumber,
  coerceString,
  createBasicFunctions,
  evaluateTemplate,
  normalizeValidationResult
} from './functions.js'

export const A2UI_VERSION = '1.0'
export const BASIC_CATALOG_ID = 'https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json'

const COMPONENT_NAMES = new Set([
  'Text', 'Image', 'Icon', 'Video', 'AudioPlayer',
  'Row', 'Column', 'List', 'Card', 'Tabs', 'Modal', 'Divider',
  'Button', 'TextField', 'CheckBox', 'ChoicePicker', 'Slider', 'DateTimeInput'
])

const BOUND_VALUE_COMPONENTS = new Set(['TextField', 'CheckBox', 'ChoicePicker', 'Slider', 'DateTimeInput'])
const STRUCTURAL_KEYS = new Set(['id', 'component', 'child', 'children', 'trigger', 'content', 'action'])
const COMMON_COMPONENT_KEYS = ['id', 'component', '@catalogId', '@accessibility', '@metadata', '@checks']
const COMPONENT_PROPERTY_KEYS = {
  Text: ['text', 'variant', 'weight'],
  Image: ['url', 'description', 'fit', 'variant', 'weight'],
  Icon: ['name', 'weight'],
  Video: ['url', 'posterUrl', 'weight'],
  AudioPlayer: ['url', 'description', 'weight'],
  Row: ['children', 'justify', 'align', 'weight'],
  Column: ['children', 'justify', 'align', 'weight'],
  List: ['children', 'direction', 'align', 'weight'],
  Card: ['child', 'weight'],
  Tabs: ['tabs', 'weight'],
  Modal: ['trigger', 'content', 'weight'],
  Divider: ['axis', 'weight'],
  Button: ['child', 'variant', 'action', 'weight'],
  TextField: ['label', 'value', 'placeholder', 'variant', 'weight'],
  CheckBox: ['label', 'value', 'weight'],
  ChoicePicker: ['label', 'variant', 'options', 'value', 'displayStyle', 'filterable', 'weight'],
  Slider: ['label', 'min', 'max', 'value', 'steps', 'weight'],
  DateTimeInput: ['value', 'enableDate', 'enableTime', 'min', 'max', 'label', 'weight']
}
const MESSAGE_BODY_KEYS = {
  createSurface: ['surfaceId', 'catalogId', 'sendDataModel', 'components', 'dataModel', 'metadata'],
  updateComponents: ['surfaceId', 'components'],
  updateDataModel: ['surfaceId', 'path', 'value'],
  deleteSurface: ['surfaceId'],
  callRendererFunction: ['functionCallId', 'callFunction', 'surfaceId'],
  agentFunctionResponse: ['functionCallId', 'value', 'error']
}
const INBOUND_MESSAGE_KEYS = [
  'createSurface',
  'updateComponents',
  'updateDataModel',
  'deleteSurface',
  'callRendererFunction',
  'agentFunctionResponse'
]

function uid(prefix = 'a2ui') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

function createNoop() {
  return () => {}
}

export function createA2uiSession(options = {}) {
  const surfaces = Object.create(null)
  const listeners = new Set()
  const outboundListeners = new Set()
  const diagnostics = []
  const locale = options.locale || 'zh-CN'
  const host = options.host || {}
  const customFunctions = options.functions || {}
  const functions = { ...createBasicFunctions({ locale }), ...customFunctions }
  const extraCatalogIds = Array.isArray(options.catalogIds) ? options.catalogIds.slice() : []
  const strict = options.strict !== false
  let revision = 0
  let disposed = false
  const pendingAgentCalls = new Map()
  const configuredTimeout = Number(options.agentTimeout)
  const agentTimeout = Number.isFinite(configuredTimeout) && configuredTimeout > 0 ? configuredTimeout : 15000

  function diagnose(code, message, extra = {}) {
    const diagnostic = { code, message, ...extra }
    diagnostics.push(diagnostic)
    if (diagnostics.length > 200) diagnostics.shift()
    if (typeof options.onDiagnostic === 'function') {
      try {
        options.onDiagnostic(diagnostic)
      } catch (error) {
        // Diagnostics must never break message processing.
      }
    }
    return diagnostic
  }

  function notify(surfaceId) {
    if (disposed) return
    revision += 1
    listeners.forEach((listener) => {
      try {
        listener({ surfaceId, revision })
      } catch (error) {
        // A host listener failure should not break other subscribers.
      }
    })
  }

  function emitOutbound(envelope, surfaceId) {
    if (disposed) return
    const metadata = getTransportMetadata(surfaceId)
    outboundListeners.forEach((listener) => {
      try {
        listener(envelope, metadata)
      } catch (error) {
        // Transport failures are reported to the host, not thrown at UI handlers.
        diagnose('TRANSPORT_ERROR', error && error.message ? error.message : String(error))
      }
    })
  }

  function isLocalFunction(name) {
    return name === '@index' || typeof functions[name] === 'function'
  }

  function settlePendingAgentCall(entry, outcome) {
    if (!entry || !pendingAgentCalls.has(entry.functionCallId)) return false
    pendingAgentCalls.delete(entry.functionCallId)
    if (entry.timer) clearTimeout(entry.timer)
    entry.timer = null
    entry.resolve(outcome)
    return true
  }

  function cancelPendingAgentCallsForSurface(surfaceId) {
    Array.from(pendingAgentCalls.values()).forEach((entry) => {
      if (entry.surfaceId !== surfaceId) return
      const error = {
        code: 'CANCELLED',
        message: `Surface "${surfaceId}" was deleted`,
        functionCallId: entry.functionCallId
      }
      settlePendingAgentCall(entry, { ok: false, error })
    })
  }

  function startAgentFunctionCall(name, resolvedArgs, ctx, meta = {}) {
    const surfaceId = (ctx && ctx.surface && ctx.surface.id) || ''
    const functionCallId = uid('call')
    const callFunction = {
      '@call': name,
      catalogId: BASIC_CATALOG_ID,
      args: resolvedArgs || {}
    }
    const promise = new Promise((resolve) => {
      const entry = {
        functionCallId,
        surfaceId,
        componentId: meta.componentId || null,
        name,
        args: callFunction.args,
        createdAt: Date.now(),
        timer: null,
        resolve
      }
      entry.timer = setTimeout(() => {
        if (!pendingAgentCalls.has(functionCallId)) return
        const error = {
          code: 'EXECUTION_ERROR',
          message: `Agent function timed out after ${agentTimeout}ms: ${name}`,
          functionCallId
        }
        settlePendingAgentCall(entry, { ok: false, error })
        diagnose('AGENT_FUNCTION_TIMEOUT', error.message, { surfaceId, functionCallId })
        emitOutbound({
          version: A2UI_VERSION,
          error: { code: error.code, message: error.message, functionCallId }
        })
      }, agentTimeout)
      pendingAgentCalls.set(functionCallId, entry)
    })
    emitOutbound(
      {
        version: A2UI_VERSION,
        callAgentFunction: {
          surfaceId,
          functionCallId,
          callFunction: {
            '@call': name,
            catalogId: BASIC_CATALOG_ID,
            args: callFunction.args
          }
        }
      },
      surfaceId
    )
    return promise
  }

  function handleAgentFunctionResponse(body) {
    if (!isPlainObject(body) || !body.functionCallId) {
      diagnose('INVALID_FUNCTION_CALL', 'agentFunctionResponse requires functionCallId')
      return
    }
    if (!validateMessageKeys('agentFunctionResponse', body)) return
    const hasValue = Object.prototype.hasOwnProperty.call(body, 'value')
    const hasError = Object.prototype.hasOwnProperty.call(body, 'error') && body.error !== null && body.error !== undefined
    if (hasValue === hasError) {
      diagnose('INVALID_FUNCTION_CALL', 'agentFunctionResponse must contain exactly one of value or error', {
        functionCallId: body.functionCallId
      })
      return
    }
    const entry = pendingAgentCalls.get(body.functionCallId)
    if (!entry) {
      diagnose('LATE_AGENT_RESPONSE', 'No pending agent function call for this response', {
        functionCallId: body.functionCallId
      })
      return
    }
    const outcome = hasError
      ? {
          ok: false,
          error: isPlainObject(body.error)
            ? body.error
            : { code: 'EXECUTION_ERROR', message: String(body.error), functionCallId: body.functionCallId }
        }
      : { ok: true, value: body.value }
    settlePendingAgentCall(entry, outcome)
    if (typeof options.onAgentFunctionResponse === 'function') {
      try {
        options.onAgentFunctionResponse(outcome, {
          functionCallId: entry.functionCallId,
          surfaceId: entry.surfaceId,
          componentId: entry.componentId,
          name: entry.name
        })
      } catch (error) {
        diagnose('EXECUTION_ERROR', error && error.message ? error.message : String(error), {
          surfaceId: entry.surfaceId,
          functionCallId: entry.functionCallId
        })
      }
    }
    notify(entry.surfaceId)
  }

  function resolveOutputPath(rawPath, scopePath = '/') {
    if (rawPath === null || rawPath === undefined) return normalizePointer(scopePath || '/')
    const path = String(rawPath).trim()
    if (path === '' || path === '.') return normalizePointer(scopePath || '/')
    if (path.charAt(0) === '/') return normalizePointer(path)
    const base = normalizePointer(scopePath || '/')
    return normalizePointer(base === '/' ? `/${path}` : `${base}/${path}`)
  }

  function makeEvalContext(surface, scope = {}) {
    const scopePath = normalizePointer(scope.scopePath || '/')
    return {
      surface,
      surfaceId: surface.id,
      scopePath,
      index: Number.isInteger(scope.index) ? scope.index : null,
      userActivated: Boolean(scope.userActivated)
    }
  }

  function resolveFunctionArgs(args, ctx, depth) {
    if (!isPlainObject(args)) return {}
    const resolved = {}
    Object.keys(args).forEach((key) => {
      if (isUnsafeKey(key)) return
      resolved[key] = resolveDynamic(args[key], ctx, depth + 1)
    })
    return resolved
  }

  function callFunction(name, args, ctx, meta = {}) {
    const functionName = String(name || '')
    if (!functionName) throw new Error('Missing function name')
    if (functionName === '@index') {
      if (!Number.isInteger(ctx.index)) throw new Error('@index can only be used inside a template iteration')
      const offset = args && args.offset !== undefined ? coerceNumber(args.offset, 0) : 0
      return ctx.index + offset
    }
    const func = functions[functionName]
    if (typeof func !== 'function') {
      throw new Error(`Unknown function: ${functionName}`)
    }
    const resolvedArgs = meta.argsResolved ? args || {} : resolveFunctionArgs(args, ctx, 0)
    const functionContext = {
      ...ctx,
      locale,
      resolvePath(path) {
        const absolute = resolveOutputPath(path, ctx.scopePath)
        return cloneJson(getByPointer(ctx.surface.dataModel, absolute))
      },
      callFunction(nestedName, nestedArgs, meta2 = {}) {
        // Arguments parsed inside formatString are already resolved.
        return callFunction(nestedName, nestedArgs, ctx, { argsResolved: meta2.argsResolved !== false })
      },
      openUrl(url) {
        if (typeof host.openUrl === 'function') {
          return host.openUrl(url, { userActivated: ctx.userActivated })
        }
        return null
      }
    }
    return func(resolvedArgs, functionContext)
  }

  function resolveDynamic(value, ctx, depth = 0) {
    if (depth > 100) throw new Error('Expression or data nesting limit exceeded')
    if (value === null || value === undefined) return value
    if (typeof value !== 'object') return value
    if (Array.isArray(value)) return value.map((item) => resolveDynamic(item, ctx, depth + 1))
    if (!isPlainObject(value)) return value
    if (Object.prototype.hasOwnProperty.call(value, '@path')) {
      const path = resolveOutputPath(value['@path'], ctx.scopePath)
      return cloneJson(getByPointer(ctx.surface.dataModel, path))
    }
    if (Object.prototype.hasOwnProperty.call(value, '@call')) {
      return callFunction(value['@call'], value.args || {}, ctx)
    }
    const literal = {}
    Object.keys(value).forEach((key) => {
      if (key.charAt(0) === '@' && key !== '@index') {
        if (strict) throw new Error(`Unknown reserved key: ${key}`)
        return
      }
      literal[key] = resolveDynamic(value[key], ctx, depth + 1)
    })
    return literal
  }

  function evaluateCheck(check, ctx) {
    let conditionResult
    try {
      conditionResult = resolveDynamic(check && check.condition, ctx)
    } catch (error) {
      return {
        valid: false,
        code: 'EXPRESSION_ERROR',
        message: (check && check.message) || (error && error.message) || '校验表达式执行失败',
        severity: 'error'
      }
    }
    const isStructured = conditionResult && typeof conditionResult === 'object' && typeof conditionResult.valid === 'boolean'
    if (isStructured) {
      const result = { ...conditionResult, severity: conditionResult.severity || 'error' }
      if (!result.valid) {
        // The message directly declared on the CheckRule takes precedence for a
        // callable condition, matching the A2UI v1.0 override rules.
        result.message =
          check && check.condition && check.condition['@call'] && check.message
            ? check.message
            : result.message || (check && check.message) || '输入不符合要求'
      }
      return result
    }
    const valid = coerceBoolean(conditionResult)
    return valid
      ? { valid: true }
      : {
          valid: false,
          code: 'CHECK_FAILED',
          message: (check && check.message) || '输入不符合要求',
          severity: 'error'
        }
  }

  function resolveComponent(surfaceId, componentId, scopePath = '/', index = null) {
    const surface = surfaces[surfaceId]
    if (!surface) return null
    const record = surface.components[componentId]
    if (!record) return null
    const ctx = makeEvalContext(surface, { scopePath, index })
    const props = {}
    Object.keys(record).forEach((key) => {
      if (STRUCTURAL_KEYS.has(key) || key.charAt(0) === '@') return
      const rawValue = record[key]
      if (key === 'tabs' && Array.isArray(rawValue)) {
        props.tabs = rawValue.map((tab) => ({
          title: resolveDynamic(tab.title, ctx, 1),
          child: tab.child,
          raw: tab
        }))
        return
      }
      if (key === 'options' && Array.isArray(rawValue)) {
        props.options = rawValue.map((option) => ({
          label: resolveDynamic(option.label, ctx, 1),
          value: option.value
        }))
        return
      }
      try {
        props[key] = resolveDynamic(rawValue, ctx, 1)
      } catch (error) {
        props[key] = undefined
        diagnose('EXPRESSION_ERROR', error && error.message ? error.message : String(error), {
          surfaceId,
          componentId,
          property: key
        })
      }
    })

    const checks = []
    if (Array.isArray(record['@checks'])) {
      record['@checks'].forEach((check) => {
        const result = evaluateCheck(check, ctx)
        checks.push(result)
      })
    }
    const checkErrors = checks.filter((check) => !check.valid)

    const accessibility = {}
    const rawA11y = record['@accessibility']
    if (isPlainObject(rawA11y)) {
      Object.keys(rawA11y).forEach((key) => {
        try {
          accessibility[key] = resolveDynamic(rawA11y[key], ctx, 1)
        } catch (error) {
          accessibility[key] = undefined
        }
      })
    }

    let valuePath = null
    if (BOUND_VALUE_COMPONENTS.has(record.component) && isPlainObject(record.value)) {
      if (Object.prototype.hasOwnProperty.call(record.value, '@path')) {
        valuePath = resolveOutputPath(record.value['@path'], scopePath)
      }
    }

    return {
      id: componentId,
      component: record.component,
      raw: record,
      props,
      checks,
      checkErrors,
      checksPassed: checkErrors.length === 0,
      accessibility,
      bindings: { value: valuePath },
      scopePath: ctx.scopePath,
      index: ctx.index
    }
  }

  function getChildren(surfaceId, componentId, scopePath = '/', index = null) {
    const surface = surfaces[surfaceId]
    if (!surface) return []
    const record = surface.components[componentId]
    if (!record) return []
    const currentScope = normalizePointer(scopePath || '/')
    const currentIndex = Number.isInteger(index) ? index : null
    const children = record.children
    if (Array.isArray(children)) {
      return children.map((childId, childIndex) => ({
        key: `${componentId}:${childIndex}:${childId}`,
        componentId: childId,
        scopePath: currentScope,
        index: currentIndex
      }))
    }
    if (isPlainObject(children) && children.componentId && children.path !== undefined) {
      const rawPath = String(children.path)
      const absolutePath = resolveOutputPath(rawPath, currentScope)
      const source = getByPointer(surface.dataModel, absolutePath)
      if (!Array.isArray(source)) return []
      return source.map((item, itemIndex) => ({
        key: `${componentId}:${absolutePath}:${itemIndex}:${children.componentId}`,
        componentId: children.componentId,
        scopePath: joinPointer(absolutePath, itemIndex),
        index: itemIndex
      }))
    }
    return []
  }

  function getSingleChild(surfaceId, componentId, propName, scopePath = '/', index = null) {
    const surface = surfaces[surfaceId]
    if (!surface) return null
    const record = surface.components[componentId]
    if (!record || typeof record[propName] !== 'string') return null
    return {
      componentId: record[propName],
      scopePath: normalizePointer(scopePath || '/'),
      index: Number.isInteger(index) ? index : null
    }
  }

  function normalizeComponentsList(list) {
    if (!Array.isArray(list)) return []
    return list.filter((component) => {
      return (
        isPlainObject(component) &&
        typeof component.id === 'string' &&
        component.id &&
        typeof component.component === 'string' &&
        component.component
      )
    })
  }

  function validateCallExpression(value, errors, depth = 0, path = 'condition') {
    if (depth > 20 || value === null || value === undefined) return
    if (Array.isArray(value)) {
      value.forEach((item, index) => validateCallExpression(item, errors, depth + 1, `${path}[${index}]`))
      return
    }
    if (!isPlainObject(value)) return
    const keys = Object.keys(value)
    if (Object.prototype.hasOwnProperty.call(value, '@call')) {
      keys.forEach((key) => {
        if (key !== '@call' && key !== 'args' && key !== 'catalogId') {
          errors.push(`Unsupported FunctionCall property "${key}" at ${path}`)
        }
      })
      if (Object.prototype.hasOwnProperty.call(value, 'args')) {
        if (!isPlainObject(value.args)) errors.push(`FunctionCall args must be an object at ${path}`)
        else validateCallExpression(value.args, errors, depth + 1, `${path}.args`)
      }
      return
    }
    if (Object.prototype.hasOwnProperty.call(value, '@path')) {
      keys.forEach((key) => {
        if (key !== '@path') errors.push(`Unsupported data binding property "${key}" at ${path}`)
      })
      return
    }
    keys.forEach((key) => validateCallExpression(value[key], errors, depth + 1, `${path}.${key}`))
  }

  function validateCheckRule(rule, path, errors) {
    if (!isPlainObject(rule)) {
      errors.push(`Check rule at ${path} must be an object`)
      return
    }
    Object.keys(rule).forEach((key) => {
      if (key !== 'condition' && key !== 'message') errors.push(`Unsupported check rule property "${key}" at ${path}`)
    })
    if (!Object.prototype.hasOwnProperty.call(rule, 'condition')) {
      errors.push(`Check rule at ${path} requires condition`)
      return
    }
    const condition = rule.condition
    if (!isPlainObject(condition)) {
      errors.push(`Check condition at ${path} must be an object`)
      return
    }
    const hasCall = Object.prototype.hasOwnProperty.call(condition, '@call')
    const hasPath = Object.prototype.hasOwnProperty.call(condition, '@path')
    if (hasCall === hasPath) {
      errors.push(`Check condition at ${path} must be a FunctionCall or DataBinding`)
      return
    }
    validateCallExpression(condition, errors, 0, path)
  }

  function validateComponentShape(component) {
    const errors = []
    const type = component.component
    if (!COMPONENT_NAMES.has(type)) return errors
    const allowed = new Set([...COMMON_COMPONENT_KEYS, ...(COMPONENT_PROPERTY_KEYS[type] || [])])
    Object.keys(component).forEach((key) => {
      if (!allowed.has(key)) errors.push(`Unsupported property "${key}" for ${type}`)
    })
    if (Object.prototype.hasOwnProperty.call(component, '@checks')) {
      if (!Array.isArray(component['@checks'])) {
        errors.push('@checks must be an array')
      } else {
        component['@checks'].forEach((rule, index) => validateCheckRule(rule, `@checks[${index}]`, errors))
      }
    }
    if (type === 'Tabs') {
      if (!Array.isArray(component.tabs) || component.tabs.length === 0) {
        errors.push('Tabs requires a non-empty tabs array')
      } else {
        component.tabs.forEach((tab, index) => {
          if (!isPlainObject(tab)) {
            errors.push(`tabs[${index}] must be an object`)
            return
          }
          Object.keys(tab).forEach((key) => {
            if (key !== 'title' && key !== 'child') errors.push(`Unsupported tab property "${key}" at tabs[${index}]`)
          })
        })
      }
    }
    return errors
  }

  function validateComponentsShape(components, surfaceId) {
    let valid = true
    components.forEach((component) => {
      const errors = validateComponentShape(component)
      if (!errors.length) return
      valid = false
      errors.forEach((message) => {
        diagnose('VALIDATION_FAILED', message, { surfaceId, componentId: component.id })
      })
    })
    return valid
  }

  function validateMessageKeys(name, body, surfaceId) {
    const allowed = new Set(MESSAGE_BODY_KEYS[name] || [])
    const extras = Object.keys(body).filter((key) => !allowed.has(key))
    if (!extras.length) return true
    diagnose('VALIDATION_FAILED', `Unsupported ${name} properties: ${extras.join(', ')}`, {
      surfaceId: surfaceId || body.surfaceId
    })
    return false
  }

  function handleCreateSurface(body) {
    if (!isPlainObject(body) || typeof body.surfaceId !== 'string' || !body.surfaceId) {
      diagnose('VALIDATION_FAILED', 'createSurface requires a non-empty surfaceId')
      return
    }
    if (!validateMessageKeys('createSurface', body, body.surfaceId)) return
    if (surfaces[body.surfaceId]) {
      diagnose('INTEGRITY_ERROR', `Surface "${body.surfaceId}" already exists`, { surfaceId: body.surfaceId })
      return
    }
    const surface = {
      id: body.surfaceId,
      catalogId: body.catalogId || null,
      sendDataModel: body.sendDataModel === true,
      components: {},
      dataModel: {},
      metadata: isPlainObject(body.metadata) ? cloneJson(body.metadata) : null,
      createdAt: Date.now()
    }
    if (isPlainObject(body.dataModel)) {
      surface.dataModel = cloneJson(body.dataModel)
    }
    const components = normalizeComponentsList(body.components)
    if (strict && !validateComponentsShape(components, body.surfaceId)) return
    components.forEach((component) => {
      surface.components[component.id] = cloneJson(component)
    })
    surfaces[surface.id] = surface
    notify(surface.id)
  }

  function handleUpdateComponents(body) {
    if (!isPlainObject(body) || !body.surfaceId) {
      diagnose('VALIDATION_FAILED', 'updateComponents requires surfaceId')
      return
    }
    if (!validateMessageKeys('updateComponents', body, body.surfaceId)) return
    const surface = surfaces[body.surfaceId]
    if (!surface) {
      diagnose('INTEGRITY_ERROR', `Surface "${body.surfaceId}" does not exist`, { surfaceId: body.surfaceId })
      return
    }
    const components = normalizeComponentsList(body.components)
    if (!components.length) {
      diagnose('VALIDATION_FAILED', 'updateComponents requires a non-empty components array', { surfaceId: body.surfaceId })
      return
    }
    if (strict && !validateComponentsShape(components, body.surfaceId)) return
    components.forEach((component) => {
      if (!COMPONENT_NAMES.has(component.component) && strict) {
        // Unknown component types are kept so the renderer can show a graceful
        // unsupported-component placeholder and report the error.
        diagnose('UNKNOWN_COMPONENT', `Unsupported A2UI component: ${component.component}`, {
          surfaceId: body.surfaceId,
          componentId: component.id
        })
      }
      surface.components[component.id] = cloneJson(component)
    })
    notify(surface.id)
  }

  function handleUpdateDataModel(body) {
    if (!isPlainObject(body) || !body.surfaceId) {
      diagnose('VALIDATION_FAILED', 'updateDataModel requires surfaceId')
      return
    }
    if (!validateMessageKeys('updateDataModel', body, body.surfaceId)) return
    const surface = surfaces[body.surfaceId]
    if (!surface) {
      diagnose('INTEGRITY_ERROR', `Surface "${body.surfaceId}" does not exist`, { surfaceId: body.surfaceId })
      return
    }
    const path = body.path === undefined ? '/' : body.path
    try {
      surface.dataModel = setByPointer(surface.dataModel, path, body.value)
      notify(surface.id)
    } catch (error) {
      diagnose('DATA_ERROR', error && error.message ? error.message : String(error), {
        surfaceId: body.surfaceId,
        path
      })
    }
  }

  function handleDeleteSurface(body) {
    if (!isPlainObject(body) || !body.surfaceId) return
    if (!validateMessageKeys('deleteSurface', body, body.surfaceId)) return
    if (!surfaces[body.surfaceId]) return // deleting unknown surface is a no-op
    cancelPendingAgentCallsForSurface(body.surfaceId)
    delete surfaces[body.surfaceId]
    notify(body.surfaceId)
  }

  function handleCallRendererFunction(body) {
    if (!isPlainObject(body) || !body.functionCallId || !isPlainObject(body.callFunction)) {
      diagnose('INVALID_FUNCTION_CALL', 'Malformed callRendererFunction payload')
      return
    }
    if (!validateMessageKeys('callRendererFunction', body, body.surfaceId)) return
    const surface = body.surfaceId ? surfaces[body.surfaceId] : null
    if (body.surfaceId && !surface) {
      emitOutbound({
        version: A2UI_VERSION,
        rendererFunctionResponse: {
          functionCallId: body.functionCallId,
          error: { code: 'INVALID_FUNCTION_CALL', message: `Unknown surface: ${body.surfaceId}` }
        }
      })
      return
    }
    const scope = makeEvalContext(surface || { id: '', dataModel: {} }, { scopePath: '/', index: null })
    try {
      const result = callFunction(body.callFunction['@call'], body.callFunction.args || {}, scope)
      emitOutbound({
        version: A2UI_VERSION,
        rendererFunctionResponse: { functionCallId: body.functionCallId, value: result === undefined ? null : result }
      })
    } catch (error) {
      emitOutbound({
        version: A2UI_VERSION,
        rendererFunctionResponse: {
          functionCallId: body.functionCallId,
          error: { code: 'INVALID_FUNCTION_CALL', message: error && error.message ? error.message : String(error) }
        }
      })
    }
  }

  function ingest(input) {
    if (disposed) return
    const batch = Array.isArray(input) ? input : [input]
    batch.forEach((envelope) => {
      if (!isPlainObject(envelope)) {
        diagnose('VALIDATION_FAILED', 'A2UI message must be a JSON object')
        return
      }
      if (Object.prototype.hasOwnProperty.call(envelope, 'version') && envelope.version !== A2UI_VERSION) {
        diagnose('VALIDATION_FAILED', `Unsupported A2UI message version: ${envelope.version}`, {
          version: envelope.version
        })
        return
      }
      const presentKeys = INBOUND_MESSAGE_KEYS.filter((key) => Object.prototype.hasOwnProperty.call(envelope, key))
      if (presentKeys.length === 0) {
        diagnose('VALIDATION_FAILED', 'Unknown A2UI message type')
        return
      }
      if (presentKeys.length > 1) {
        diagnose('VALIDATION_FAILED', 'A2UI envelope must contain exactly one message type', {
          messageTypes: presentKeys
        })
        return
      }
      const extraEnvelopeKeys = Object.keys(envelope).filter(
        (key) => key !== 'version' && !INBOUND_MESSAGE_KEYS.includes(key)
      )
      if (strict && extraEnvelopeKeys.length) {
        diagnose('VALIDATION_FAILED', `Unsupported envelope properties: ${extraEnvelopeKeys.join(', ')}`, {
          keys: extraEnvelopeKeys
        })
        return
      }
      const messageKey = presentKeys[0]
      if (messageKey === 'createSurface') {
        handleCreateSurface(envelope.createSurface)
      } else if (messageKey === 'updateComponents') {
        handleUpdateComponents(envelope.updateComponents)
      } else if (messageKey === 'updateDataModel') {
        handleUpdateDataModel(envelope.updateDataModel)
      } else if (messageKey === 'deleteSurface') {
        handleDeleteSurface(envelope.deleteSurface)
      } else if (messageKey === 'callRendererFunction') {
        handleCallRendererFunction(envelope.callRendererFunction)
      } else if (messageKey === 'agentFunctionResponse') {
        handleAgentFunctionResponse(envelope.agentFunctionResponse)
      }
    })
  }

  function writeValue(surfaceId, path, value) {
    const surface = surfaces[surfaceId]
    if (!surface) return
    try {
      surface.dataModel = setByPointer(surface.dataModel, path, value)
      notify(surfaceId)
    } catch (error) {
      diagnose('DATA_ERROR', error && error.message ? error.message : String(error), { surfaceId, path })
    }
  }

  function dispatchAction(surfaceId, componentId, scopePath, index) {
    const surface = surfaces[surfaceId]
    if (!surface) return null
    const record = surface.components[componentId]
    if (!record || !isPlainObject(record.action)) return null
    const rawAction = record.action
    // Actions use the component's stored scope for resolving context bindings.
    const actionScope = normalizePointer(scopePath || record._scopePath || '/')
    const actionIndex = Number.isInteger(index)
      ? index
      : Number.isInteger(record._scopeIndex)
        ? record._scopeIndex
        : null
    const ctx = makeEvalContext(surface, { scopePath: actionScope, index: actionIndex, userActivated: true })
    try {
      if (isPlainObject(rawAction.event)) {
        const event = rawAction.event
        const context = {}
        if (isPlainObject(event.context)) {
          Object.keys(event.context).forEach((key) => {
            if (isUnsafeKey(key)) return
            context[key] = resolveDynamic(event.context[key], ctx, 1)
          })
        }
        const payload = {
          name: event.name,
          surfaceId,
          sourceComponentId: componentId,
          timestamp: new Date().toISOString(),
          context
        }
        if (event.userMessage !== undefined) {
          payload.userMessage = coerceString(resolveDynamic(event.userMessage, ctx, 1))
        }
        const envelope = { version: A2UI_VERSION, action: payload }
        emitOutbound(envelope, surfaceId)
        return envelope
      }
      if (isPlainObject(rawAction.functionCall)) {
        const call = rawAction.functionCall
        const functionName = call['@call']
        if (functionName && !isLocalFunction(functionName)) {
          const resolvedArgs = resolveFunctionArgs(call.args || {}, ctx, 0)
          return startAgentFunctionCall(functionName, resolvedArgs, ctx, { surfaceId, componentId })
        }
        const result = callFunction(functionName, call.args || {}, ctx)
        return result
      }
    } catch (error) {
      diagnose('EXECUTION_ERROR', error && error.message ? error.message : String(error), {
        surfaceId,
        componentId
      })
      emitOutbound({
        version: A2UI_VERSION,
        error: {
          code: 'EXECUTION_ERROR',
          message: error && error.message ? error.message : String(error),
          surfaceId
        }
      })
    }
    return null
  }

  function registerScopeHint(surfaceId, componentId, scopePath, index) {
    const surface = surfaces[surfaceId]
    if (!surface || !surface.components[componentId]) return
    // Non-enumerable hints let dispatchAction resolve event.context in the
    // correct collection scope without altering wire-format visibility.
    Object.defineProperty(surface.components[componentId], '_scopePath', {
      value: normalizePointer(scopePath || '/'),
      configurable: true,
      enumerable: false,
      writable: true
    })
    Object.defineProperty(surface.components[componentId], '_scopeIndex', {
      value: Number.isInteger(index) ? index : null,
      configurable: true,
      enumerable: false,
      writable: true
    })
  }

  function getComponent(surfaceId, componentId) {
    const surface = surfaces[surfaceId]
    return surface ? surface.components[componentId] || null : null
  }

  function getSurfaceIds() {
    return Object.keys(surfaces)
  }

  function getSurfaceSnapshot(surfaceId) {
    const surface = surfaces[surfaceId]
    if (!surface) return null
    return {
      id: surface.id,
      catalogId: surface.catalogId,
      sendDataModel: surface.sendDataModel,
      componentCount: Object.keys(surface.components).length,
      componentIds: Object.keys(surface.components),
      dataModel: cloneJson(surface.dataModel),
      hasRoot: Boolean(surface.components.root)
    }
  }

  function getTransportMetadata(surfaceId) {
    const metadata = {
      a2uiRendererCapabilities: {
        [A2UI_VERSION]: {
          supportedCatalogIds: [BASIC_CATALOG_ID, ...extraCatalogIds]
        }
      }
    }
    const surfacesWithModel = {}
    Object.keys(surfaces).forEach((id) => {
      if (surfaces[id].sendDataModel && (!surfaceId || id === surfaceId)) {
        surfacesWithModel[id] = cloneJson(surfaces[id].dataModel)
      }
    })
    if (Object.keys(surfacesWithModel).length) {
      metadata.a2uiRendererDataModel = { version: A2UI_VERSION, surfaces: surfacesWithModel }
    }
    return metadata
  }

  function subscribe(listener) {
    if (typeof listener !== 'function') return createNoop()
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  function onOutbound(listener) {
    if (typeof listener !== 'function') return createNoop()
    outboundListeners.add(listener)
    return () => outboundListeners.delete(listener)
  }

  function dispose() {
    disposed = true
    Array.from(pendingAgentCalls.values()).forEach((entry) => {
      settlePendingAgentCall(entry, {
        ok: false,
        error: { code: 'CANCELLED', message: 'Session disposed', functionCallId: entry.functionCallId }
      })
    })
    listeners.clear()
    outboundListeners.clear()
    Object.keys(surfaces).forEach((id) => delete surfaces[id])
  }

  return {
    version: A2UI_VERSION,
    basicCatalogId: BASIC_CATALOG_ID,
    get locale() {
      return locale
    },
    get revision() {
      return revision
    },
    ingest,
    subscribe,
    onOutbound,
    resolveComponent,
    getChildren,
    getSingleChild,
    dispatchAction,
    registerScopeHint,
    getPendingAgentCalls(surfaceId) {
      return Array.from(pendingAgentCalls.values())
        .filter((entry) => !surfaceId || entry.surfaceId === surfaceId)
        .map((entry) => ({
          functionCallId: entry.functionCallId,
          surfaceId: entry.surfaceId,
          componentId: entry.componentId,
          name: entry.name,
          createdAt: entry.createdAt
        }))
    },
    writeValue,
    getComponent,
    getSurfaceIds,
    getSurfaceSnapshot,
    getCapabilitiesMetadata() {
      return getTransportMetadata().a2uiRendererCapabilities
    },
    getTransportMetadata,
    getDiagnostics() {
      return diagnostics.slice()
    },
    dispose
  }
}

export default createA2uiSession
