import React, { useEffect, useState } from 'react'
import { Text, View } from '@tarojs/components'
import type { A2uiChildRef, A2uiSession } from '../types.js'
import { scaleCssValue } from '../runtime/units.js'
import { useA2uiMessages, useA2uiTheme } from '../runtime/context.js'
import { A2uiText } from './A2uiText.js'
import { A2uiIcon } from './A2uiIcon.js'
import { A2uiImage, A2uiVideo, A2uiAudioPlayer } from './A2uiMedia.js'
import { A2uiRow, A2uiColumn, A2uiList, A2uiCard, A2uiDivider, A2uiButton } from './A2uiLayout.js'
import { A2uiTabs } from './A2uiTabs.js'
import { A2uiModal } from './A2uiModal.js'
import { A2uiTextField } from './A2uiTextField.js'
import { A2uiCheckBox } from './A2uiCheckBox.js'
import { A2uiChoicePicker } from './A2uiChoicePicker.js'
import { A2uiSlider } from './A2uiSlider.js'
import { A2uiDateTimeInput } from './A2uiDateTimeInput.js'

export interface A2uiNodeProps {
  session: A2uiSession
  surfaceId: string
  componentId: string
  scopePath?: string
  /** 模板 List 中的索引；-1 表示不在模板作用域内。 */
  index?: number
  /** A2uiSurface 订阅 session 后递增的渲染标识，用于穿透缓存。 */
  revision?: number
}

type WeightedChild = A2uiChildRef & { weight: number | null }
type CellKind = 'row' | 'column' | 'list-horizontal' | 'list-vertical'

function markdownLabel(text: unknown): string {
  return String(text === null || text === undefined ? '' : text)
    .replace(/[*_`#>]/g, '')
    .trim()
}

type ButtonContent = { label: string; iconName: any; custom: boolean }

/**
 * 协议分发节点：解析 A2UI 组件记录、计算绑定与校验结果，再映射到对应的 Taro React 组件。
 * 递归渲染 Row/Column/List/Card/Tabs/Modal/Button 的子节点，是组件库的核心。
 */
export function A2uiNode({
  session,
  surfaceId,
  componentId,
  scopePath = '/',
  index = -1,
  revision = 0
}: A2uiNodeProps) {
  const theme = useA2uiTheme()
  const messages = useA2uiMessages()
  const [tabIndex, setTabIndex] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)

  // 读取 revision：session 是外部 store，通知到达后需要重新解析组件与子节点。
  void revision
  const scopeIndex = index >= 0 ? index : null
  const component = session && surfaceId && componentId
    ? session.resolveComponent(surfaceId, componentId, scopePath, scopeIndex)
    : null
  const type = component ? component.component : ''
  const model: Record<string, any> = component ? component.props : {}
  const checkErrors = component ? component.checkErrors : []
  const checksPassed = component ? component.checksPassed : true
  const a11y = component ? component.accessibility : {}
  const valuePath = component ? component.bindings.value : null
  const tabs = type === 'Tabs' && Array.isArray(model.tabs) ? model.tabs.filter((tab: any) => tab && tab.child) : []
  const maxTabIndex = Math.max(0, tabs.length - 1)
  const safeTabIndex = Math.min(Math.max(tabIndex, 0), maxTabIndex)

  useEffect(() => {
    if (tabIndex > maxTabIndex) setTabIndex(maxTabIndex)
  }, [tabs.length])

  if (!component) {
    return <View className='a2ui-node-missing' />
  }

  const rawChildren = session.getChildren(surfaceId, componentId, scopePath, scopeIndex)
  const children: WeightedChild[] = rawChildren.map((child) => {
    const record = session.getComponent(surfaceId, child.componentId)
    let weight: number | null = null
    if (record && record.weight !== undefined && record.weight !== null) weight = Number(record.weight)
    return { ...child, weight }
  })
  const triggerChild = session.getSingleChild(surfaceId, componentId, 'trigger', scopePath, scopeIndex)
  const contentChild = session.getSingleChild(surfaceId, componentId, 'content', scopePath, scopeIndex)
  const cardChild = session.getSingleChild(surfaceId, componentId, 'child', scopePath, scopeIndex)
  const buttonChild = cardChild

  let buttonContent: ButtonContent = { label: '', iconName: null, custom: false }
  if (type === 'Button' && buttonChild) {
    const record = session.getComponent(surfaceId, buttonChild.componentId)
    const resolved = session.resolveComponent(surfaceId, buttonChild.componentId, buttonChild.scopePath, buttonChild.index)
    if (record && resolved) {
      if (record.component === 'Text') {
        buttonContent = { label: markdownLabel(resolved.props.text), iconName: null, custom: false }
      } else if (record.component === 'Icon') {
        buttonContent = { label: '', iconName: resolved.props.name, custom: false }
      } else {
        buttonContent = { label: '', iconName: null, custom: true }
      }
    }
  }

  function renderChild(child: { componentId: string; scopePath: string; index: number | null }, key?: React.Key) {
    return (
      <A2uiNode
        key={key}
        session={session}
        surfaceId={surfaceId}
        componentId={child.componentId}
        scopePath={child.scopePath}
        index={child.index === null ? -1 : child.index}
        revision={revision}
      />
    )
  }

  function cellStyle(child: WeightedChild, kind: CellKind, position: number, length: number): Record<string, any> {
    const style: Record<string, any> = {}
    const gap = scaleCssValue(theme.spacing.md || '20px')
    const hasWeight = child.weight !== null && Number.isFinite(child.weight)
    if (kind === 'row') {
      style.flex = hasWeight ? `${child.weight} 1 0` : '0 0 auto'
      style.minWidth = '0'
      if (position < length - 1) style.marginRight = gap
    } else if (kind === 'column') {
      style.width = '100%'
      if (hasWeight) style.flexGrow = String(child.weight)
      if (position < length - 1) style.marginBottom = gap
    } else if (kind === 'list-horizontal') {
      style.flexShrink = '0'
      if (position < length - 1) style.marginRight = gap
    } else {
      style.width = '100%'
      if (position < length - 1) style.marginBottom = gap
    }
    return style
  }

  function handleButtonAction() {
    if (!checksPassed) return
    session.dispatchAction(surfaceId, componentId, scopePath, scopeIndex)
  }

  function handleTabsChange(next: number) {
    setTabIndex(Number(next) || 0)
  }

  function renderCells(kind: CellKind) {
    const layoutKind: CellKind =
      kind === 'column' ? 'column' : kind === 'row' ? 'row' : kind
    return children.map((child, position) => (
      <View
        key={child.key}
        className='a2ui-cell'
        style={cellStyle(child, layoutKind, position, children.length) as any}
      >
        {renderChild(child)}
      </View>
    ))
  }

  if (type === 'Text') {
    return <A2uiText text={model.text} variant={model.variant || 'body'} weight={model.weight} componentId={componentId} a11y={a11y} />
  }
  if (type === 'Image') {
    return (
      <A2uiImage
        url={model.url}
        description={model.description}
        fit={model.fit || 'cover'}
        variant={model.variant || 'mediumFeature'}
        componentId={componentId}
        a11y={a11y}
      />
    )
  }
  if (type === 'Icon') {
    return <A2uiIcon name={model.name} size={model.size} color={model.color} a11y={a11y} />
  }
  if (type === 'Video') {
    return <A2uiVideo url={model.url} posterUrl={model.posterUrl} componentId={componentId} a11y={a11y} />
  }
  if (type === 'AudioPlayer') {
    return <A2uiAudioPlayer url={model.url} description={model.description} componentId={componentId} a11y={a11y} />
  }
  if (type === 'Row') {
    return (
      <A2uiRow justify={model.justify || 'start'} align={model.align || 'stretch'} componentId={componentId} a11y={a11y}>
        {renderCells('row')}
      </A2uiRow>
    )
  }
  if (type === 'Column') {
    return (
      <A2uiColumn justify={model.justify || 'start'} align={model.align || 'stretch'} componentId={componentId} a11y={a11y}>
        {renderCells('column')}
      </A2uiColumn>
    )
  }
  if (type === 'List') {
    const horizontal = (model.direction || 'vertical') === 'horizontal'
    return (
      <A2uiList direction={model.direction || 'vertical'} align={model.align || 'stretch'} componentId={componentId} a11y={a11y}>
        {renderCells(horizontal ? 'list-horizontal' : 'list-vertical')}
      </A2uiList>
    )
  }
  if (type === 'Card') {
    return <A2uiCard componentId={componentId} a11y={a11y}>{cardChild ? renderChild(cardChild) : null}</A2uiCard>
  }
  if (type === 'Tabs') {
    return (
      <A2uiTabs tabs={tabs} activeIndex={safeTabIndex} componentId={componentId} a11y={a11y} onChange={handleTabsChange}>
        {tabs.map((tab: any, i: number) => (
          <View key={i} className='a2ui-tab-panel' style={{ display: i === safeTabIndex ? 'block' : 'none' }}>
            <A2uiNode
              session={session}
              surfaceId={surfaceId}
              componentId={tab.child}
              scopePath={scopePath}
              index={index}
              revision={revision}
            />
          </View>
        ))}
      </A2uiTabs>
    )
  }
  if (type === 'Modal') {
    return (
      <A2uiModal
        open={modalOpen}
        componentId={componentId}
        a11y={a11y}
        onOpenChange={(next) => setModalOpen(next)}
        trigger={triggerChild ? renderChild(triggerChild) : null}
      >
        {contentChild ? renderChild(contentChild) : null}
      </A2uiModal>
    )
  }
  if (type === 'Divider') {
    return <A2uiDivider axis={model.axis || 'horizontal'} a11y={a11y} />
  }
  if (type === 'Button') {
    return (
      <A2uiButton
        childId={buttonChild ? buttonChild.componentId : null}
        label={buttonContent.label}
        iconName={buttonContent.iconName}
        variant={model.variant || 'default'}
        disabled={!checksPassed}
        loading={false}
        componentId={componentId}
        a11y={a11y}
        onAction={handleButtonAction}
      >
        {buttonChild && buttonContent.custom ? renderChild(buttonChild) : null}
      </A2uiButton>
    )
  }
  if (type === 'TextField') {
    return (
      <A2uiTextField
        session={session}
        surfaceId={surfaceId}
        componentId={componentId}
        valuePath={valuePath}
        label={model.label}
        value={model.value}
        placeholder={model.placeholder || ''}
        variant={model.variant || 'shortText'}
        errors={checkErrors}
        a11y={a11y}
      />
    )
  }
  if (type === 'CheckBox') {
    return (
      <A2uiCheckBox
        session={session}
        surfaceId={surfaceId}
        componentId={componentId}
        valuePath={valuePath}
        label={model.label}
        value={model.value}
        errors={checkErrors}
        a11y={a11y}
      />
    )
  }
  if (type === 'ChoicePicker') {
    return (
      <A2uiChoicePicker
        session={session}
        surfaceId={surfaceId}
        componentId={componentId}
        valuePath={valuePath}
        label={model.label || ''}
        options={model.options || []}
        value={model.value}
        variant={model.variant || 'mutuallyExclusive'}
        displayStyle={model.displayStyle || 'checkbox'}
        filterable={model.filterable === true}
        errors={checkErrors}
        a11y={a11y}
      />
    )
  }
  if (type === 'Slider') {
    return (
      <A2uiSlider
        session={session}
        surfaceId={surfaceId}
        componentId={componentId}
        valuePath={valuePath}
        label={model.label || ''}
        value={model.value}
        min={model.min}
        max={model.max}
        steps={model.steps}
        errors={checkErrors}
        a11y={a11y}
      />
    )
  }
  if (type === 'DateTimeInput') {
    return (
      <A2uiDateTimeInput
        session={session}
        surfaceId={surfaceId}
        componentId={componentId}
        valuePath={valuePath}
        label={model.label || ''}
        value={model.value}
        enableDate={model.enableDate === true}
        enableTime={model.enableTime === true}
        min={model.min}
        max={model.max}
        errors={checkErrors}
        a11y={a11y}
      />
    )
  }

  return (
    <View className='a2ui-unknown' id={`a2ui-unknown-${componentId}`}>
      <Text className='a2ui-unknown-title'>
        {messages.unsupportedComponentTitle}
        {type}
      </Text>
      <Text className='a2ui-unknown-desc'>{messages.unsupportedComponentDescription}</Text>
    </View>
  )
}

export default A2uiNode
