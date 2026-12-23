/**
 * 公共类型定义：与 uni-app-a2ui 的协议类型保持同构，组件 Props 另行在组件文件导出。
 */

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue }

export interface A2uiTheme {
  __a2uiTheme?: boolean
  key?: string
  color: Record<string, string>
  typography: Record<string, string>
  radius: Record<string, string>
  spacing: Record<string, string>
  size: Record<string, string>
  shadow: Record<string, string>
  motion: Record<string, string>
}

export type ThemeInput = string | Partial<A2uiTheme> | { key?: string; overrides?: Partial<A2uiTheme> }

export interface A2uiDiagnostic {
  code: string
  message: string
  surfaceId?: string
  componentId?: string
  property?: string
  path?: string
  [key: string]: unknown
}

export interface A2uiCheckResult {
  valid: boolean
  message?: string
  code?: string
  severity?: string
  [key: string]: unknown
}

export interface A2uiResolvedComponent {
  id: string
  component: string
  raw: Record<string, any>
  props: Record<string, any>
  checks: A2uiCheckResult[]
  checkErrors: A2uiCheckResult[]
  checksPassed: boolean
  accessibility: Record<string, any>
  bindings: { value: string | null }
  scopePath: string
  index: number | null
}

export interface A2uiChildRef {
  key: string
  componentId: string
  scopePath: string
  index: number | null
}

export interface A2uiPendingAgentCall {
  functionCallId: string
  surfaceId: string
  componentId: string | null
  name: string
  createdAt: number
}

export type AgentFunctionOutcome =
  | { ok: true; value: JsonValue }
  | { ok: false; error: Record<string, any> }

export interface A2uiRenderFunctionContext {
  surface?: Record<string, any>
  surfaceId?: string
  scopePath?: string
  index?: number | null
  userActivated?: boolean
  locale?: string
  resolvePath?: (path: string) => any
  callFunction?: (name: string, args?: Record<string, any>, meta?: Record<string, any>) => any
  openUrl?: (url: string) => any
}

export type A2uiFunction = (args: Record<string, any>, ctx: A2uiRenderFunctionContext) => any

export interface A2uiSessionOptions {
  locale?: string
  strict?: boolean
  agentTimeout?: number
  catalogIds?: string[]
  functions?: Record<string, A2uiFunction>
  onAgentFunctionResponse?: (
    outcome: AgentFunctionOutcome,
    meta: { functionCallId: string; surfaceId: string; componentId: string | null; name: string }
  ) => void
  host?: {
    openUrl?: (url: string, options: { userActivated: boolean }) => any
  }
  onDiagnostic?: (diagnostic: A2uiDiagnostic) => void
}

export interface A2uiSession {
  readonly version: string
  readonly basicCatalogId: string
  readonly locale: string
  readonly revision: number
  ingest(input: Record<string, any> | Record<string, any>[]): void
  subscribe(listener: (event: { surfaceId?: string; revision: number }) => void): () => void
  onOutbound(listener: (envelope: Record<string, any>, metadata: Record<string, any>) => void): () => void
  resolveComponent(
    surfaceId: string,
    componentId: string,
    scopePath?: string,
    index?: number | null
  ): A2uiResolvedComponent | null
  getChildren(surfaceId: string, componentId: string, scopePath?: string, index?: number | null): A2uiChildRef[]
  getSingleChild(
    surfaceId: string,
    componentId: string,
    propName: string,
    scopePath?: string,
    index?: number | null
  ): { componentId: string; scopePath: string; index: number | null } | null
  dispatchAction(
    surfaceId: string,
    componentId: string,
    scopePath?: string,
    index?: number | null
  ): Record<string, any> | Promise<AgentFunctionOutcome> | null
  getPendingAgentCalls(surfaceId?: string): A2uiPendingAgentCall[]
  registerScopeHint(surfaceId: string, componentId: string, scopePath?: string, index?: number | null): void
  writeValue(surfaceId: string, path: string, value: JsonValue): void
  getComponent(surfaceId: string, componentId: string): Record<string, any> | null
  getSurfaceIds(): string[]
  getSurfaceSnapshot(surfaceId: string): Record<string, any> | null
  getCapabilitiesMetadata(): Record<string, any>
  getTransportMetadata(surfaceId?: string): Record<string, any>
  getDiagnostics(): A2uiDiagnostic[]
  dispose(): void
}

export interface A2uiMarkdownBlock {
  kind: string
  style: Record<string, string>
  segments: Array<{ text: string; style: Record<string, string> }>
}

export type A2uiBuiltInMessageKey =
  | 'surfaceEmptyTitle'
  | 'surfaceEmptyDescription'
  | 'unsupportedComponentTitle'
  | 'unsupportedComponentDescription'
  | 'checkboxAria'
  | 'textFieldDefaultError'
  | 'textFieldAria'
  | 'dateTimeAria'
  | 'selectDate'
  | 'selectTime'
  | 'dateTimeDisabled'
  | 'modalAria'
  | 'modalClose'
  | 'sliderAria'
  | 'videoAria'
  | 'videoLoadFailed'
  | 'videoNoSource'
  | 'imageAria'
  | 'imageLoadFailed'
  | 'imageNoSource'
  | 'choiceAria'
  | 'choiceSearchPlaceholder'
  | 'choiceEmpty'
  | 'audioAria'
  | 'audioLoadFailed'
  | 'audioNoSource'
  | 'audioTapToPlay'
  | 'audioPause'
  | 'audioPlay'
  | 'audioContent'

export type A2uiMessages = Record<A2uiBuiltInMessageKey, string> & { locale: string }

/** 供宿主读取或扩展的组件无障碍属性。 */
export interface A2uiA11y {
  label?: string
  hidden?: boolean
  live?: string
  [key: string]: any
}

/** 设计稿 750 宽度的 px 值会在运行时按 Taro.pxTransform 转换为 rpx / rem。 */
export type DesignLength = string | number
