/**
 * Tiny deterministic in-browser "agent" for the offline demo.
 * It listens to A2UI outbound action envelopes and streams back
 * updateDataModel messages, demonstrating the full interaction loop.
 */

const PLAN_LABELS = {
  standard: '标准体验',
  deep: '深度体验'
}

function planLabel(value) {
  const key = Array.isArray(value) ? value[0] : value
  return PLAN_LABELS[key] || '标准体验'
}

function prettyDateTime(value) {
  return String(value || '').replace('T', ' ')
}

function model(surfaceId, path, value) {
  return { version: '1.0', updateDataModel: { surfaceId, path, value } }
}

export function attachDemoAgent(session) {
  return session.onOutbound((envelope) => {
    if (!envelope || !envelope.action) return
    const { name, surfaceId, context = {} } = envelope.action
    if (name === 'open_quick_booking') {
      session.ingest(model(surfaceId, '/notify/message', '已打开快速预订弹层，选择时间与方案后确认。'))
      return
    }
    if (name === 'add_wishlist') {
      session.ingest(model(surfaceId, '/notify/message', `已将这份清单加入心愿单 · 当前主题：${context.theme || '云境蓝'}`))
      return
    }
    if (name === 'quick_confirm') {
      const message = `已为你保留 ${prettyDateTime(context.dateTime)} 的${planLabel(context.plan)}名额，稍后将收到确认信息。`
      session.ingest(model(surfaceId, '/quick/status', message))
      return
    }
    if (name === 'submit_booking') {
      const message = `**预约已提交** · 已为 ${context.name || '你'} 保留 ${prettyDateTime(context.dateTime)} 的${planLabel(context.plan)}名额，确认邮件将发送至 ${context.email || '你的邮箱'}。`
      session.ingest(model(surfaceId, '/booking/status', message))
      return
    }
    if (name === 'reset_booking') {
      session.ingest([
        model(surfaceId, '/booking/name', ''),
        model(surfaceId, '/booking/email', ''),
        model(surfaceId, '/booking/plan', ['standard']),
        model(surfaceId, '/booking/dateTime', '2026-12-28T14:30'),
        model(surfaceId, '/booking/addons', ['window']),
        model(surfaceId, '/booking/budget', 2400),
        model(surfaceId, '/booking/agree', false),
        model(surfaceId, '/booking/status', '表单已重置，请重新填写。')
      ])
      return
    }
    if (name === 'demo_notify') {
      session.ingest(model(surfaceId, '/notify/message', context.message || '已收到 A2UI action。'))
    }
  })
}
