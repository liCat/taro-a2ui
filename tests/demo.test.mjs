import test from 'node:test'
import assert from 'node:assert/strict'
import { createA2uiSession } from '../dist/core/index.js'
import { createShowcaseMessages } from '../examples/demo-app/src/demo/demo-data.mjs'

test('Showcase 表单：约定同意项未勾选时提交保持锁定，勾选后才解锁', () => {
  const session = createA2uiSession()
  session.ingest(createShowcaseMessages())
  const submit = () => session.resolveComponent('showcase', 'bookingSubmit')
  const agree = () => session.resolveComponent('showcase', 'bookingAgree')
  assert.equal(submit().checksPassed, false)
  assert.equal(agree().checksPassed, false)
  assert.equal(agree().checkErrors[0].message, '请先同意预约说明')

  session.ingest({ version: '1.0', updateDataModel: { surfaceId: 'showcase', path: '/booking/name', value: '林克' } })
  session.ingest({
    version: '1.0',
    updateDataModel: { surfaceId: 'showcase', path: '/booking/email', value: 'link@example.com' }
  })
  // 姓名与邮箱已合法，但双重否定校验明确要求布尔 true。
  assert.equal(submit().checksPassed, false)
  assert.equal(submit().checkErrors.length, 1)
  assert.equal(submit().checkErrors[0].message, '请先同意预约说明')

  session.writeValue('showcase', '/booking/agree', true)
  assert.equal(agree().checksPassed, true)
  assert.equal(submit().checksPassed, true)
  assert.equal(submit().checkErrors.length, 0)
})
