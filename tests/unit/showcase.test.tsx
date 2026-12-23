import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { A2uiSurface, createA2uiSession } from '../../src'
import type { A2uiSession } from '../../src'
import { createShowcaseMessages } from '../../examples/demo-app/src/demo/demo-data.mjs'
import { attachDemoAgent } from '../../examples/demo-app/src/demo/mock-agent.mjs'

afterEach(() => cleanup())

function setupShowcase(theme: any = 'aurora') {
  const session: A2uiSession = createA2uiSession({ locale: 'zh-CN' })
  const disconnect = attachDemoAgent(session)
  session.ingest(createShowcaseMessages())
  const utils = render(<A2uiSurface session={session} surfaceId='showcase' theme={theme} />)
  return { session, disconnect, ...utils }
}

function panelList(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll('.a2ui-tabs-content > .a2ui-tab-panel')) as HTMLElement[]
}

function buttonByText(scope: HTMLElement, text: string): HTMLElement {
  const label = within(scope).getByText(text)
  const button = label.closest('.a2ui-button') as HTMLElement | null
  if (!button) throw new Error(`Button not found for text: ${text}`)
  return button
}

describe('完整 Showcase 集成（演示消息 → Taro React 组件）', () => {
  it('渲染卡片、模板 List、Markdown、图标与三套主题变量', () => {
    const { container, session, rerender } = setupShowcase('aurora')
    expect(container.querySelectorAll('.a2ui-tab').length).toBe(3)
    expect(screen.getByText('下午好，体验官')).toBeTruthy()
    expect(screen.getByText('为你精选')).toBeTruthy()
    // 模板 List：/destinations 的三条数据通过相对路径作用域渲染为卡片。
    expect(screen.getByText('松间温泉 · 山野疗愈')).toBeTruthy()
    expect(screen.getByText('云上书房 · 灵感夜谈')).toBeTruthy()
    expect(screen.getByText('港湾晚宴 · 主厨餐桌')).toBeTruthy()
    expect(screen.getByText('¥1,280')).toBeTruthy()
    const cards = container.querySelectorAll('.a2ui-card')
    expect(cards.length).toBeGreaterThan(3)
    const textField = container.querySelector('input[placeholder="输入昵称，体验本地双向绑定"]') as HTMLInputElement
    expect(textField).toBeTruthy()
    expect(textField.value).toBe('')

    const icons = container.querySelectorAll('.a2ui-icon')
    expect(icons.length).toBeGreaterThan(3)
    expect(icons[0].getAttribute('style') || '').toContain('mask-image')
    expect(icons[0].getAttribute('style') || '').toContain('data:image/svg+xml')

    const surface = container.querySelector('.a2ui-surface') as HTMLElement
    expect(surface.style.getPropertyValue('--a2ui-color-primary')).toBe('#2563eb')
    expect(surface.style.getPropertyValue('--a2ui-font-size-md')).toBe('28rpx')
    expect(surface.style.getPropertyValue('--a2ui-shadow-card')).toContain('16rpx')

    rerender(<A2uiSurface session={session} surfaceId='showcase' theme='midnight' />)
    const midnight = container.querySelector('.a2ui-surface') as HTMLElement
    expect(midnight.style.getPropertyValue('--a2ui-color-background')).toBe('#0a1120')
    expect(midnight.style.getPropertyValue('--a2ui-color-text')).toBe('#f2f6ff')
    expect(screen.getByText('松间温泉 · 山野疗愈')).toBeTruthy()
  })

  it('Tabs 切换面板，Modal 触发 action、回写数据并支持关闭', async () => {
    const { container } = setupShowcase()
    const panels = panelList(container)
    expect(panels.length).toBe(3)
    expect(panels[0].style.display).toBe('block')
    expect(panels[1].style.display).toBe('none')

    fireEvent.click(screen.getByText('组件画廊'))
    expect(panels[1].style.display).toBe('block')
    expect(panels[0].style.display).toBe('none')
    expect(screen.getByText('组件画廊').closest('.a2ui-tab')?.className).toContain('is-active')
    expect(screen.getByText('组件画廊').closest('.a2ui-tab')?.getAttribute('aria-selected')).toBe('true')

    fireEvent.click(screen.getByText('场景体验'))
    fireEvent.click(screen.getByText('预订体验名额'))
    const dialog = screen.getByRole('dialog') as HTMLElement
    expect(dialog.getAttribute('aria-label')).toBe('弹窗内容')
    expect(within(dialog).getByText('到访日期与时间')).toBeTruthy()
    expect(within(dialog).getByText('2026-12-29')).toBeTruthy()
    expect(within(dialog).getByText('15:00')).toBeTruthy()
    // 点击弹层内部不应关闭。
    fireEvent.click(within(dialog).getByText('体验方案'))
    expect(screen.getByRole('dialog')).toBeTruthy()

    fireEvent.click(within(dialog).getByText('深度体验'))
    expect(within(dialog).getByText('深度体验').closest('.a2ui-chip')?.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(within(dialog).getByText('确认预订'))
    await waitFor(() =>
      expect(
        within(screen.getByRole('dialog')).getByText(/已为你保留 2026-12-29 15:00 的深度体验名额/)
      ).toBeTruthy()
    )
    expect(within(screen.getByRole('dialog')).getByText(/稍后将收到确认信息/)).toBeTruthy()
    fireEvent.click(screen.getByRole('dialog').querySelector('.a2ui-modal-close') as HTMLElement)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('组件画廊：TextField、可搜索多选 ChoicePicker、Slider、CheckBox 实时写回数据模型', () => {
    const { container, session } = setupShowcase()
    fireEvent.click(screen.getByText('组件画廊'))
    const gallery = panelList(container)[1]

    const nickname = within(gallery).getByPlaceholderText('输入昵称，体验本地双向绑定') as HTMLInputElement
    fireEvent.change(nickname, { target: { value: 'Nova' } })
    expect(nickname.value).toBe('Nova')
    expect(session.getSurfaceSnapshot('showcase').dataModel.profile.name).toBe('Nova')

    const search = within(gallery).getByPlaceholderText('搜索选项') as HTMLInputElement
    fireEvent.change(search, { target: { value: '智能' } })
    expect(within(gallery).queryByText('界面设计')).toBeNull()
    fireEvent.click(within(gallery).getByText('智能体'))
    expect(session.getSurfaceSnapshot('showcase').dataModel.profile.interests).toEqual(['design', 'agent'])
    fireEvent.change(search, { target: { value: '' } })
    expect(within(gallery).getByText('界面设计').closest('.a2ui-chip')?.className).toContain('is-selected')
    expect(within(gallery).getByText('智能体').closest('.a2ui-chip')?.className).toContain('is-selected')
    expect(within(gallery).getByText('前端工程').closest('.a2ui-chip')?.className).not.toContain('is-selected')

    const slider = within(gallery).getByLabelText('体验预算（元）') as HTMLInputElement
    expect(Number(slider.step)).toBeCloseTo(500, 5)
    fireEvent.change(slider, { target: { value: '1500' } })
    expect(session.getSurfaceSnapshot('showcase').dataModel.profile.budget).toBe(1500)
    expect(within(gallery).getByText('1500')).toBeTruthy()

    const agreeLabel = within(gallery).getByText('希望收到主题 Token 更新提示')
    expect(agreeLabel.closest('.a2ui-check-row')?.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(agreeLabel)
    expect(session.getSurfaceSnapshot('showcase').dataModel.profile.agree).toBe(false)
    expect(within(gallery).getByText('希望收到主题 Token 更新提示').closest('.a2ui-check-row')?.getAttribute('aria-checked')).toBe('false')

    fireEvent.click(within(gallery).getByText('默认按钮'))
    expect(session.getSurfaceSnapshot('showcase').dataModel.notify.message).toBe('默认按钮已触发 A2UI action。')
  })

  it('表单校验：错误提示出现/清除、@checks 解锁提交、action 上下文、模拟 Agent 回写与重置', async () => {
    const { container, session } = setupShowcase()
    const outbound: any[] = []
    session.onOutbound((envelope: any) => {
      if (envelope && envelope.action) outbound.push(envelope.action)
    })
    fireEvent.click(screen.getByText('表单校验'))
    const form = panelList(container)[2]

    const submit = buttonByText(form, '提交预约')
    expect(submit.getAttribute('aria-disabled')).toBe('true')
    expect(submit.getAttribute('role')).toBe('button')

    const nameInput = within(form).getByPlaceholderText('请输入姓名') as HTMLInputElement
    const emailInput = within(form).getByPlaceholderText('name@example.com') as HTMLInputElement
    const agreeLabel = within(form).getByText('我同意使用以上信息预留体验名额')
    expect(agreeLabel.closest('.a2ui-check-row')?.getAttribute('aria-checked')).toBe('false')
    expect(within(form).getByText('请先同意预约说明')).toBeTruthy()

    fireEvent.change(nameInput, { target: { value: '林克' } })
    expect(session.getSurfaceSnapshot('showcase').dataModel.booking.name).toBe('林克')
    expect(buttonByText(form, '提交预约').getAttribute('aria-disabled')).toBe('true')

    fireEvent.change(emailInput, { target: { value: 'not-an-email' } })
    expect(within(form).getByText('邮箱格式似乎不正确')).toBeTruthy()
    expect(buttonByText(form, '提交预约').getAttribute('aria-disabled')).toBe('true')

    fireEvent.change(emailInput, { target: { value: 'link@example.com' } })
    expect(within(form).queryByText('邮箱格式似乎不正确')).toBeNull()
    // 姓名与邮箱已通过，但“同意预约说明”的布尔校验仍未通过，提交保持锁定。
    expect(within(form).getByText('请先同意预约说明')).toBeTruthy()
    expect(buttonByText(form, '提交预约').getAttribute('aria-disabled')).toBe('true')

    // 体验方案、日期时间、附件、Slider、CheckBox 均已通过 A2UI 绑定保持可用。
    fireEvent.click(screen.getByText('摄影记录'))
    expect(session.getSurfaceSnapshot('showcase').dataModel.booking.addons).toEqual(['window', 'photo'])

    fireEvent.click(within(form).getByText('我同意使用以上信息预留体验名额'))
    expect(session.getSurfaceSnapshot('showcase').dataModel.booking.agree).toBe(true)
    expect(within(form).queryByText('请先同意预约说明')).toBeNull()
    const enabledSubmit = buttonByText(form, '提交预约')
    expect(enabledSubmit.getAttribute('aria-disabled')).toBe('false')

    fireEvent.click(enabledSubmit)
    expect(outbound.length).toBe(1)
    expect(outbound[0].name).toBe('submit_booking')
    expect(outbound[0].sourceComponentId).toBe('bookingSubmit')
    expect(outbound[0].surfaceId).toBe('showcase')
    expect(outbound[0].timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(outbound[0].context).toEqual({
      name: '林克',
      email: 'link@example.com',
      plan: ['standard'],
      dateTime: '2026-12-28T14:30',
      addons: ['window', 'photo'],
      budget: 2400
    })

    await waitFor(() => expect(within(form).getByText('预约已提交')).toBeTruthy())
    expect(within(form).getByText(/确认邮件将发送至 link@example\.com/)).toBeTruthy()
    expect(session.getSurfaceSnapshot('showcase').dataModel.booking.status).toContain('林克')

    fireEvent.click(within(form).getByText('重置表单'))
    await waitFor(() => {
      expect((within(form).getByPlaceholderText('请输入姓名') as HTMLInputElement).value).toBe('')
      expect((within(form).getByPlaceholderText('name@example.com') as HTMLInputElement).value).toBe('')
    })
    expect(session.getSurfaceSnapshot('showcase').dataModel.booking.agree).toBe(false)
    expect(buttonByText(form, '提交预约').getAttribute('aria-disabled')).toBe('true')
    expect(within(form).getByText('表单已重置，请重新填写。')).toBeTruthy()
  })
})
