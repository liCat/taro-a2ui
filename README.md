# @keliyxyz/taro-app-a2ui

为 **Taro 3（React）** 打造的 A2UI v1.0 渲染器与组件库，由 [`@licat/uni-app-a2ui`](https://github.com/liCat/uni-app-a2ui) `0.1.1` 移植而来。它用声明式 A2UI 消息驱动 H5 与微信小程序中的原生界面，内置「云境蓝 / 松石青 / 曜石黑」三套主题 Token，并保留上游的协议内核、18 个 Basic Catalog 组件、i18n、官方 Schema 校验与离线模拟 Agent。Demo 展示全部 18 个组件，并接入真实大模型实时生成 A2UI 消息。

- 当前版本：`0.1.1`（首个 Taro 3 移植版本，已发布到 npm：[`@keliyxyz/taro-app-a2ui`](https://www.npmjs.com/package/@keliyxyz/taro-app-a2ui)）
- 协议目标：A2UI v1.0（Basic Catalog 18 个组件 / 14 个目录函数 + `@index`）
- 运行时：Taro 3.6.37 · React 18 · Webpack 5（H5 真实浏览器与**微信开发者工具模拟器真实运行时**均已验收）
- 包名：`@keliyxyz/taro-app-a2ui`，源码与产物同时提供 **ESM + CommonJS + TypeScript 类型**

## 界面预览

以下截图均来自真实 Taro 3 生产构建，位于 [`docs/assets`](docs/assets)：H5 截图由无头 Chrome 验收脚本（`scripts/verify-h5.mjs`）与真实大模型脚本（`scripts/verify-h5-ai.mjs`）驱动生成；微信小程序截图由微信开发者工具模拟器验收脚本（`scripts/verify-wechat.mjs`）在真实 WXML/AppService 运行时中生成。

| 云境蓝 · 默认主题 | 曜石黑 · 深色主题 |
| --- | --- |
| <img src="docs/assets/h5-aurora-home.png" width="300" alt="云境蓝主题 H5 首页"> | <img src="docs/assets/h5-midnight-home.png" width="300" alt="曜石黑主题 H5 首页"> |

| 组件画廊 · 输入与选择（已填写） | 松石青 · 主题切换 |
| --- | --- |
| <img src="docs/assets/h5-gallery-filled.png" width="300" alt="H5 组件画廊"> | <img src="docs/assets/h5-jade-home.png" width="300" alt="松石青主题 H5 首页"> |

| Modal 预订弹层 | 表单校验通过并提交回写 |
| --- | --- |
| <img src="docs/assets/h5-booking-modal.png" width="300" alt="H5 预订弹层"> | <img src="docs/assets/h5-form-submitted.png" width="300" alt="H5 表单提交成功"> |

| 全组件画廊 · 媒体与分隔（Video / AudioPlayer / Divider） | 全部 18 个 Basic Catalog 组件 |
| --- | --- |
| <img src="docs/assets/h5-gallery-media.png" width="300" alt="H5 媒体与分隔"> | <img src="docs/assets/h5-catalog-matrix.png" width="300" alt="H5 全部组件清单"> |

| 真实大模型 A2UI 生成面板 | 真实模型生成的咖啡店点单界面 |
| --- | --- |
| <img src="docs/assets/h5-ai-panel.png" width="300" alt="H5 真实大模型面板"> | <img src="docs/assets/h5-ai-generated.png" width="300" alt="H5 真实模型生成结果"> |

> 真实大模型截图为 2026-12-23 通过公共 OpenAI 兼容端点 `https://text.pollinations.ai/openai`（`openai-fast`）实时生成并渲染的结果，证据见 [`docs/evidence/llm-results.json`](docs/evidence/llm-results.json)。

### 微信小程序（微信开发者工具模拟器）

| 云境蓝 · 真实模拟器 | 组件画廊（已填写 / 搜索后） |
| --- | --- |
| <img src="docs/assets/wechat-aurora-home.png" width="270" alt="微信小程序云境蓝主题"> | <img src="docs/assets/wechat-gallery-filled.png" width="270" alt="微信小程序组件画廊"> |

| Modal：真实指针选择并确认，Agent 回写 | 表单校验通过、提交并回写 |
| --- | --- |
| <img src="docs/assets/wechat-modal-confirmed.png" width="270" alt="微信小程序 Modal 确认预订并回写"> | <img src="docs/assets/wechat-form-submitted.png" width="270" alt="微信小程序表单提交成功"> |

> 微信截图来自 **微信开发者工具 2.02.2612010 Stable** 的 iPhone 12/13 Pro 模拟器（390×753，基础库 3.18.2），不是真机截图。主题/圆角/Tab 通过自动化 `Element.tap()` 原生点击驱动；Taro `<comp>` 边界内的控件通过页面原生 `eh` 分发器派发同形态的 tap/input/change 事件；Modal 内选择、确认与关闭由真实窗口指针点击（CUA）完成。真机、物理键盘输入、原生日期弹层手势、真实媒体播放仍待验证，详见[验证状态与已知限制](#验证状态与已知限制)。

## 与 uni-app-a2ui 的关系

这不是对 Vue 组件的机械包装，而是按 Taro 3 的 React 运行时重写的绑定层：

| 能力 | uni-app-a2ui（参考实现） | @keliyxyz/taro-app-a2ui（本项目） |
| --- | --- | --- |
| 宿主框架 | uni-app · Vue 3 SFC | Taro 3 · React 函数组件 + Hooks |
| 主题 / 文案注入 | `provide` / `inject` | `A2uiThemeContext` / `A2uiMessagesContext`（`useA2uiTheme` / `useA2uiMessages`） |
| 渲染入口 | `<a2ui-surface>` / `<a2ui-renderer>` | `<A2uiSurface>` / `<A2uiRenderer>` |
| 递归分发 | `a2ui-node.vue` + `usingComponents` 自引用 | `A2uiNode.tsx` 递归渲染 React 元素，无需 easycom |
| 基础组件 | `<view>` / `<text>` / `<input>` / `<picker>` … | `@tarojs/components`：`View` / `Text` / `Input` / `Textarea` / `Picker` / `Slider` / `Image` / `Video` |
| 音频 | `uni.createInnerAudioContext()` | `Taro.createInnerAudioContext()` |
| 协议内核 | Vue 无关的 `lib/*.js`（MIT） | `src/core/*.js` 沿用并适配，仍保持框架无关 |
| 设计单位 | `rpx` | 源码/主题统一用 **750 设计稿 `px`**，静态 CSS 交给 Taro `postcss-pxtransform`，运行时内联样式与 CSS 变量交给 `pxTransform()` |
| 分发格式 | 源码 Vue SFC + ESM | 预编译 `dist/`：ESM（Taro 消费）+ CJS（Node 测试/兼容）+ `.d.ts` + 独立样式文件 |
| 独立使用 | 受控于 props/session | 同样支持独立使用：受控 `value`、非受控 `defaultValue` 或协议 `session + valuePath` 三种模式 |

组件级对应：

| A2UI Basic Catalog 组件 | React 导出 | 说明 |
| --- | --- | --- |
| Text | `A2uiText` | 安全 Markdown 子集 → `View`/`Text` 分段，无 HTML 注入 |
| Image | `A2uiImage` | `Image`，`fit` 映射 `aspectFit/aspectFill/scaleToFill`，失败自动兜底 |
| Icon | `A2uiIcon` | 59 个 Lucide 线性图标 + `svgPath` 动态图标，CSS mask 着色并带字母回退 |
| Video | `A2uiVideo` | `Video`，空地址/加载失败显示降级占位 |
| AudioPlayer | `A2uiAudioPlayer` | `Taro.createInnerAudioContext()`，进度、播放/暂停、错误态与卸载销毁 |
| Row | `A2uiRow` | Flex 行布局，支持 `justify/align` 与子节点 `weight` |
| Column | `A2uiColumn` | Flex 列布局，支持子节点 `weight` |
| List | `A2uiList` | 纵向 / 横向列表，支持数据模板 `{ path, componentId }` |
| Card | `A2uiCard` | 主题化卡片容器，带顶部高光细节 |
| Tabs | `A2uiTabs` | 受控 / 非受控标签页，受控模式由 `A2uiNode` 管理激活项 |
| Modal | `A2uiModal` | 基于 `View` 的底部弹层（fixed 覆盖层），`trigger` + 内容子节点 |
| Divider | `A2uiDivider` | 横向 / 纵向分隔线 |
| Button | `A2uiButton` | `default/primary/borderless`，禁用/加载态，自动禁用由 `@checks` 驱动 |
| TextField | `A2uiTextField` | `shortText/longText/obscured/number`，对应 `Input` / `Textarea` |
| CheckBox | `A2uiCheckBox` | 布尔值绑定，`aria-checked` 同步 |
| ChoicePicker | `A2uiChoicePicker` | 互斥 / 多选、`checkbox` / `chips`、可搜索过滤 |
| Slider | `A2uiSlider` | `min/max/steps`，主题着色，拖动中显示值与模型同步 |
| DateTimeInput | `A2uiDateTimeInput` | `enableDate` / `enableTime`，`Picker` 日期/时间组合，支持 `min/max` |

此外还导出 `A2uiSurfaceEmpty`（空态）与 `A2uiNode`（可在高级场景自行嵌入协议节点）。

## 安装与接入

### 从 npm 安装（推荐）

```bash
npm install @keliyxyz/taro-app-a2ui
```

前提是你的宿主项目已经是 Taro 3（React）工程，并满足下方对等依赖。安装后可直接从包入口导入；如遇网络问题，也可使用下方的离线 tarball 或源码构建方式。

> 发布状态：当前最新版本 `0.1.1` 已发布至 npm 公共注册表（public）：[https://www.npmjs.com/package/@keliyxyz/taro-app-a2ui](https://www.npmjs.com/package/@keliyxyz/taro-app-a2ui)。

### 从本仓库源码或 tarball 安装（离线 / 二次开发）

先构建并打包：

```bash
cd taro-app-a2ui
npm install
npm run build
npm pack                         # 生成 keliyxyz-taro-app-a2ui-0.1.1.tgz
```

在 Taro 3 React 宿主项目中离线安装该 tarball：

```bash
npm install /absolute/path/to/keliyxyz-taro-app-a2ui-0.1.1.tgz
```

宿主对等依赖：

| 依赖 | 版本要求 | 本次验证版本 |
| --- | --- | --- |
| `@tarojs/taro`、`@tarojs/components` | `>=3.4.0 <4` | `3.6.37` |
| `react` | `>=17.0.0` | 根单测 `18.2.0`，Demo `18.3.1` |
| 构建器 | Taro 3 + Webpack 5（`@tarojs/webpack5-runner`） | Webpack 固定 `5.78.0` |

> **版本注意**：Taro `3.6.37` 的 `webpackbar` 与较新的 Webpack（如 `5.114.x`）存在 `ProgressPlugin` 选项校验冲突。示例项目已将 `webpack` 固定为 `5.78.0`，新项目升级时请保留这个约束或整体升级 Taro。

### 引入组件与样式

```tsx
import {
  A2uiSurface,
  createA2uiSession,
  createTheme
} from '@keliyxyz/taro-app-a2ui'
```

包的 `import` 入口（`dist/esm/index.js`）会自动引入 `dist/styles/index.css`，Taro H5 与 `weapp` 构建已验证无需额外配置。若宿主构建器未处理依赖内样式导入，可显式补充：

```ts
import '@keliyxyz/taro-app-a2ui/styles.css'
// 可选：静态三套预设 CSS 变量（也可只用 theme prop 运行时注入）
import '@keliyxyz/taro-app-a2ui/theme.css'
```

无需 easycom、babel 插件或额外 `usingComponents` 配置；样式类名统一为 `.a2ui-*`，不会污染宿主页面。

### 最小示例

```tsx
import React, { useEffect, useMemo } from 'react'
import { View } from '@tarojs/components'
import { A2uiSurface, createA2uiSession, createTheme } from '@keliyxyz/taro-app-a2ui'

export default function ShowcasePage() {
  const session = useMemo(() => {
    const s = createA2uiSession({ locale: 'zh-CN' })
    s.ingest([
      {
        version: '1.0',
        createSurface: {
          surfaceId: 'showcase',
          components: [
            { id: 'root', component: 'Column', children: ['card'] },
            { id: 'card', component: 'Card', child: 'body' },
            { id: 'body', component: 'Column', children: ['title', 'name', 'submit'] },
            { id: 'title', component: 'Text', text: '# 你好，A2UI' },
            {
              id: 'name',
              component: 'TextField',
              label: '姓名',
              placeholder: '请输入姓名',
              value: { '@path': '/profile/name' },
              '@checks': [
                {
                  condition: { '@call': 'required', args: { value: { '@path': '/profile/name' } } },
                  message: '请填写姓名'
                }
              ]
            },
            {
              id: 'submit',
              component: 'Button',
              child: 'submitLabel',
              variant: 'primary',
              action: { event: { name: 'submit_profile', context: { name: { '@path': '/profile/name' } } } },
              '@checks': [
                {
                  condition: { '@call': 'required', args: { value: { '@path': '/profile/name' } } },
                  message: '请先填写姓名'
                }
              ]
            },
            { id: 'submitLabel', component: 'Text', text: '提交' }
          ],
          dataModel: { profile: { name: '' } }
        }
      }
    ])
    return s
  }, [])

  // 交给宿主/传输层处理：action 出站、agentFunctionResponse、自定义函数等
  useEffect(() => {
    const offOutbound = session.onOutbound((envelope) => {
      if (envelope.action) {
        // 例如发送到后端 Agent；这里演示本地回写
        session.ingest({
          version: '1.0',
          updateDataModel: {
            surfaceId: 'showcase',
            path: '/profile/name',
            value: `已提交：${envelope.action.context.name}`
          }
        })
      }
    })
    return () => {
      offOutbound()
      session.dispose()
    }
  }, [session])

  const theme = useMemo(() => createTheme('aurora'), [])

  return (
    <View>
      <A2uiSurface session={session} surfaceId='showcase' theme={theme} />
    </View>
  )
}
```

`<A2uiSurface>` 订阅 session 的变更并重新解析组件；`<A2uiRenderer session={session} theme={theme} />` 则渲染 session 中当前全部 Surface。宿主通过 `session.onOutbound((envelope, metadata) => ...)` 接收 `action` / `callAgentFunction` / `rendererFunctionResponse`，再调用 `session.ingest(...)` 回写 `updateDataModel` / `updateComponents`。

离线模拟 Agent 与完整三 Tab 示例见 [`examples/demo-app/src/demo/mock-agent.mjs`](examples/demo-app/src/demo/mock-agent.mjs)、[`demo-data.mjs`](examples/demo-app/src/demo/demo-data.mjs) 与 [`index.tsx`](examples/demo-app/src/pages/index/index.tsx)。

### 真实大模型 A2UI 生成

Demo 顶部的「真实大模型 · A2UI 实时生成」面板调用 OpenAI 兼容的 `/chat/completions` 接口，解析模型返回的 A2UI v1.0 `createSurface` 消息并渲染到独立 `ai` surface。默认使用公共匿名端点 `https://text.pollinations.ai/openai` / `openai-fast`（无需 API Key，匿名额度约每 45 秒 1 次请求），可在 `src/index.html` 或宿主启动前覆盖：

```html
<script>
  window.__A2UI_LLM_CONFIG__ = {
    endpoint: 'https://api.deepseek.com/chat/completions',
    model: 'deepseek-chat',
    apiKey: 'YOUR_API_KEY'
  }
</script>
```

生产环境请通过服务端代理转发模型请求，不要把 API Key 暴露在 H5/小程序。模型输出由 [`examples/demo-app/src/demo/llm-agent.mjs`](examples/demo-app/src/demo/llm-agent.mjs) 归一化（补齐 root、展开内联子组件、ChoicePicker 数组化、移除非法属性、绑定 `/status`），并有 `tests/demo-llm.test.mjs` 覆盖。离线 Mock Agent 仍负责静态 Demo 的 action 闭环。

### 协议能力一览

| 能力 | 状态 |
| --- | --- |
| `createSurface`（含内联 components / dataModel）、`updateComponents`、`updateDataModel`、`deleteSurface` | ✅ 实现并有测试 |
| `@path`、相对/绝对作用域、模板 List、`@index`、`formatString`（不使用 `eval` / `new Function`） | ✅ |
| Basic Catalog 14 个目录函数 + `@index`（`required/regex/length/numeric/email/and/or/not/formatString/formatNumber/formatCurrency/formatDate/pluralize/openUrl`） | ✅ |
| `@checks` 聚合、错误消息覆盖、Button 自动禁用/解锁 | ✅ |
| `action.event` 出站、上下文绑定解析、`timestamp` | ✅ |
| `action.functionCall` 本地执行；未知函数回退 `callAgentFunction` 并返回 Promise | ✅ |
| `callRendererFunction` → `rendererFunctionResponse`；异步 `agentFunctionResponse`、pending、超时、取消 | ✅ 内核基础实现 |
| `host.openUrl`、自定义 `functions`、`locale: 'zh-CN' \| 'en-US'`、诊断回调 | ✅ |
| 官方 A2UI v1.0 Schema 与 Basic Catalog 静态校验（Ajv 2020） | ✅ 沿用上游固定 commit 的 `schemas/upstream/` |
| 完整官方 ingress 严格校验 / 自定义 Catalog codegen | 🚧 与上游 0.1.x 一致，尚未实现 |
| Text Markdown 子集（标题/段落/粗斜体/行内代码/列表/引用/代码块/分隔线） | ✅ 无 HTML 注入 |
| 媒体：Image / Icon / Video / AudioPlayer | ✅ 实现基础播放、事件与降级；真实媒体源需宿主配置合法域名 |

### 独立使用组件（不经过 A2UI 消息）

每个组件都是普通的 Taro React 函数组件，可单独放入任意 Taro 页面：

```tsx
import { useState } from 'react'
import { View } from '@tarojs/components'
import { A2uiButton, A2uiChoicePicker, A2uiTextField, A2uiModal } from '@keliyxyz/taro-app-a2ui'

export function StandaloneForm() {
  const [name, setName] = useState('')
  const [interests, setInterests] = useState(['design'])

  return (
    <View>
      <A2uiTextField
        label='昵称'
        placeholder='请输入昵称'
        value={name}
        onChange={setName}
        errors={name ? [] : [{ valid: false, message: '请填写昵称' }]}
      />
      <A2uiChoicePicker
        label='感兴趣的方向'
        variant='multipleSelection'
        displayStyle='chips'
        filterable
        options={[
          { label: '界面设计', value: 'design' },
          { label: '前端工程', value: 'engineering' },
          { label: '智能体', value: 'agent' }
        ]}
        value={interests}
        onChange={setInterests}
      />
      <A2uiModal trigger={<A2uiButton label='打开弹层' variant='primary' />}>
        <A2uiTextField label='弹层内输入' placeholder='请输入' />
      </A2uiModal>
    </View>
  )
}
```

控件值有三种使用模式：

1. **协议绑定**：`<A2uiTextField session={session} surfaceId="showcase" valuePath="/profile/name" value={...} />` —— 由 `<A2uiSurface>` 内部传入，输入即 `session.writeValue(...)`，并触发订阅重渲染与 `@checks` 重算。
2. **受控**：传 `value` + `onChange`，组件本身不存值。
3. **非受控**：只传 `defaultValue` + `onChange`，组件内部维护显示值。

常用事件/props 对照：

| 组件 | 关键 props（除 `a11y` / `componentId` / `className` 外） | 回调 |
| --- | --- | --- |
| `A2uiSurface` | `session`（必填）、`surfaceId`（必填）、`theme?`、`emptyTitle?`、`emptyDescription?` | — |
| `A2uiRenderer` | `session`（必填）、`theme?` | — |
| `A2uiText` | `text?`、`variant?`、`weight?` | — |
| `A2uiImage` / `A2uiVideo` | `url?`、`description?`/`posterUrl?`、`fit?`、`variant?` | — |
| `A2uiIcon` | `name?`（string 或 `{ svgPath, color }`）、`size?`（设计数值如 `40`）、`color?` | — |
| `A2uiAudioPlayer` | `url?`、`description?` | — |
| `A2uiRow` / `A2uiColumn` | `justify?`、`align?`、`children` | — |
| `A2uiList` | `direction?`（`vertical` / `horizontal`）、`align?`、`children` | — |
| `A2uiCard` | `children` | — |
| `A2uiDivider` | `axis?`（`horizontal` / `vertical`） | — |
| `A2uiButton` | `label?`、`iconName?`、`variant?`、`disabled?`、`loading?`、`children?` | `onAction()` |
| `A2uiTabs` | `tabs: { title, child? }[]`、`activeIndex?`（受控）、`defaultActiveIndex?`、`children?` | `onChange(index)` |
| `A2uiModal` | `trigger?`、`children?`、`open?`（受控）、`defaultOpen?` | `onOpenChange(open)`、`onOpen()`、`onClose()` |
| `A2uiTextField` | `label?`、`value?`、`defaultValue?`、`placeholder?`、`variant?`、`errors?`、`disabled?` | `onChange(string)`、`onFocus?`、`onBlur?` |
| `A2uiCheckBox` | `label?`、`value?`、`defaultValue?`、`errors?`、`disabled?` | `onChange(boolean)` |
| `A2uiChoicePicker` | `label?`、`options?`、`value?`、`defaultValue?: string[]`、`variant?`、`displayStyle?`、`filterable?`、`errors?`、`disabled?` | `onChange(string[])` |
| `A2uiSlider` | `label?`、`value?`、`defaultValue?`、`min?`、`max?`、`steps?`、`errors?`、`disabled?` | `onChange(number)`（滑动结束时） |
| `A2uiDateTimeInput` | `label?`、`value?`、`defaultValue?`、`enableDate?`、`enableTime?`、`min?`、`max?`、`errors?` | `onChange(string)` |

所有组件 Props 均有完整 TypeScript 类型（如 `A2uiSurfaceProps`、`A2uiTextFieldProps`）。`a11y` 对象支持 `label`、`hidden`、`live` 等键，经由 `aria-label` / `aria-hidden` / `aria-live` 透传。

> **关于 `required` 与布尔值**：协议内核与上游一致，Basic Catalog 的 `required` 把 `false` 视为“已提供”（它只拒绝 `null`/`undefined`/空字符串/空数组）。若业务要求“必须勾选为 true”，请像 Demo 的预约表单那样使用 `not(not(value))` 或自定义校验函数。参考用例中的“我同意预约说明”采用的就是双重否定校验，并已有单测与 H5 验收覆盖。

## 主题 Token 定制

主题可接受预设名、部分 Token 对象、`{ key, overrides }` 或完整 `A2uiTheme`。**Taro 版主题值请使用 750 设计稿 `px`（如 `'28px'`），不要写 `rpx`**：`A2uiSurface` 会在运行时把带 `px` 的长度值经 `Taro.pxTransform()` 转为当前端单位。

```tsx
import { useMemo } from 'react'
import { View } from '@tarojs/components'
import { A2uiSurface, createTheme, themeToStyleString } from '@keliyxyz/taro-app-a2ui'

const brandTheme = createTheme({
  color: {
    primary: '#0f766e',
    primaryStrong: '#115e59',
    primarySoft: '#e3f5f1',
    background: '#f1f7f4',
    surface: '#ffffff',
    text: '#102a2a'
  },
  typography: { sizeMd: '28px', weightSemibold: '600' },
  radius: { lg: '32px', xl: '40px' },
  spacing: { lg: '30px' },
  shadow: { card: '0 16px 44px rgba(16, 42, 42, 0.08)' }
})

export function BrandPage({ session }: { session: any }) {
  const pageStyle = useMemo(() => themeToStyleString(brandTheme), [])
  return (
    <View style={pageStyle}>
      <A2uiSurface session={session} surfaceId='showcase' theme={brandTheme} />
    </View>
  )
}
```

- `themeToCssVars(theme)`：返回设计稿原始值的 CSS 变量对象（`--a2ui-color-primary` 等），便于调试/复制。
- `themeToStyleString(theme)` / `themeToTaroVars(theme)`：运行时已按当前端转换单位的 CSS 变量（H5 为 `rem`；微信模拟器实测为 Taro 解析出的 `px`），可直接作为 Taro `View` 的 `style`；Demo 用它把主题同步到页面头部与背景。
- `transformPx(28)`、`scaleCssValue('0 16px 44px rgba(...)')`、`scaleStyleObject(...)`：底层单位转换工具。
- 静态预设样式 [`src/theme/tokens.css`](src/theme/tokens.css) 可在宿主 `app.css` 中引入，并通过根节点类名 `.a2ui-theme-aurora` / `.a2ui-theme-jade` / `.a2ui-theme-midnight` 切换；小程序端请使用类名（`:root` 仅 H5 生效），文件中的 `px` 会随 Taro 构建转换。

Token 分组：

| 分组 | 示例键 | 生成的 CSS 变量 |
| --- | --- | --- |
| `color` | `primary`、`primaryStrong`、`primarySoft`、`onPrimary`、`background`、`surface`、`surfaceMuted`、`surfaceStrong`、`text`、`textSecondary`、`textMuted`、`border`、`borderStrong`、`success`、`successSoft`、`warning`、`warningSoft`、`danger`、`dangerSoft`、`overlay`、`shadow`、`shadowStrong` | `--a2ui-color-*` |
| `typography` | `fontFamily`、`monoFamily`、`sizeXs`–`size3xl`、`weightRegular`–`weightBold`、`lineTight/Normal/Relaxed` | `--a2ui-typography-*`、别名 `--a2ui-font-size-*`、`--a2ui-font-weight-*` |
| `radius` | `xs`、`sm`、`md`、`lg`、`xl`、`pill`、`full` | `--a2ui-radius-*` |
| `spacing` | `xxs`、`xs`、`sm`、`md`、`lg`、`xl`、`xxl`、`section` | `--a2ui-spacing-*` |
| `size` | `controlSm/Md/Lg`、`tabBar`、`avatar`、`iconSm/Md/Lg`、`hero` | `--a2ui-size-*` |
| `shadow` | `card`、`floating`、`button`、`inset` | `--a2ui-shadow-*` |
| `motion` | `fast`、`normal`、`easing` | `--a2ui-motion-*` |

组件只接受主题 Token / 枚举布局 / 目录函数产生的样式，Agent 无法注入任意颜色或 CSS 字符串。图标颜色同样只允许 `primary/text/textSecondary/success/warning/danger/muted/onPrimary` 或 `var(--a2ui-*)`。

## 设计单位约定（迁移时最重要的一点）

Taro 3 与 uni-app 处理内联单位的方式不同，本项目做了两层适配：

1. **静态样式**（`src/styles/index.css`、Demo 页面 CSS）：源码写 `px`（750 设计稿）。`examples/demo-app` 的 `designWidth: 750` 下，H5 产物转换为 `rem`（`28px → .7rem`），微信小程序 WXSS 转换为 `rpx`（`28px → 28rpx`，产物中为 `1rpx/28rpx/16rpx/44rpx`）。在 `tsconfig`/源码里不要写 `rpx`。
2. **运行时内联样式**（`A2uiSurface` 的 CSS 变量、`A2uiText` 的 Markdown 样式、`A2uiIcon` 的尺寸、`A2uiNode` 的布局间距）：`src/runtime/units.ts` 在运行时用 `Taro.pxTransform()` 转换 `px` 长度。H5 实测 `--a2ui-font-size-md: 28px → 0.7rem`（390 视口约 14.56px 物理字号），`--a2ui-shadow-card: 0 16px 44px … → 0 0.4rem 1.1rem …`；**微信开发者工具模拟器（390×753）实测** Taro 3.6.37 把这些运行时值输出为按设备宽度解析后的 `px`：`--a2ui-font-size-md: 14px`、`--a2ui-size-control-md: 45px`、`--a2ui-shadow-card: 0 8px 22px …`，真实 Card 宽度约 358px、高度与主题色均与设计一致。也就是说：**微信端静态 WXSS 用 rpx，运行时内联 Token 由 Taro 解析为 px**；两端视觉比例一致，但不要在宿主代码里假设运行时值一定以 `rpx` 结尾。`units.ts` 只负责调用 Taro.pxTransform，具体目标单位以 Taro 在对应平台的实现为准。

这也是为什么 `themeToCssVars()` 返回的是**设计值**（`px`），而 `themeToTaroVars()` / `themeToStyleString()` 返回的是**已转换值**。宿主若自行把 `themeToCssVars` 结果写入内联 `style`，请先过 `scaleCssValue`，或直接使用 `themeToStyleString`。

## 构建与双格式产物

Taro 3 H5 的 `@tarojs/components` 是带 `sideEffects` 声明的 ESM 包。如果组件库只发布 CommonJS（`require('@tarojs/components')` 再按属性访问），Webpack 的 tree-shaking 无法静态得知 `Input`、`Picker`、`Slider` 等被使用，会把它们从 Taro 组件模块中剔除，运行时表现为 `React error #130 (element type is undefined)`。本库因此同时产出：

- `dist/index.js`：CommonJS，`main` / `exports.require`，供 Node 测试、SSR、老式消费方使用；
- `dist/esm/index.js`：ESM，`module` / `exports.import`，保留 `import { Input, Text, Textarea, View } from '@tarojs/components'` 命名导入，Taro 的 Webpack 可正确做依赖分析；
- `dist/**/*.d.ts`：完整类型声明；`dist/styles/index.css` 与 `dist/theme/tokens.css` 同时复制入 `dist/esm/`；
- 相对导入的 TypeScript 源码统一写 `.js` 扩展名（如 `from './core-api.js'`），使 ESM 产物在 Webpack 的 `fullySpecified` 模式下可直接解析。

修改源码后请始终使用 `npm run build`（`scripts/build.mjs` 会依次执行 `tsconfig.json`、`tsconfig.esm.json` 并复制样式）。详细架构见 [`docs/architecture.md`](docs/architecture.md)。

## 本地开发、Demo 与验收

```bash
# 1) 组件库根目录
cd taro-app-a2ui
npm install
npm run build
npm test                  # node:test（协议/包/产物）+ vitest（React 组件）
npm run typecheck

# 2) 同步最新库产物到 Demo（重新 pack tarball，重新安装 demo 依赖）
npm run demo:sync

# 3) H5 生产构建与预览（真实浏览器验收）
npm run demo:build:h5
node examples/demo-app/scripts/serve-h5.mjs      # http://127.0.0.1:4173/
npm run verify:h5                                # 另一终端；40 项检查 + 更新 docs 截图/证据

# 4) 微信小程序生产构建
npm run demo:build:weapp                         # 输出 examples/demo-app/dist/weapp
# 在微信开发者工具中导入 examples/demo-app（project.config.json 指向 dist/weapp，appid 为 touristappid 占位）

# 5) 微信开发者工具真实运行时验收（2026-12-23 实测通过 40 项）
# 先用本机微信开发者工具 CLI 打开工程并开启自动化端口（或手动打开工程并调用 CLI）：
#   cli.bat auto --project <仓库>/examples/demo-app --auto-port 9421 --trust-project
# 若 touristappid 被当前开发者工具拒绝，可在被 gitignore 的 project.private.config.json 中填入自己的测试号 AppID
npm run verify:wechat                            # 40 项；按脚本提示用真实窗口指针完成 Modal 内 3 次点击
```

- Demo 依赖指向 [`examples/demo-app/vendor/keliyxyz-taro-app-a2ui-0.1.1.tgz`](examples/demo-app/vendor/keliyxyz-taro-app-a2ui-0.1.1.tgz)，而不是 `file:../..` 符号链接：符号链接会让 Taro 组件库解析到根目录的 React/Taro 副本，与 Demo 自身的 React 形成重复实例（`Cannot read properties of null (reading 'useState')`）。使用 tarball 安装同时更接近真实发布场景。
- `scripts/sync-demo-package.mjs` 会在重新 pack 后清除 Demo 的 lockfile 与旧 `node_modules/@keliyxyz/taro-app-a2ui`，避免 npm 按旧 integrity 缓存复用同版本 tarball。
- H5 验收脚本需要本机 Chrome，可用 `CHROME_PATH` 指定；默认输出截图到 `docs/assets/`、结果到 `docs/evidence/h5-results.json`。脚本只读取 Demo 在 H5 暴露的 `window.__A2UI_DEMO__.session` 来核对数据模型；组件库本身不依赖该调试句柄。
- 微信小程序验收脚本依赖 `miniprogram-automator` + 本机微信开发者工具（自动端口默认 `9421`）。其驱动方式：主题/圆角/Tab 用 `Element.tap()` 原生点击；Taro `<comp>` 边界内控件读取真实 `outerWxml` 的 `data-sid` 后调用页面原生 `eh` 分发 tap/input/change（与原生事件 detail 同形态）；Modal 内选择/确认/关闭会暂停等待**真实窗口指针点击**（CUA，脚本会打印操作提示，默认等待 180 秒；无人值守可设 `WECHAT_NONINTERACTIVE=1` 只验证打开与内容再点遮罩关闭）。结果写入 `docs/evidence/wechat-results.json`，截图写入 `docs/assets/wechat-*.png`。微信端调试句柄挂载于 `globalThis.__A2UI_DEMO__.session`。

## 目录结构

```text
taro-app-a2ui/
├─ src/
│  ├─ core/                 A2UI 协议内核（session / functions / markdown / theme / icons / i18n / json-pointer）
│  ├─ core-api.ts           带完整类型的公共内核门面
│  ├─ runtime/              Taro 适配：units（px→Taro.pxTransform）、context、use-session、use-field-value、props
│  ├─ components/           React 组件：Surface、Renderer、Node + 18 个 A2UI 组件
│  ├─ styles/index.css      统一 `.a2ui-*` 样式（750 设计 px）
│  ├─ theme/tokens.css      三套预设 CSS 变量（可选引入）
│  ├─ types.ts              Theme / Session / Message / Markdown 等类型
│  └─ index.ts              公共导出
├─ dist/                    构建产物（CJS + esm/ + d.ts + styles + theme）
├─ scripts/
│  ├─ build.mjs             双格式构建
│  ├─ sync-demo-package.mjs 重新打包并刷新 Demo 依赖
│  ├─ verify-h5.mjs         Puppeteer 真实浏览器验收（40 项）
│  └─ verify-wechat.mjs     微信开发者工具真实运行时验收（40 项，Modal 内 3 次真实指针点击）
├─ tests/
│  ├─ *.test.mjs            协议、函数、i18n、官方 Schema、Demo、包产物与 Taro 产物检查（node:test）
│  ├─ unit/*.test.tsx       Vitest + Testing Library 的 23 个 React 行为测试
│  ├─ mocks/                @tarojs/components 与 @tarojs/taro 的单测替身
│  └─ conformance/          官方协议夹具
├─ schemas/upstream/        A2UI v1.0 官方 Schema、Basic Catalog 与许可证（Apache-2.0）
├─ examples/demo-app/       Taro 3.6.37 + React + Webpack 5 的 Showcase（H5 / weapp）
├─ docs/
│  ├─ architecture.md       架构、数据流、双格式与排障说明
│  ├─ assets/               H5 与微信开发者工具模拟器真实截图（h5-*.png / wechat-*.png）
│  └─ evidence/             H5 验收、微信运行时验收与微信构建静态检查结果（JSON）
├─ package.json / tsconfig*.json / vitest.config.ts
├─ LICENSE / NOTICE / CHANGELOG.md / README.md
```

## 验证状态与已知限制

| 验证项 | 结果（2026-12-23，本机 Windows + Node 22.21.1） |
| --- | --- |
| 根 `npm test` — `node:test` | ✅ **38 / 38 通过**：协议/函数/i18n/官方 Schema、Demo 校验与 Demo LLM 归一化、包导出与产物、Taro H5 与 weapp 产物静态检查 |
| 根 `npm test` — Vitest | ✅ **23 / 23 通过**（3 个文件）：单位适配、基础排版/媒体、三种输入模式、完整 Showcase 的 Tabs/Modal/表单/画廊交互、i18n 与未知组件降级、独立 Tabs/Modal |
| 根 `npm run typecheck` / Demo `npm run type-check` | ✅ 通过 |
| H5 生产构建（Taro 3.6.37、Webpack 5.78.0） | ✅ 成功；仅有 Webpack 资源体积提示（Taro H5 运行时体积导致，2 个 warning、0 error） |
| H5 真实浏览器验收 `npm run verify:h5` | ✅ **40 / 40 项通过**，控制台 0 error / 0 未捕获异常。覆盖：三套主题+Token 变量、三档圆角覆盖、Tabs 切换、Modal 打开/内部阻止冒泡/关闭、TextField、可搜索多选 ChoicePicker、**真实触摸拖拽 Slider**、CheckBox、`@checks` 错误提示/清除/解锁/禁用、action 出站上下文、mock Agent `updateDataModel` 回写、重置表单。证据：[`docs/evidence/h5-results.json`](docs/evidence/h5-results.json) |
| H5 真实大模型生成 `node scripts/verify-h5-ai.mjs` | ✅ 通过：真实调用 `https://text.pollinations.ai/openai` / `openai-fast`，生成 9 个组件 / 1 条 `createSurface` 消息并渲染到 `ai` surface；证据：[`docs/evidence/llm-results.json`](docs/evidence/llm-results.json)；截图：`docs/assets/h5-ai-panel.png`、`h5-ai-generated.png` |
| 微信小程序生产构建 `npm run build:weapp` | ✅ Webpack 编译成功，输出 `dist/weapp`（`app.json`、`base.wxml`、`pages/index/index.js`、`pages/index/index.wxss`、`static/`）。WXSS 中 341 处 `rpx` 单位、0 处未转换的设计 `px`；`.a2ui-*` 组件类名、`@keyframes a2ui-spin` 与页面 JS 中的 `-webkit-mask-image` 内联样式均保留。运行时内联变量实测由 Taro 解析为 px。证据：[`docs/evidence/weapp-build-summary.json`](docs/evidence/weapp-build-summary.json) |
| **微信开发者工具真实运行时验收 `npm run verify:wechat`** | ✅ **40 / 40 项通过**，AppService 未捕获异常 0、console error 0。环境：微信开发者工具 `2.02.2612010 Stable` · 模拟器 iPhone 12/13 Pro（390×753）· 基础库 `3.18.2`。覆盖：初始渲染与 px 解析、三套主题与三档圆角（原生 `Element.tap()`）、Tabs、Markdown/图标/图片、TextField 输入、ChoicePicker 筛选与多选、Slider `change` 写回、CheckBox、Button action、Modal 打开与原生日期/时间 picker 组合写回、**真实窗口指针选择「深度体验」→ 点击确认 → Agent 回写 → 点击关闭**、表单校验/禁用→解锁/提交 action/回写/重置。证据：[`docs/evidence/wechat-results.json`](docs/evidence/wechat-results.json)；截图：`docs/assets/wechat-*.png` |
| 微信真机（iOS/Android）、物理键盘与触摸手势、性能 | ⏳ 未执行；当前微信端验证范围为开发者工具模拟器真实运行时，详见下方限制 |
| 其它 Taro 目标（支付宝/京东/QQ/抖音小程序、React Native、鸿蒙） | ⏳ 未构建未验证（Demo 仅配置 h5 与 weapp 平台插件；组件基于 Taro 通用 API，但需逐端补齐实测） |
| 发布到 npm | ✅ **`@keliyxyz/taro-app-a2ui@0.1.1`**（latest）已以 public 访问级别发布至 npm 公共注册表：https://www.npmjs.com/package/@keliyxyz/taro-app-a2ui ；`0.1.0` 为早期已发布版本，最新版修正了 README 发布状态与安装说明 |

**已知限制与接入注意事项**

- **微信端已验证范围与未覆盖项**：已在微信开发者工具模拟器真实运行时验证的 40 项见上表及 [`wechat-results.json`](docs/evidence/wechat-results.json)。**尚未覆盖**：真实手机与不同基础库版本；物理键盘/中文输入法（微信端输入通过真实 `input` 事件 payload 驱动）；原生日期/时间选择器弹层内的滚轮手势（验证的是原生 `<picker mode="date/time">` 的 `change` 事件写回与显示）；Slider 的原生拖拽手势（微信端验证的是原生 `change` 事件的写回，H5 另有 CDP 真实触摸拖拽）；`longText` 多行 Textarea 与 `obscured` 密码控件在微信中的外观和输入；Modal 滚动穿透/原生组件层叠；AudioPlayer/Video 真实媒体播放（需合法域名与权限）；性能与长时间稳定性。首次真机接入建议将以上项作为回归清单。
- **微信端无障碍（ARIA）限制**：实测 Taro 3.6.37 生成的微信 WXML 没有保留组件上的 `role`、`aria-disabled`、`aria-checked`、`aria-pressed` 等属性（H5 端这些属性已由真实 DOM 验收覆盖）；微信端当前不能视为具备同等 ARIA 语义，后续需按 Taro/微信的 `aria-role`/`aria-label` 透传方式单独适配。
- **媒体组件**：Demo 画廊现已展示本地静态 `Video`（MP4 + 海报，`preload="none"`）、`AudioPlayer`（MP3）与 `Divider`；海报与播放器 UI 已加载/显示，但**未在浏览器或真机验证实际媒体播放**。远程媒体接入时需在宿主/平台配置合法域名与权限。
- **DateTimeInput**：日期/时间选择器绑定逻辑由 Vitest 模拟 `Picker` 事件验证；H5 原生弹层 UI 未纳入自动化脚本（显示与模型值正常）；微信模拟器已验证原生 date/time picker 的 `change` 事件写回组合日期时间并更新显示，但未手动操作弹层滚轮，建议真机人工回归一次。
- **Modal**：为保证跨端与主题一致，沿用上游的 `View` fixed 覆盖层实现；微信模拟器已验证打开、真实指针选择/确认/关闭与 Agent 回写。在存在原生组件层叠（`video`、`map`、原生弹窗）的页面中，可能需改用 `RootPortal` 或根据宿主层级调整 `z-index`。未实现焦点陷阱/ESC 关闭/滚动锁定（上游同样未实现）。
- **Icon**：CSS mask + data-URI SVG 在 H5 与微信模拟器均已验证（微信 WXML 保留 `-webkit-mask-image` 内联样式，截图中图标正常可见）；小程序真机低版本基础库仍需回归 mask 支持，不支持时回退为首字母占位。
- **`Slider` 的交互**：Taro H5 `Slider` 仅监听触摸事件，验收脚本用 CDP 真实触摸拖拽验证；桌面鼠标拖拽在 Taro 组件本身不生效（属 Taro H5 组件行为），键盘无障碍操作亦未由 Taro Slider 提供。微信端通过原生 `change` 事件 payload 验证写回与数值标签同步，未做物理拖拽。
- **`required` 布尔语义**：见上文，`false` 被视为已提供；Demo 的“同意预约说明”用双重 `not` 强制 true，这属于 Demo 消息的校验写法，不改变协议内核语义。
- **异步 Agent 函数**：内核支持 pending/超时/取消/迟到响应，但未在 Demo UI 中演示完整异步链路；有单测覆盖。
- **React 版本**：根单测使用 React 18.2.0、Demo 安装 18.3.1；`peerDependencies` 声明 `>=17` 是 API 层面的兼容范围，**17 未实测**。Taro 3.6 项目建议直接使用 React 18。
- **构建版本**：Taro `3.6.37` 必须搭配固定 `webpack@5.78.0`（Demo 已固定）；直接升级到最新 Webpack 5.114 会触发 `ProgressPlugin` 校验错误。
- **体积**：H5 生产产物包含 Taro 通用运行时（`base.wxml` 对应的基础组件集合），资源体积提示属于 Taro 3 H5 正常现象；组件库本身的最新 tarball 为 95,206 字节（约 93 KiB）/ 解包 550,026 字节（约 537 KiB），包含 ESM 与 CJS 双份产物、类型声明和文档，宿主可按需 tree-shake。

## 许可与致谢

- 本项目代码：MIT（[`LICENSE`](LICENSE)）。移植自 `@licat/uni-app-a2ui 0.1.1`（MIT，Copyright (c) 2026 uni-app-a2ui contributors），原版权声明与来自 Lucide / Feather / A2UI 上游的归属见 [`NOTICE`](NOTICE)。
- 图标路径来自 [Lucide](https://lucide.dev)（ISC License；部分源自 Feather，MIT）。
- A2UI v1.0 官方 JSON Schema、Basic Catalog 与选定的 conformance 夹具以未修改形式存放于 `schemas/upstream/`（Apache-2.0，见该目录 `LICENSE` 与 `SOURCE.lock.json`）。
- 协议规范与 Basic Catalog 由 A2UI 项目维护（Apache-2.0）；本项目不包含其运行时源码，仅实现协议语义与参考函数。
- 感谢 `uni-app-a2ui` 作者提供的协议内核、组件设计、主题系统与验证思路，使 Taro 3 移植得以在一致的语义与视觉基线上完成。
