import React from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  A2uiAudioPlayer,
  A2uiChoicePicker,
  A2uiDateTimeInput,
  A2uiIcon,
  A2uiImage,
  A2uiSlider,
  A2uiSurface,
  A2uiText,
  A2uiTextField,
  A2uiVideo,
  createA2uiSession,
  createTheme,
  scaleCssValue,
  scaleStyleObject,
  themeToCssVars,
  themeToStyleString,
  themeToTaroVars
} from '../../src'
import { audioInstances, resetAudioInstances } from '../mocks/taro'

afterEach(() => {
  cleanup()
  resetAudioInstances()
})

describe('Taro 运行时单位与主题适配', () => {
  it('主题 Token 使用 750 设计 px，运行时转换为当前端单位', () => {
    const theme = createTheme('aurora')
    expect(themeToCssVars(theme)['--a2ui-font-size-md']).toBe('28px')
    expect(themeToTaroVars(theme)['--a2ui-font-size-md']).toBe('28rpx')
    expect(themeToTaroVars('aurora')['--a2ui-spacing-md']).toBe('20rpx')
    expect(themeToTaroVars('aurora')['--a2ui-radius-lg']).toBe('28rpx')
    expect(themeToTaroVars('aurora')['--a2ui-color-primary']).toBe('#2563eb')
    expect(scaleCssValue('0 16px 44px rgba(37, 99, 235, 0.24)')).toBe('0 16rpx 44rpx rgba(37, 99, 235, 0.24)')
    expect(scaleCssValue('1px solid #e2e8f0')).toBe('1rpx solid #e2e8f0')
    expect(scaleCssValue('160ms')).toBe('160ms')
    expect(scaleCssValue('#ff5500')).toBe('#ff5500')
    expect(scaleCssValue('')).toBe('')
    expect(scaleStyleObject({ fontSize: '28px', lineHeight: '1.5', marginTop: '10px' })).toEqual({
      fontSize: '28rpx',
      lineHeight: '1.5',
      marginTop: '10rpx'
    })
    const css = themeToStyleString(createTheme({ color: { primary: '#0f766e' }, spacing: { md: '24px' } }))
    expect(css).toContain('--a2ui-color-primary:#0f766e')
    expect(css).toContain('--a2ui-spacing-md:24rpx')
    expect(css).toContain('--a2ui-font-size-md:28rpx')
  })
})

describe('基础排版与媒体组件', () => {
  it('A2uiText 渲染安全 Markdown 子集，不执行或注入 HTML', () => {
    const { container } = render(
      <A2uiText text={'# 标题\n\n普通 **强调** 与 `code`\n\n<script>alert(1)</script>\n\n- 列表项'} />
    )
    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('h1')).toBeNull()
    expect(screen.getByText('标题')).toBeTruthy()
    expect(screen.getByText('强调')).toBeTruthy()
    expect(screen.getByText('code')).toBeTruthy()
    expect(screen.getByText('<script>alert(1)</script>')).toBeTruthy()
    expect(screen.getByText(/•\s+列表项/)).toBeTruthy()
    const heading = screen.getByText('标题') as HTMLElement
    expect(heading.getAttribute('style') || '').toContain('font-weight: 700')
    expect(heading.closest('.a2ui-text--body')).toBeTruthy()
  })

  it('A2uiIcon 使用 CSS mask 渲染命名图标，未知名称回退为字母占位', () => {
    const { container, rerender } = render(<A2uiIcon name='star' />)
    const mask = container.querySelector('.a2ui-icon') as HTMLElement
    expect(mask).toBeTruthy()
    const styleText = mask.getAttribute('style') || ''
    expect(styleText).toContain('mask-image')
    expect(styleText).toContain('data:image/svg+xml')
    expect(styleText).toContain('40rpx')
    rerender(<A2uiIcon name='unknown-widget' />)
    expect(container.querySelector('.a2ui-icon')).toBeNull()
    expect(container.querySelector('.a2ui-icon-fallback')?.textContent).toBe('U')
  })

  it('A2uiImage 在无地址、加载失败与恢复地址时展示正确状态', async () => {
    const { container, rerender } = render(<A2uiImage description='封面' />)
    expect(screen.getByText('暂无图片')).toBeTruthy()
    rerender(<A2uiImage url='https://example.com/cover.png' description='封面' fit='contain' variant='header' />)
    const image = container.querySelector('img') as HTMLImageElement
    expect(image.getAttribute('src')).toBe('https://example.com/cover.png')
    expect(image.getAttribute('data-mode')).toBe('aspectFit')
    expect(image.getAttribute('aria-label')).toBe('封面')
    fireEvent.error(image)
    expect(screen.getByText('图片加载失败')).toBeTruthy()
    rerender(<A2uiImage url='https://example.com/cover-v2.png' description='封面' fit='contain' variant='header' />)
    await waitFor(() => expect(container.querySelector('img')).toBeTruthy())
  })

  it('A2uiVideo 在无地址时显示原生降级占位', () => {
    render(<A2uiVideo />)
    expect(screen.getByText('暂无视频地址')).toBeTruthy()
  })

  it('A2uiAudioPlayer 驱动 Taro 音频上下文并在卸载时销毁', () => {
    const { container, unmount } = render(<A2uiAudioPlayer url='https://example.com/rain.mp3' description='雨夜电台' />)
    expect(screen.getByText('雨夜电台')).toBeTruthy()
    expect(screen.getByText('点击播放')).toBeTruthy()
    fireEvent.click(container.querySelector('.a2ui-audio-play') as HTMLElement)
    expect(audioInstances.length).toBe(1)
    const audio = audioInstances[0]
    expect(audio.src).toBe('https://example.com/rain.mp3')
    expect(container.querySelector('.a2ui-audio-play.is-playing')).toBeTruthy()
    expect(screen.getByText('0:00 / 0:00')).toBeTruthy()
    act(() => {
      audio.currentTime = 12
      audio.duration = 30
      audio.handlers.timeUpdate()
    })
    expect(screen.getByText('0:12 / 0:30')).toBeTruthy()
    expect((container.querySelector('.a2ui-audio-progress-value') as HTMLElement).getAttribute('style')).toContain('width: 40%')
    fireEvent.click(container.querySelector('.a2ui-audio-play') as HTMLElement)
    expect(container.querySelector('.a2ui-audio-play.is-playing')).toBeNull()
    act(() => audio.handlers.error())
    expect(screen.getByText('加载失败')).toBeTruthy()
    expect(container.querySelector('.a2ui-audio.has-error')).toBeTruthy()
    unmount()
    expect(audio.destroyed).toBe(true)
  })
})

describe('独立使用的表单组件（非受控 / 受控 / 校验）', () => {
  it('A2uiTextField 支持密码、数字、多行与非受控输入，失焦后展示错误', () => {
    const onChange = vi.fn()
    const { container, unmount } = render(
      <A2uiTextField
        label='邮箱'
        placeholder='name@example.com'
        errors={[{ valid: false, message: '邮箱格式不正确' }]}
        onChange={onChange}
      />
    )
    const input = container.querySelector('.a2ui-field-input') as HTMLInputElement
    expect(input.value).toBe('')
    expect(screen.queryByText('邮箱格式不正确')).toBeNull()
    fireEvent.change(input, { target: { value: 'bad' } })
    expect(onChange).toHaveBeenLastCalledWith('bad')
    expect(input.value).toBe('bad')
    expect(screen.getByText('邮箱格式不正确')).toBeTruthy()
    fireEvent.blur(input)
    expect(container.querySelector('.a2ui-field.has-error')).toBeTruthy()
    unmount()

    const variants = render(
      <div>
        <A2uiTextField variant='obscured' placeholder='密码' />
        <A2uiTextField variant='number' placeholder='数量' />
        <A2uiTextField variant='longText' placeholder='简介' />
      </div>
    )
    expect(variants.container.querySelector('input[type="password"]')).toBeTruthy()
    expect(variants.container.querySelector('input[type="number"]')).toBeTruthy()
    expect(variants.container.querySelector('textarea.a2ui-field-textarea')).toBeTruthy()
  })

  it('A2uiChoicePicker 支持互斥、多选、搜索与空结果', () => {
    const onChange = vi.fn()
    const { container, rerender } = render(
      <A2uiChoicePicker
        label='兴趣'
        options={[
          { label: '界面设计', value: 'design' },
          { label: '前端工程', value: 'engineering' },
          { label: '智能体', value: 'agent' }
        ]}
        defaultValue={['design']}
        variant='multipleSelection'
        displayStyle='chips'
        filterable
        onChange={onChange}
      />
    )
    expect(screen.getByLabelText('搜索选项')).toBeTruthy()
    expect(screen.getByText('界面设计').closest('.a2ui-chip')?.className).toContain('is-selected')
    fireEvent.click(screen.getByText('智能体'))
    expect(onChange).toHaveBeenLastCalledWith(['design', 'agent'])
    expect(screen.getByText('智能体').closest('.a2ui-chip')?.className).toContain('is-selected')
    fireEvent.click(screen.getByText('界面设计'))
    expect(onChange).toHaveBeenLastCalledWith(['agent'])
    fireEvent.change(screen.getByLabelText('搜索选项'), { target: { value: '设计' } })
    expect(screen.queryByText('智能体')).toBeNull()
    expect(screen.getByText('界面设计')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('搜索选项'), { target: { value: '不存在' } })
    expect(screen.queryByText('界面设计')).toBeNull()
    expect(screen.getByText('没有匹配的选项')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('搜索选项'), { target: { value: '' } })

    rerender(
      <A2uiChoicePicker
        label='方案'
        options={[{ label: '标准体验', value: 'standard' }, { label: '深度体验', value: 'deep' }]}
        value={['standard']}
        variant='mutuallyExclusive'
        onChange={onChange}
      />
    )
    fireEvent.click(screen.getByText('深度体验'))
    expect(onChange).toHaveBeenLastCalledWith(['deep'])
    // 受控模式：父组件尚未更新 value 前保持原选中项。
    expect(container.querySelector('.a2ui-choice-row.is-selected')?.textContent).toContain('标准体验')
    rerender(
      <A2uiChoicePicker
        label='方案'
        options={[{ label: '标准体验', value: 'standard' }, { label: '深度体验', value: 'deep' }]}
        value={['deep']}
        variant='mutuallyExclusive'
        onChange={onChange}
      />
    )
    expect(container.querySelector('.a2ui-choice-row.is-selected')?.textContent).toContain('深度体验')
  })

  it('A2uiSlider 根据 steps 计算步长并在 change 时同步显示值与回调', () => {
    const onChange = vi.fn()
    const { container } = render(
      <A2uiSlider label='预算（元）' min={500} max={5000} steps={18} defaultValue={2400} onChange={onChange} />
    )
    const slider = container.querySelector('input[type="range"]') as HTMLInputElement
    expect(slider.min).toBe('500')
    expect(slider.max).toBe('5000')
    expect(Number(slider.step)).toBeCloseTo(250, 5)
    expect(screen.getByText('2400')).toBeTruthy()
    fireEvent.change(slider, { target: { value: '3500' } })
    expect(onChange).toHaveBeenLastCalledWith(3500)
    expect(screen.getByText('3500')).toBeTruthy()
  })

  it('A2uiDateTimeInput 组合日期与时间，并支持禁用态', () => {
    const onChange = vi.fn()
    const { container, rerender } = render(
      <A2uiDateTimeInput label='到访时间' enableDate enableTime defaultValue='2026-12-28T14:30' onChange={onChange} />
    )
    expect(screen.getByText('2026-12-28')).toBeTruthy()
    expect(screen.getByText('14:30')).toBeTruthy()
    fireEvent.change(container.querySelector('input[type="date"]') as HTMLInputElement, { target: { value: '2026-12-30' } })
    expect(onChange).toHaveBeenLastCalledWith('2026-12-30T14:30')
    expect(screen.getByText('2026-12-30')).toBeTruthy()
    fireEvent.change(container.querySelector('input[type="time"]') as HTMLInputElement, { target: { value: '16:45' } })
    expect(onChange).toHaveBeenLastCalledWith('2026-12-30T16:45')
    expect(screen.getByText('16:45')).toBeTruthy()
    rerender(<A2uiDateTimeInput label='到访时间' />)
    expect(screen.getByText('未启用日期或时间选择')).toBeTruthy()
  })

  it('受控 TextField 跟随 value 变化，并在协议绑定下写入 session', () => {
    const session = createA2uiSession()
    session.ingest({
      version: '1.0',
      createSurface: {
        surfaceId: 'form',
        dataModel: { name: '' },
        components: [
          {
            id: 'root',
            component: 'TextField',
            label: '昵称',
            placeholder: '请输入昵称',
            value: { '@path': '/name' },
            '@checks': [{ condition: { '@call': 'required', args: { value: { '@path': '/name' } } }, message: '请填写昵称' }]
          }
        ]
      }
    })
    render(<A2uiSurface session={session} surfaceId='form' />)
    const input = screen.getByPlaceholderText('请输入昵称') as HTMLInputElement
    expect(screen.queryByText('请填写昵称')).toBeNull()
    fireEvent.change(input, { target: { value: 'Ada' } })
    expect(session.getSurfaceSnapshot('form').dataModel.name).toBe('Ada')
    expect(session.resolveComponent('form', 'root').props.value).toBe('Ada')
    expect(session.resolveComponent('form', 'root').checksPassed).toBe(true)
    expect(screen.queryByText('请填写昵称')).toBeNull()
    fireEvent.change(input, { target: { value: '' } })
    expect(screen.getByText('请填写昵称')).toBeTruthy()
    expect(session.resolveComponent('form', 'root').checksPassed).toBe(false)
  })
})
