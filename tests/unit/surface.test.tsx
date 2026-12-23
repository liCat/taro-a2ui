import React, { useState } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  A2uiModal,
  A2uiRenderer,
  A2uiSurface,
  A2uiTabs,
  createA2uiSession
} from '../../src'

afterEach(() => cleanup())

describe('A2uiSurface 与 A2uiRenderer', () => {
  it('空态 → 消息到达后渲染 → 数据更新重渲染，并支持运行时主题切换', async () => {
    const session = createA2uiSession({ locale: 'zh-CN' })
    const { container, rerender } = render(<A2uiSurface session={session} surfaceId='s' theme='jade' />)
    expect(screen.getByText('正在等待界面数据')).toBeTruthy()
    const surface = container.querySelector('.a2ui-surface') as HTMLElement
    expect(surface.style.getPropertyValue('--a2ui-color-primary')).toBe('#0f766e')
    expect(surface.style.getPropertyValue('--a2ui-font-size-md')).toBe('28rpx')

    act(() => {
      session.ingest({
        version: '1.0',
        createSurface: {
          surfaceId: 's',
          dataModel: { name: 'Ada' },
          components: [
            {
              id: 'root',
              component: 'Text',
              text: { '@call': 'formatString', args: { value: '你好，${/name}' } }
            }
          ]
        }
      })
    })
    await waitFor(() => expect(screen.getByText('你好，Ada')).toBeTruthy())
    expect(screen.queryByText('正在等待界面数据')).toBeNull()

    act(() => {
      session.ingest({ version: '1.0', updateDataModel: { surfaceId: 's', path: '/name', value: 'Grace' } })
    })
    await waitFor(() => expect(screen.getByText('你好，Grace')).toBeTruthy())

    rerender(<A2uiSurface session={session} surfaceId='s' theme='midnight' />)
    const themed = container.querySelector('.a2ui-surface') as HTMLElement
    expect(themed.style.getPropertyValue('--a2ui-color-background')).toBe('#0a1120')
    expect(themed.style.getPropertyValue('--a2ui-size-control-md')).toBe('88rpx')

    act(() => {
      session.ingest({ version: '1.0', deleteSurface: { surfaceId: 's' } })
    })
    await waitFor(() => expect(screen.getByText('正在等待界面数据')).toBeTruthy())
  })

  it('A2uiRenderer 枚举 session 的全部 Surface 并随删除更新', async () => {
    const session = createA2uiSession()
    session.ingest([
      {
        version: '1.0',
        createSurface: { surfaceId: 'alpha', components: [{ id: 'root', component: 'Text', text: 'Surface A' }] }
      },
      {
        version: '1.0',
        createSurface: { surfaceId: 'beta', components: [{ id: 'root', component: 'Text', text: 'Surface B' }] }
      }
    ])
    const { container } = render(<A2uiRenderer session={session} theme='aurora' />)
    expect(container.querySelectorAll('.a2ui-surface').length).toBe(2)
    expect(screen.getByText('Surface A')).toBeTruthy()
    expect(screen.getByText('Surface B')).toBeTruthy()
    act(() => {
      session.ingest({ version: '1.0', deleteSurface: { surfaceId: 'alpha' } })
    })
    await waitFor(() => expect(container.querySelectorAll('.a2ui-surface').length).toBe(1))
    expect(screen.queryByText('Surface A')).toBeNull()
    expect(screen.getByText('Surface B')).toBeTruthy()
  })

  it('未收到任何消息时显示可定制的空态插画结构', () => {
    const { container } = render(<A2uiSurface session={createA2uiSession()} surfaceId='missing' theme='aurora' />)
    expect(container.querySelector('.a2ui-surface-empty-art')).toBeTruthy()
    expect(container.querySelector('.a2ui-surface-empty-dot')).toBeTruthy()
    expect(screen.getByText('正在等待界面数据')).toBeTruthy()
  })
})

describe('i18n 与未知组件降级', () => {
  it('en-US locale 切换内置文案，未知组件显示占位而非崩溃', async () => {
    const session = createA2uiSession({ locale: 'en-US' })
    render(<A2uiSurface session={session} surfaceId='s' />)
    expect(screen.getByText('Waiting for UI data')).toBeTruthy()
    expect(
      screen.getByText('Populate it with A2UI createSurface and updateComponents messages')
    ).toBeTruthy()
    act(() => {
      session.ingest({
        version: '1.0',
        createSurface: {
          surfaceId: 's',
          components: [{ id: 'root', component: 'FancyWidget', title: 'nope' }]
        }
      })
    })
    await waitFor(() => expect(screen.getByText('Unsupported component: FancyWidget')).toBeTruthy())
    expect(screen.getByText('This A2UI component is not implemented by @keliyxyz/taro-app-a2ui yet.')).toBeTruthy()
  })

  it('默认中文文案已切换为 @keliyxyz/taro-app-a2ui 包名', async () => {
    const session = createA2uiSession()
    render(<A2uiSurface session={session} surfaceId='s' />)
    act(() => {
      session.ingest({
        version: '1.0',
        createSurface: { surfaceId: 's', components: [{ id: 'root', component: 'MysteryBox' }] }
      })
    })
    await waitFor(() => expect(screen.getByText('不支持的组件：MysteryBox')).toBeTruthy())
    expect(screen.getByText('该 A2UI 组件尚未在 @keliyxyz/taro-app-a2ui 中实现。')).toBeTruthy()
  })
})

describe('独立使用的 Tabs 与 Modal', () => {
  const tabs = [
    { title: '概览', child: 'overview' },
    { title: '明细', child: 'detail' }
  ]

  it('A2uiTabs 受控切换并触发 onChange；非受控内部切换', () => {
    function Controlled() {
      const [index, setIndex] = useState(0)
      return (
        <A2uiTabs tabs={tabs} activeIndex={index} onChange={setIndex}>
          <div>{index === 0 ? '概览内容' : '明细内容'}</div>
        </A2uiTabs>
      )
    }
    const first = render(<Controlled />)
    expect(screen.getByText('概览内容')).toBeTruthy()
    fireEvent.click(screen.getByText('明细'))
    expect(screen.getByText('明细内容')).toBeTruthy()
    expect(screen.getByText('明细').closest('.a2ui-tab')?.className).toContain('is-active')
    fireEvent.click(screen.getByText('明细'))
    expect(screen.getByText('明细内容')).toBeTruthy()
    first.unmount()

    render(
      <A2uiTabs tabs={tabs} defaultActiveIndex={1}>
        <div>静态插槽</div>
      </A2uiTabs>
    )
    expect(screen.getByText('明细').closest('.a2ui-tab')?.getAttribute('aria-selected')).toBe('true')
    fireEvent.click(screen.getByText('概览'))
    expect(screen.getByText('概览').closest('.a2ui-tab')?.getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('明细').closest('.a2ui-tab')?.getAttribute('aria-selected')).toBe('false')
  })

  it('A2uiModal 支持非受控打开、内容区阻止冒泡、遮罩与关闭按钮收起', () => {
    render(
      <A2uiModal trigger={<span>打开弹层</span>}>
        <div>弹层正文</div>
      </A2uiModal>
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByText('打开弹层'))
    const dialog = screen.getByRole('dialog') as HTMLElement
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(dialog.textContent).toContain('弹层正文')
    fireEvent.click(screen.getByText('弹层正文'))
    expect(screen.getByRole('dialog')).toBeTruthy()
    fireEvent.click(dialog.parentElement as HTMLElement)
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByText('打开弹层'))
    fireEvent.click(document.querySelector('.a2ui-modal-close') as HTMLElement)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('A2uiModal 受控 open 与 defaultOpen 均可使用', () => {
    const { rerender } = render(<A2uiModal defaultOpen trigger={<span>默认打开</span>}><div>初始可见</div></A2uiModal>)
    expect(screen.getByRole('dialog').textContent).toContain('初始可见')
    rerender(<A2uiModal open={false} trigger={<span>受控</span>}><div>不可见</div></A2uiModal>)
    expect(screen.queryByRole('dialog')).toBeNull()
    rerender(<A2uiModal open trigger={<span>受控</span>}><div>受控可见</div></A2uiModal>)
    expect(screen.getByRole('dialog').textContent).toContain('受控可见')
  })
})
