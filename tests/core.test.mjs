import test from 'node:test'
import assert from 'node:assert/strict'
import {
  A2UI_VERSION,
  BASIC_CATALOG_ID,
  createTheme,
  themeToCssVars,
  DEFAULT_THEME,
  PRESET_THEMES,
  createA2uiSession,
  getByPointer,
  setByPointer,
  parsePointer,
  createBasicFunctions,
  evaluateTemplate
} from '../dist/core/index.js'

test('theme tokens flatten to CSS custom properties and deep-merge overrides', () => {
  const theme = createTheme({ color: { primary: '#123456' }, radius: { lg: '32rpx' } })
  const vars = themeToCssVars(theme)
  assert.equal(vars['--a2ui-color-primary'], '#123456')
  assert.equal(vars['--a2ui-color-surface'], DEFAULT_THEME.color.surface)
  assert.equal(vars['--a2ui-radius-lg'], '32rpx')
  assert.equal(vars['--a2ui-radius-md'], DEFAULT_THEME.radius.md)
  assert.ok(PRESET_THEMES.midnight)
  assert.equal(themeToCssVars('midnight')['--a2ui-color-background'], PRESET_THEMES.midnight.color.background)
})

test('JSON Pointer resolves, upserts, and deletes with prototype-pollution protection', () => {
  assert.deepEqual(parsePointer('/a~1b/c~0d'), ['a/b', 'c~d'])
  let model = { user: { name: 'Ada' }, items: [{ id: 1 }] }
  model = setByPointer(model, '/user/role', 'engineer')
  assert.equal(getByPointer(model, '/user/role'), 'engineer')
  model = setByPointer(model, '/items/1/id', 2)
  assert.equal(getByPointer(model, '/items/1/id'), 2)
  model = setByPointer(model, '/user/role', null)
  assert.equal(Object.prototype.hasOwnProperty.call(model.user, 'role'), false)
  assert.throws(() => setByPointer({}, '/__proto__/polluted', true))
  assert.equal({}.polluted, undefined)
  const replaced = setByPointer({ a: 1 }, '/', { b: 2 })
  assert.deepEqual(replaced, { b: 2 })
})

test('formatString handles paths, nested function calls and escaped interpolation', () => {
  const session = createA2uiSession({ locale: 'zh-CN' })
  session.ingest({
    version: '1.0',
    createSurface: {
      surfaceId: 's',
      components: [
        {
          id: 'root',
          component: 'Text',
          text: { '@call': 'formatString', args: { value: '${/greeting}, ${/name}!' } }
        }
      ],
      dataModel: { greeting: 'Hello', name: 'Ada', total: 1234.5 }
    }
  })
  assert.equal(session.getSurfaceSnapshot('s').dataModel.name, 'Ada')
  const text = session.resolveComponent('s', 'root')
  assert.equal(text.props.text, 'Hello, Ada!')
  const functions = createBasicFunctions({ locale: 'en-US' })
  const result = functions.formatString(
    { value: 'Total ${formatCurrency(value:${/total}, currency:\'USD\')} — \\${literal}' },
    {
      resolvePath: (path) => ({ '/total': 12.5 }[path]),
      callFunction: (name, args) => functions[name](args, {
        resolvePath: (path) => ({ '/total': 12.5 }[path]),
        callFunction: () => ''
      })
    }
  )
  assert.match(result, /\$12\.50/)
  assert.match(result, /— \$\{literal\}/)
})

test('data bindings, relative scopes and @index work in a template list', () => {
  const session = createA2uiSession({
    locale: 'zh-CN',
    functions: {
      formatString(args, ctx) {
        return evaluateTemplate(String(args.value), ctx)
      }
    }
  })
  session.ingest({
    version: '1.0',
    createSurface: {
      surfaceId: 's',
      catalogId: BASIC_CATALOG_ID,
      dataModel: { title: '阵容', people: [{ name: '阿青', role: '设计' }, { name: '北辰', role: '研发' }] },
      components: [
        { id: 'root', component: 'Column', children: ['list'] },
        { id: 'list', component: 'List', children: { path: '/people', componentId: 'row' } },
        { id: 'row', component: 'Row', children: ['name'] },
        { id: 'name', component: 'Text', text: { '@call': 'formatString', args: { value: '${@index(offset: 1)}. ${name} · ${role}' } } }
      ]
    }
  })
  const children = session.getChildren('s', 'list')
  assert.equal(children.length, 2)
  assert.equal(children[1].scopePath, '/people/1')
  assert.equal(children[1].index, 1)
  const resolved = session.resolveComponent('s', 'name', children[1].scopePath, children[1].index)
  assert.equal(resolved.props.text, '2. 北辰 · 研发')
  const resolvedFirst = session.resolveComponent('s', 'name', children[0].scopePath, children[0].index)
  assert.equal(resolvedFirst.props.text, '1. 阿青 · 设计')
})

test('inputs write the local data model and checks aggregate validation errors', () => {
  const session = createA2uiSession()
  session.ingest({
    version: '1.0',
    createSurface: {
      surfaceId: 'form',
      sendDataModel: true,
      dataModel: { email: '' },
      components: [
        { id: 'root', component: 'Column', children: ['email', 'submit'] },
        {
          id: 'email',
          component: 'TextField',
          label: '邮箱',
          value: { '@path': '/email' },
          '@checks': [
            { condition: { '@call': 'required', args: { value: { '@path': '/email' } } }, message: '请填写邮箱' },
            { condition: { '@call': 'email', args: { value: { '@path': '/email' } } }, message: '邮箱格式不正确' }
          ]
        },
        {
          id: 'submit',
          component: 'Button',
          child: 'submit-label',
          action: { event: { name: 'submit', context: { email: { '@path': '/email' } } } },
          '@checks': [{ condition: { '@call': 'required', args: { value: { '@path': '/email' } } }, message: '请先填写邮箱' }]
        }
      ]
    }
  })
  let email = session.resolveComponent('form', 'email')
  assert.equal(email.bindings.value, '/email')
  assert.equal(email.checksPassed, false)
  assert.equal(email.checkErrors[0].message, '请填写邮箱')
  session.writeValue('form', '/email', 'hello@example.com')
  email = session.resolveComponent('form', 'email')
  assert.equal(email.props.value, 'hello@example.com')
  assert.equal(email.checksPassed, true)
  const submit = session.resolveComponent('form', 'submit')
  assert.equal(submit.checksPassed, true)
  const outbound = []
  session.onOutbound((envelope, metadata) => outbound.push({ envelope, metadata }))
  const envelope = session.dispatchAction('form', 'submit')
  assert.equal(envelope.action.name, 'submit')
  assert.equal(envelope.action.context.email, 'hello@example.com')
  assert.equal(outbound.length, 1)
  assert.deepEqual(outbound[0].metadata.a2uiRendererDataModel.surfaces.form, { email: 'hello@example.com' })
  assert.deepEqual(outbound[0].metadata.a2uiRendererCapabilities[A2UI_VERSION].supportedCatalogIds[0], BASIC_CATALOG_ID)
})

test('surface lifecycle handles progressive creation, updates, errors and deletion', () => {
  const session = createA2uiSession()
  session.ingest({ version: '1.0', createSurface: { surfaceId: 's', components: [{ id: 'root', component: 'Text', text: 'one' }] } })
  session.ingest({ version: '1.0', createSurface: { surfaceId: 's' } })
  assert.equal(session.getDiagnostics().at(-1).code, 'INTEGRITY_ERROR')
  session.ingest({ version: '1.0', updateDataModel: { surfaceId: 's', path: '/name', value: 'A2UI' } })
  session.ingest({ version: '1.0', updateComponents: { surfaceId: 's', components: [{ id: 'root', component: 'Text', text: 'two ${/name}' }] } })
  assert.equal(session.getComponent('s', 'root').text, 'two ${/name}')
  session.ingest({ version: '1.0', deleteSurface: { surfaceId: 's' } })
  assert.equal(session.getSurfaceSnapshot('s'), null)
  session.ingest({ version: '1.0', deleteSurface: { surfaceId: 'missing' } })
  assert.equal(session.getDiagnostics().filter((item) => item.code === 'INTEGRITY_ERROR').length, 1)
})
