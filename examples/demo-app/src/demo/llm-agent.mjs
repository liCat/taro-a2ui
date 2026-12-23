/**
 * Real-LLM A2UI generator for the demo.
 *
 * Calls an OpenAI-compatible Chat Completions endpoint (defaults to the public
 * Pollinations anonymous model so the showcase works without any local key),
 * then extracts and normalizes the model's A2UI v1.0 messages.
 *
 * Override the endpoint/model/key in index.html or a host bootstrap script:
 *   window.__A2UI_LLM_CONFIG__ = {
 *     endpoint: 'https://api.deepseek.com/chat/completions',
 *     model: 'deepseek-chat',
 *     apiKey: '...'
 *   }
 * For production prefer a server-side proxy instead of exposing keys in H5.
 */

export const A2UI_LLM_CATALOG_ID = 'https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json'

export const DEFAULT_LLM_CONFIG = {
  endpoint: 'https://text.pollinations.ai/openai',
  model: 'openai-fast',
  apiKey: '',
  timeout: 90000
}

export const SYSTEM_PROMPT = `You generate A2UI v1.0 JSON for a renderer. Return ONLY a JSON array containing exactly one createSurface envelope. No prose, no markdown fences.
Envelope: [{"version":"1.0","createSurface":{"surfaceId":"ai","catalogId":"${A2UI_LLM_CATALOG_ID}","components":[...],"dataModel":{...}}}]
Allowed components (use ONLY these props):
Column: children (array of child ids), justify, align. Row: children, justify, align. List: children (array of ids or {path,componentId}), direction, align. Card: child (id string). Text: text, variant ("body" or "caption" ONLY). Image: url, description, fit, variant. Icon: name. Video: url, posterUrl. AudioPlayer: url, description. Divider: axis.
Tabs: tabs (array of {title, child:id}). Modal: trigger (id string), content (id string). Button: child (id string), variant ("default"|"primary"|"borderless"), action ({"event":{"name":"submit","context":{...}}} or {"functionCall":{"@call":"name","args":{}}}). TextField: label, value, placeholder, variant. CheckBox: label, value. ChoicePicker: label, options ([{label,value}]), value (ALWAYS an array of strings, e.g. ["latte"]), variant ("mutuallyExclusive"|"multipleSelection"), displayStyle ("chips"|"checkbox"), filterable. Slider: label, min, max, value (number), steps. DateTimeInput: label, value, enableDate, enableTime.
HARD RULES:
- "root" MUST be a Column or Row component; its children list all top-level sections. Every component object MUST be in the top-level components array with a unique "id"; NEVER nest a component object inside child/children/tabs.
- For inputs bind with {"@path":"/someKey"} and put initial values in dataModel; ChoicePicker dataModel value MUST be an array of strings.
- Do NOT use any prop outside the lists above (for example no "size" on Icon, no "h1" variant, no string "weight").
- Always include a status Text component with {"@path":"/status"} as its text, and a string dataModel.status initial value (for example "等待操作"). The host updates /status after a Button action.
VALID EXAMPLE:
[{"version":"1.0","createSurface":{"surfaceId":"ai","catalogId":"${A2UI_LLM_CATALOG_ID}","components":[{"id":"root","component":"Column","children":["title","card","status"]},{"id":"title","component":"Text","text":"周末咖啡店","variant":"body"},{"id":"card","component":"Card","child":"col"},{"id":"col","component":"Column","children":["drink","note","submit"]},{"id":"drink","component":"ChoicePicker","label":"饮品","variant":"multipleSelection","displayStyle":"chips","options":[{"label":"拿铁","value":"latte"},{"label":"美式","value":"americano"}],"value":{"@path":"/drink"}},{"id":"note","component":"TextField","label":"备注","placeholder":"加少奶","value":{"@path":"/note"}},{"id":"submit","component":"Button","child":"submitLabel","variant":"primary","action":{"event":{"name":"submitOrder","context":{"drink":{"@path":"/drink"},"note":{"@path":"/note"}}}}},{"id":"submitLabel","component":"Text","text":"提交订单"},{"id":"status","component":"Text","text":{"@path":"/status"},"variant":"caption"}],"dataModel":{"drink":["latte"],"note":"","status":"等待操作"}}}]`

const COMPONENT_PROPS = {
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
const COMMON_PROPS = ['id', 'component', '@catalogId', '@accessibility', '@metadata']
const CONTAINERS = new Set(['Column', 'Row', 'List'])
const CHILD_REF_PROPS = ['child', 'trigger', 'content']

export function getLlmConfig(overrides = {}) {
  const globalOverride =
    typeof globalThis !== 'undefined' && globalThis.__A2UI_LLM_CONFIG__ && typeof globalThis.__A2UI_LLM_CONFIG__ === 'object'
      ? globalThis.__A2UI_LLM_CONFIG__
      : {}
  return { ...DEFAULT_LLM_CONFIG, ...globalOverride, ...(overrides || {}) }
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value))
}

function extractJson(text) {
  const source = String(text == null ? '' : text).trim()
  if (!source) throw new Error('模型返回内容为空')
  const stripped = source.replace(/^```(?:json|JSON)?\s*/m, '').replace(/```\s*$/m, '').trim()
  try {
    return JSON.parse(stripped)
  } catch (error) {
    // Fall through to extract the first balanced JSON value from prose/fences.
  }
  const start = source.search(/[\[{]/)
  if (start < 0) throw new Error('模型没有返回 JSON')
  const stack = []
  let inString = false
  let escaped = false
  for (let index = start; index < source.length; index += 1) {
    const char = source[index]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      inString = true
      continue
    }
    if (char === '{' || char === '[') stack.push(char)
    else if (char === '}' || char === ']') {
      const open = stack.pop()
      if (!open || (open === '{' && char !== '}') || (open === '[' && char !== ']')) {
        throw new Error('模型返回的 JSON 括号不匹配')
      }
      if (stack.length === 0) {
        const candidate = source.slice(start, index + 1)
        try {
          return JSON.parse(candidate)
        } catch (error) {
          throw new Error(`模型返回的 JSON 无法解析：${error.message}`)
        }
      }
    }
  }
  throw new Error('模型返回的 JSON 不完整')
}

function resolvePointer(root, pointer) {
  if (pointer === undefined || pointer === null || pointer === '' || pointer === '/') return root
  const segments = String(pointer)
    .replace(/^\//, '')
    .split('/')
    .map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'))
  let current = root
  for (const segment of segments) {
    if (current === null || current === undefined || typeof current !== 'object') return undefined
    if (!Object.prototype.hasOwnProperty.call(current, segment)) return undefined
    current = current[segment]
  }
  return current
}

function setPointer(root, pointer, value) {
  const segments = String(pointer)
    .replace(/^\//, '')
    .split('/')
    .map((part) => part.replace(/~1/g, '/').replace(/~0/g, '~'))
  let current = root
  for (let index = 0; index < segments.length - 1; index += 1) {
    const segment = segments[index]
    if (!isPlainObject(current[segment])) current[segment] = {}
    current = current[segment]
  }
  if (segments.length) current[segments[segments.length - 1]] = value
}

function collectPayload(parsed) {
  let root = parsed
  if (isPlainObject(root) && Array.isArray(root.messages)) root = root.messages
  const components = []
  const dataModel = {}
  let foundCreateSurface = false
  const mergeModel = (value) => {
    if (!isPlainObject(value)) return
    Object.keys(value).forEach((key) => {
      dataModel[key] = clone(value[key])
    })
  }
  const handleEnvelope = (item) => {
    if (!isPlainObject(item)) return
    if (isPlainObject(item.createSurface)) {
      foundCreateSurface = true
      if (Array.isArray(item.createSurface.components)) components.push(...item.createSurface.components)
      mergeModel(item.createSurface.dataModel)
    }
    if (isPlainObject(item.updateComponents) && Array.isArray(item.updateComponents.components)) {
      components.push(...item.updateComponents.components)
    }
    if (isPlainObject(item.updateDataModel)) {
      const message = item.updateDataModel
      const path = message.path === undefined ? '/' : message.path
      if (path === '/' && isPlainObject(message.value)) mergeModel(message.value)
      else if (typeof path === 'string' && path.startsWith('/')) setPointer(dataModel, path, clone(message.value))
    }
  }
  if (Array.isArray(root)) {
    if (root.some((item) => isPlainObject(item) && typeof item.component === 'string')) {
      components.push(...root)
    } else {
      root.forEach(handleEnvelope)
    }
  } else if (isPlainObject(root)) {
    if (Array.isArray(root.components)) {
      components.push(...root.components)
      mergeModel(root.dataModel)
    } else if (isPlainObject(root.createSurface)) {
      handleEnvelope(root)
    } else if (isPlainObject(root.data)) {
      handleEnvelope(root.data)
    } else {
      handleEnvelope(root)
    }
  }
  if (!components.length) throw new Error('模型输出中没有找到 A2UI components')
  return { components, dataModel, foundCreateSurface }
}

function normalizeDataModel(dataModel) {
  if (!isPlainObject(dataModel)) return {}
  return clone(dataModel)
}

function sanitizeComponent(rawComponent) {
  const type = rawComponent && rawComponent.component
  const allowed = COMPONENT_PROPS[type]
  if (!allowed) return rawComponent // keep unknown component for the renderer's placeholder
  const output = {}
  COMMON_PROPS.forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(rawComponent, key)) output[key] = rawComponent[key]
  })
  allowed.forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(rawComponent, key)) output[key] = rawComponent[key]
  })
  output.component = type
  if (typeof output.weight !== 'number' || !Number.isFinite(output.weight)) delete output.weight
  if (type === 'Text') {
    if (output.variant !== 'caption' && output.variant !== 'body') output.variant = 'body'
  }
  if (type === 'Image') {
    if (!['contain', 'cover', 'fill', 'none', 'scaleDown'].includes(output.fit)) delete output.fit
    if (!['icon', 'avatar', 'smallFeature', 'mediumFeature', 'largeFeature', 'header'].includes(output.variant)) delete output.variant
  }
  if (type === 'Button') {
    if (!['default', 'primary', 'borderless'].includes(output.variant)) delete output.variant
  }
  if (type === 'TextField') {
    if (!['longText', 'number', 'shortText', 'obscured'].includes(output.variant)) output.variant = 'shortText'
  }
  if (type === 'ChoicePicker') {
    if (!['multipleSelection', 'mutuallyExclusive'].includes(output.variant)) output.variant = 'mutuallyExclusive'
    if (!['checkbox', 'chips'].includes(output.displayStyle)) output.displayStyle = 'checkbox'
    if (typeof output.value === 'string') output.value = [output.value]
    else if (output.value !== undefined && output.value !== null && !Array.isArray(output.value) && !isPlainObject(output.value)) output.value = [String(output.value)]
  }
  if (type === 'Divider' && output.axis !== 'vertical' && output.axis !== 'horizontal') delete output.axis
  if (type === 'Row' || type === 'Column') {
    if (!['start', 'center', 'end', 'spaceBetween', 'spaceAround', 'spaceEvenly', 'stretch'].includes(output.justify)) delete output.justify
    if (!['start', 'center', 'end', 'stretch'].includes(output.align)) delete output.align
  }
  if (type === 'List') {
    if (!['vertical', 'horizontal'].includes(output.direction)) delete output.direction
    if (!['start', 'center', 'end', 'stretch'].includes(output.align)) delete output.align
  }
  if (type === 'Tabs' && Array.isArray(output.tabs)) {
    output.tabs = output.tabs
      .filter((tab) => isPlainObject(tab) && tab.child !== undefined)
      .map((tab) => ({ title: tab.title === undefined ? '标签' : tab.title, child: tab.child }))
  }
  return output
}

function normalizeA2uiPayload(payload, options = {}) {
  const surfaceId = options.surfaceId || 'ai'
  const { components: rawComponents, dataModel: rawModel } = collectPayload(payload)
  const dataModel = normalizeDataModel(rawModel)
  let nextId = 0
  const usedIds = new Set()
  const pending = rawComponents.filter(isPlainObject).map((component) => ({ payload: clone(component), assigned: false }))
  const output = []

  function uniqueId(preferred) {
    let id = typeof preferred === 'string' && preferred ? preferred : `c_${nextId}`
    while (usedIds.has(id)) {
      nextId += 1
      id = `c_${nextId}`
    }
    usedIds.add(id)
    return id
  }

  function enqueueInline(inline) {
    const id = uniqueId(inline.id)
    pending.push({ payload: { ...inline, id }, assigned: true })
    return id
  }

  while (pending.length) {
    const next = pending.shift()
    const current = sanitizeComponent(next.payload)
    if (!current.id) current.id = uniqueId()
    else if (!next.assigned) current.id = uniqueId(String(current.id))
    // Flatten inline child components in child/children/tabs (models sometimes
    // emit nested components despite the prompt; A2UI references must be ids).
    CHILD_REF_PROPS.forEach((key) => {
      const value = current[key]
      if (isPlainObject(value) && typeof value.component === 'string') {
        current[key] = enqueueInline(value)
      }
    })
    if (Array.isArray(current.children)) {
      current.children = current.children.map((entry) => {
        if (isPlainObject(entry) && typeof entry.component === 'string') return enqueueInline(entry)
        return entry
      })
    }
    if (Array.isArray(current.tabs)) {
      current.tabs.forEach((tab) => {
        if (isPlainObject(tab) && isPlainObject(tab.child) && typeof tab.child.component === 'string') {
          tab.child = enqueueInline(tab.child)
        }
      })
    }
    output.push(current)
  }

  // ChoicePicker values must be arrays; bind scalar data model values to arrays.
  output.forEach((component) => {
    if (component.component !== 'ChoicePicker') return
    if (isPlainObject(component.value) && typeof component.value['@path'] === 'string') {
      const path = component.value['@path']
      const current = resolvePointer(dataModel, path)
      if (typeof current === 'string' || typeof current === 'number') {
        setPointer(dataModel, path, [String(current)])
      } else if (current === undefined || current === null) {
        setPointer(dataModel, path, [])
      }
    }
  })

  // Always provide a /status text binding so the host can write back after actions.
  const hasStatus = output.some(
    (component) =>
      component.component === 'Text' &&
      isPlainObject(component.text) &&
      component.text['@path'] === '/status'
  )
  if (!hasStatus) {
    let statusId = 'status'
    while (usedIds.has(statusId)) statusId = `${statusId}_`
    usedIds.add(statusId)
    output.push({ id: statusId, component: 'Text', text: { '@path': '/status' }, variant: 'caption' })
  }
  if (typeof dataModel.status !== 'string' || !dataModel.status) dataModel.status = '等待操作'
  // Empty Text strings are almost always placeholders for the action status.
  output.forEach((component) => {
    if (component.component === 'Text' && component.text === '') component.text = { '@path': '/status' }
  })

  // Compute top-level components and make sure "root" reaches everything.
  const referenced = new Set()
  output.forEach((component) => {
    CHILD_REF_PROPS.forEach((key) => {
      if (typeof component[key] === 'string') referenced.add(component[key])
    })
    if (Array.isArray(component.children)) {
      component.children.forEach((entry) => {
        if (typeof entry === 'string') referenced.add(entry)
        else if (isPlainObject(entry) && typeof entry.componentId === 'string') referenced.add(entry.componentId)
      })
    }
    if (Array.isArray(component.tabs)) {
      component.tabs.forEach((tab) => {
        if (tab && typeof tab.child === 'string') referenced.add(tab.child)
      })
    }
  })
  const topLevel = output.filter((component) => !referenced.has(component.id))
  const rootComponent = output.find((component) => component.id === 'root')
  if (!rootComponent) {
    output.push({
      id: 'root',
      component: 'Column',
      children: topLevel.map((component) => component.id)
    })
  } else {
    const others = topLevel.filter((component) => component.id !== 'root').map((component) => component.id)
    const rootIsContainer = CONTAINERS.has(rootComponent.component)
    if (rootIsContainer && (rootComponent.children === undefined || Array.isArray(rootComponent.children))) {
      if (others.length) rootComponent.children = [...(rootComponent.children || []), ...others]
    } else {
      const innerId = 'root_inner'
      if (!usedIds.has(innerId)) {
        rootComponent.id = innerId
        output.forEach((component) => {
          CHILD_REF_PROPS.forEach((key) => {
            if (component[key] === 'root') component[key] = innerId
          })
          if (Array.isArray(component.children)) {
            component.children = component.children.map((entry) => (entry === 'root' ? innerId : entry))
          }
          if (Array.isArray(component.tabs)) {
            component.tabs.forEach((tab) => {
              if (tab.child === 'root') tab.child = innerId
            })
          }
        })
        output.push({ id: 'root', component: 'Column', children: [innerId, ...others] })
      }
    }
  }

  return [{ version: '1.0', createSurface: { surfaceId, catalogId: A2UI_LLM_CATALOG_ID, components: output, dataModel } }]
}

export function parseA2uiContent(content, options = {}) {
  const parsed = extractJson(content)
  const messages = normalizeA2uiPayload(parsed, options)
  return { messages, componentsCount: messages[0].createSurface.components.length }
}

function extractErrorMessage(data, status) {
  if (isPlainObject(data)) {
    if (isPlainObject(data.error) && data.error.message) return data.error.message
    if (typeof data.error === 'string') return data.error
    if (typeof data.message === 'string') return data.message
  }
  if (typeof data === 'string' && data.trim()) return data.trim().slice(0, 200)
  return `HTTP ${status}`
}

export async function callLlm({ prompt, config, request }) {
  const cfg = { ...getLlmConfig(), ...(config || {}) }
  const userPrompt = String(prompt == null ? '' : prompt).trim()
  if (!userPrompt) throw new Error('请输入界面需求')
  if (typeof request !== 'function') throw new Error('缺少网络请求适配器')
  const headers = { 'Content-Type': 'application/json' }
  if (cfg.apiKey) headers.Authorization = `Bearer ${cfg.apiKey}`
  const body = JSON.stringify({
    model: cfg.model,
    temperature: 0.1,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userPrompt }
    ]
  })
  const response = await request({ url: cfg.endpoint, method: 'POST', headers, body, timeout: cfg.timeout })
  const status = Number(response.status || 0)
  let data = response.data
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch (error) {
      // keep text data for error extraction
    }
  }
  if (status < 200 || status >= 300) {
    const message = extractErrorMessage(data, status)
    if (status === 402 && isPlainObject(data) && isPlainObject(data.error) && data.error.code === 'FREE_LIMIT') {
      throw new Error(`真实模型临时限流：${message}（可在 window.__A2UI_LLM_CONFIG__ 中配置自有模型）`)
    }
    throw new Error(`真实模型调用失败：${message}`)
  }
  const choice = isPlainObject(data) && Array.isArray(data.choices) ? data.choices[0] : null
  let content = choice && isPlainObject(choice.message) ? choice.message.content : ''
  if (Array.isArray(content)) {
    content = content.map((part) => (typeof part === 'string' ? part : part && part.text ? part.text : '')).join('')
  }
  if (typeof content !== 'string' || !content.trim()) throw new Error('真实模型返回内容为空')
  const parsed = parseA2uiContent(content, { surfaceId: 'ai' })
  return {
    messages: parsed.messages,
    componentsCount: parsed.componentsCount,
    model: (isPlainObject(data) && data.model) || cfg.model,
    content,
    endpoint: cfg.endpoint
  }
}

/** Let generated Button actions write a visible status back into the AI surface. */
export function attachLlmActionAgent(session) {
  return session.onOutbound((envelope) => {
    if (!envelope || !envelope.action) return
    const action = envelope.action
    if (action.surfaceId !== 'ai') return
    const label = action.name || 'action'
    const contextKeys = action.context && typeof action.context === 'object' ? Object.keys(action.context) : []
    const contextText = contextKeys.length ? `（${contextKeys.map((key) => `${key}=${JSON.stringify(action.context[key])}`).join('，')}）` : ''
    session.ingest({
      version: '1.0',
      updateDataModel: {
        surfaceId: 'ai',
        path: '/status',
        value: `已收到真实模型界面的操作「${label}」${contextText}，状态已回写。`
      }
    })
  })
}
