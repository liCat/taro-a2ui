# 架构与移植说明

本文记录 `@keliyxyz/taro-app-a2ui` 的模块边界、数据流、Taro 3 适配决策，以及移植过程中实际踩到并已修复的问题，便于后续维护和二次开发。

## 1. 总览

```text
A2UI 消息（createSurface / updateComponents / updateDataModel / ...）
        │  session.ingest(...)
        ▼
┌──────────────────────────────────────────────────────────┐
│ src/core：框架无关的 A2UI v1.0 协议内核（JS，MIT 沿用）      │
│  session.js   Surface 存储、消息校验、作用域、绑定、检查、动作  │
│  functions.js 14 个 Basic Catalog 函数 + formatString 解释器  │
│  json-pointer.js / markdown.js / theme.js / i18n.js / icons.js │
└──────────────────────────────────────────────────────────┘
        │  subscribe(listener) / resolveComponent / getChildren / writeValue / dispatchAction
        ▼
┌──────────────────────────────────────────────────────────┐
│ src/runtime：Taro 3 + React 适配层                          │
│  use-session.ts      useSyncRevision：订阅外部 store         │
│  context.ts          Theme / Messages React Context          │
│  units.ts            设计 px → Taro.pxTransform → 当前端单位   │
│  use-field-value.ts  协议绑定 / 受控 / 非受控 三合一           │
│  props.ts            a11yProps / classNames / readEventValue   │
└──────────────────────────────────────────────────────────┘
        │
        ▼
┌──────────────────────────────────────────────────────────┐
│ src/components：React 函数组件                              │
│  A2uiSurface ─ A2uiNode ─┬─ A2uiText / A2uiImage / ...       │
│  A2uiRenderer             └─ Row/Column/List/Card/Tabs/Modal  │
└──────────────────────────────────────────────────────────┘
        │  @tarojs/components（View/Text/Input/Textarea/Picker/Slider/Image/Video）
        ▼
Taro 3 H5（Web Components） / 微信小程序（原生组件 + base.wxml 运行时）
```

## 2. 协议内核（src/core）

`src/core/*.js` 来自上游 `@licat/uni-app-a2ui 0.1.1` 的 `lib/`，与框架无关，本移植只做了三类改动：

1. `theme.js`、`markdown.js` 中的设计单位 `rpx` → `px`（交给 Taro 运行时转换）；
2. `i18n.js` 中内置“未知组件”文案的包名改为 `@keliyxyz/taro-app-a2ui`；注释更新；
3. 文件头补充移植与许可说明（MIT 原声明保留在 LICENSE / NOTICE）。

`session.js` 的核心状态是一个外部 store：

- `surfaces[surfaceId] = { components, dataModel, sendDataModel, metadata, ... }`；
- `subscribe(listener)` 在每次 `createSurface/updateComponents/updateDataModel/deleteSurface/callRendererFunction/agentFunctionResponse` 后同步通知，并递增 `revision`；
- `resolveComponent(surfaceId, componentId, scopePath, index)` 每次即时解析 props、`@checks`、无障碍属性与 `value` 绑定的 JSON Pointer，不缓存解析结果，因此不需要额外的响应式系统；
- `getChildren()` 处理静态子节点数组与模板 `{ path, componentId }`，子节点携带 `scopePath` 与 `index`（供相对路径、`@index`、事件上下文使用）；
- `dispatchAction()` 对 `action.event` 生成出站 envelope（含 `timestamp` 与解析后的 `context`）；本地函数同步返回；未知函数走 `callAgentFunction` 的 pending Promise，支持超时、Surface 删除取消与迟到响应诊断；
- JSON Pointer 写入与函数参数解析有 `__proto__` / `prototype` / `constructor` 保护；表达式由手写解释器执行，不使用 `eval` / `new Function`。

`src/core-api.ts` 是带显式 TS 类型的公共门面；`src/core/index.js` 仍保留供 node:test 直接加载 `dist/core/index.js`。

## 3. Surface / Renderer / Node 的 React 设计

### 3.1 订阅外部 store

`useSessionRevision(session)`：

```ts
const [, setTick] = useState(0)
useEffect(() => {
  const unsubscribe = session.subscribe(() => setTick(t => t + 1))
  setTick(t => t + 1) // 补偿 render 与 effect 之间的同步更新
  return unsubscribe
}, [session])
return session.revision
```

没有使用 `useSyncExternalStore`，以保留 React 17 的 API 兼容面；订阅在 commit 后建立，effect 内的补刷新保证不会漏掉 render 与 subscribe 之间发生的同步 `ingest`。

### 3.2 `A2uiSurface`

1. 订阅 session → 拿到 `revision`；
2. `createTheme(theme || {})` → `themeToStyleString()`（已按当前端单位转换的 CSS 自定义属性字符串）；
3. 以 `A2uiThemeContext.Provider` / `A2uiMessagesContext.Provider` 下发主题和按 `session.locale` 生成的内置文案（`zh-CN` 默认、`en-US` 支持）；
4. 根节点 `<View className="a2ui-surface" style={vars}>` 上写 CSS 变量。`style` 用**字符串**而不是对象，是因为小程序编译与 Taro 运行时对字符串 style 的保留最直接，`--a2ui-*` 变量可以跨层级被子节点 `var(--a2ui-...)` 读取；
5. 若有 `root` 组件则渲染 `<A2uiNode componentId="root" scopePath="/" index={-1} />`；否则渲染 `A2uiSurfaceEmpty`（可通过 `emptyTitle/emptyDescription` 覆盖文案）。

### 3.3 `A2uiNode` 静态分发 + 递归

`A2uiNode` 在每次渲染时重新解析当前节点，再按 `component` 类型做静态 `if` 分发到对应 React 组件。它不注册字符串组件映射表，因此打包器可静态收集 18 个组件；递归节点就是普通 JSX：

```tsx
<A2uiRow ...>{children.map((child, i) => (
  <View key={child.key} className="a2ui-cell" style={cellStyle(child, 'row', i)}>
    {renderChild(child)}
  </View>
))}</A2uiRow>
```

与 Vue 版的差异：

- Vue 的 `v-show` 改为 `style={{ display: active ? 'block' : 'none' }}`；
- Vue `provide/inject` 改为 React Context；`computed` 直接在渲染期计算；
- Vue 的 `:class` 对象 / 数组写法统一用 `classNames()`；
- 事件 `@tap` → `onClick`；输入事件从 `event.detail.value` 读取（与 Taro 事件形态一致）；
- `Tabs` 与 `Modal` 的本地 UI 状态（`tabIndex`、`modalOpen`）仍由 `A2uiNode` 实例保存；外部 session 更新不会重置它们；
- Modal 的 `trigger/content`、Card 的 `child`、Button 的 `child` 通过 `session.getSingleChild()` 取得并递归渲染；
- Button 的 `Text`/`Icon` 子节点被折叠为 `label`/`iconName`，其它子节点保持为自定义 `children`；`disabled={!component.checksPassed}`；
- Row/Column/List 的 `weight` 从原始组件记录读取（与上游一致），`gap` 使用已转换单位的 `theme.spacing.md`；
- 未知组件渲染 `.a2ui-unknown` 占位（带 id `a2ui-unknown-<componentId>`），不抛错。

### 3.4 受控/非受控/协议绑定三合一：`useFieldValue`

```ts
const field = useFieldValue<string>({
  session, surfaceId, valuePath,   // 协议模式（三者齐全且 valuePath 非空）
  value: valueProp,                // 受控模式（value !== undefined）
  defaultValue                     // 非受控模式
})
field.write(next, onChange)        // 协议模式写 session；非受控写内部 state；总是调用 onChange
```

- 在 `<A2uiSurface>` 中，`A2uiNode` 总是传 `session/surfaceId/valuePath/value`，所以 `onChange` 事件都变成 `session.writeValue()`，随后触发订阅、重新解析 `@checks` 与渲染；
- 直接使用组件时，父组件传 `value` 即受控；不传 `value` 而传 `defaultValue`（或使用默认初值）即非受控；
- `A2uiTextField`/`A2uiCheckBox` 等暴露业务侧 `onChange(value)`；协议侧不依赖该回调，直接由 session 驱动。

### 3.5 事件与可访问性

- `a11yProps()` 把 `@accessibility` 的 `label/hidden/live` 映射为 `aria-label/aria-hidden/aria-live`，角色（`button`/`checkbox`/`dialog`/`separator`/`group` 等）由组件补充。H5 端 Taro `View/Text` 会把这些属性透传到自定义元素的 ARIA 属性；**微信端实测（Taro 3.6.37）WXML 没有保留 `role` / `aria-*` 属性**（例如 `aria-disabled`、`aria-checked`、`aria-pressed` 在 outerWxml 中缺失），因此微信端无障碍语义需后续按 Taro/微信支持的方式单独适配，不能视为与 H5 等价。
- 输入、弹层等通过 `event.stopPropagation()` 阻止冒泡；Taro 在 H5/小程序会转化为对应的停止传播处理。
- H5 端 `aria-label` 等属性已经过真实 DOM 验收（例如验收脚本检查了 `aria-disabled`、`aria-checked`、`aria-pressed`、`role`、`aria-modal`、`aria-label`）。

## 4. 单位与主题系统

### 4.1 两层转换

| 来源 | 机制 | H5 结果示例（390 宽视口） | weapp 产物示例 |
| --- | --- | --- | --- |
| `src/styles/index.css`、Demo CSS 中的设计 `px` | Taro `postcss-pxtransform`（构建期） | `28px → .7rem`（约 14.56px 物理字号，根字号 20.8） | `1px → 1rpx`、`28px → 28rpx` |
| 主题 Token（CSS 变量）、Markdown 样式、Icon 尺寸、cell gap | `src/runtime/units.ts` 在运行时调用 `Taro.pxTransform()` | `--a2ui-font-size-md: 28px → 0.7rem`；`--a2ui-shadow-card: 0 16px 44px … → 0 0.4rem 1.1rem …` | 实测为解析后的 px：`--a2ui-font-size-md: 14px`、`--a2ui-size-control-md: 45px`、`--a2ui-shadow-card: 0 8px 22px …`（390×753 模拟器） |
| Markdown 的 `marginBottom` 若未设置 | `A2uiText` 用 `theme.spacing.sm`，输入前已转换 | 与 CSS 一致 | 与 CSS 一致 |

`scaleCssValue()` 用 `/(-?(?:\d+\.?\d*|\.\d+))px\b/g` 只匹配带 `px` 的长度片段，不会误伤颜色（`rgba(...)` 无 `px`）、时间（`160ms`）或字体名。`Taro.pxTransform` 在单测替身中返回 `Nrpx` 以便断言；在无 Taro 环境或抛错时回退为设计 `px`，保证不中断渲染。**真实微信运行时并不返回 rpx**：Taro 3.6.37 的 AppService `pxTransform` 在 390 宽模拟器上返回按设备缩放后的 px（28→14、32→16、88→45、阴影 16/44→8/22），静态 WXSS 则仍由 `postcss-pxtransform` 输出 rpx（341 处、0 裸 px）。因此文档与宿主代码不要把运行时 Token 的字符串形式硬编码为 `rpx`；本库只依赖 Taro.pxTransform 的结果，视觉在 H5 与微信模拟器截图中保持一致。

### 4.2 主题解析

`createTheme(input)` 支持：

- 预设名字符串：`'aurora' | 'jade' | 'midnight'`；
- 部分 Token 对象（深合并到默认主题）；
- `{ key: 'midnight', overrides: { radius: { lg: '32px' } } }`；
- 完整主题 / 带 `tokens` 包装的对象。

`themeToCssVars()` 递归展平分组为 `--a2ui-<group>-<kebab-key>`，并生成 `--a2ui-font-size-*` / `--a2ui-font-weight-*` 友好别名。三套预设在 `src/core/theme.js`；静态 CSS 版本在 `src/theme/tokens.css`（由上游同源文件 `rpx → px` 生成）。Demo 的“圆角”切换通过 `createTheme({ ...base, radius: {...} })` 在运行时覆盖，实际验收看到 `.a2ui-card` 计算 `border-radius` 随紧凑/圆角/标准三档变化（H5 计算样式；微信端通过 Surface 的 `--a2ui-radius-lg` 解析值 10px / 14px / 18px 验证）。

### 4.3 图标

`A2uiIcon` 用 `ICON_BODIES` 中的 Lucide 路径拼出 SVG，再 `encodeURIComponent` 为 `data:image/svg+xml`，以内联 style 字符串设置 `-webkit-mask-image/mask-image` 与 `background-color`。style 使用字符串是为了让 Taro/小程序的样式序列化保留 `-webkit-` 前缀（对象 key `WebkitMaskImage` 在部分编译链会被改写为无效属性）。图标颜色只接受 Token 名或 `var(--a2ui-*)`；未知图标回退为首字母圆形占位（对象形式为 `•`）。H5 真实产物已验证能读取到 `data:image/svg+xml` 的 mask 并渲染 Lucide 线性图标（见 `docs/assets/h5-gallery-filled.png`）。

## 5. 双格式构建与 Taro 兼容性排障记录

本次移植实际遇到并已修复的典型问题（对后续升级 Taro/Webpack 很重要）：

1. **重复 React 实例 → `Cannot read properties of null (reading 'useState')`**
   - 现象：Demo 用 `file:../..` 依赖符号链接到根目录时，根目录 `node_modules/react` 与 Demo 自身的 React 是两份副本，Hooks dispatcher 为 null。
   - 解决：Demo 改为安装 `examples/demo-app/vendor/keliyxyz-taro-app-a2ui-0.1.2.tgz`（npm 解包到 `node_modules/@keliyxyz/taro-app-a2ui`，其 `require('react')` 正常提升到 Demo 的 React）。
   - 另一个坑：同版本号重打 tarball 后，npm 仍按旧 lockfile 的 `integrity` 从缓存取旧包；`scripts/sync-demo-package.mjs` 在安装前删除 Demo 的 lockfile 与旧 `node_modules/@keliyxyz/taro-app-a2ui` 解决。

2. **CJS 产物 + `@tarojs/components` ESM tree-shaking → `React error #130`（`element type is undefined`）**
   - 现象：H5 产物中 Taro 的 `@tarojs/components` 仅保留了页面直接静态导入的 `Image/ScrollView/Tabbar/Text/View`，库内通过 CJS `require` 属性访问的 `Input/Textarea/Slider/Picker/Video` 被当作未使用导出裁剪，渲染时报 #130。
   - 解决：`tsconfig.esm.json` 额外产出 `dist/esm`，保留 ESM 命名导入；`package.json` 增加 `module` 与 `exports.import`。`scripts/build.mjs` 同时生成两套并复制 CSS。
   - 校验：`tests/package.test.mjs` 断言 `dist/esm/components/A2uiMedia.js` 等仍含 ESM 命名导入；H5 验收验证所有控件真实可用。**不要退回仅 CJS 输出**，除非在宿主中显式把库加入转译范围并确保命名导入不被裁剪。

3. **ESM 相对导入缺少扩展名 → `dist/esm/core-api doesn't exist`**
   - Webpack 5 对 ESM 包启用 `fullySpecified` 时要求显式扩展名。所有 TS 源内相对导入统一写 `.js`（CJS 构建的 `tsc` 同样能解析到 `.ts` 源），并在 `dist/esm` 下放 `package.json { "type": "module" }`。

4. **Webpack 版本 → `Progress Plugin … unknown property 'name'`**
   - Taro 3.6.37 的 `webpackbar@5.0.2` 传给 `ProgressPlugin` 的选项被 Webpack 5.114 的严格 schema 拒绝。Demo `devDependencies` 固定 `"webpack": "5.78.0"` 后构建稳定通过。

5. **dev 模式 `$RefreshReg$ is not defined`**
   - 首次用 `NODE_ENV=development` 做一次性 `taro build` 排障时，Babel 的 react-refresh 转换需要 watch/dev server 注入的 refresh runtime。生产构建不受影响；Demo 保留 `react-refresh` 与 `@pmmmwh/react-refresh-webpack-plugin` 供 `dev:h5`/`dev:weapp` watch 使用。本次验收均基于 `build:h5` 生产产物。

6. **Markdown 块级内联样式溢出**
   - `A2uiText` 的块样式含 `padding`（引用/代码块），在 Taro H5 的 `taro-text-core` 上必须配合 `box-sizing: border-box`，否则 `width:100% + padding` 会撑出卡片被裁切。统一 CSS 已补上。

7. **Markdown 列表项双空格文本不匹配**
   - 仅测试匹配问题（Testing Library 对含连续空格文本的精确匹配），渲染正确；单测用正则 `/•\s+列表项/` 断言，非组件缺陷。

8. **`required` 对布尔 `false` 的语义**
   - 上游协议内核按官方语义将 `false` 视为已提供，因此未勾选的 CheckBox 也能通过 `required`。Demo 的预约同意项改用 `not(not(value))` 强制 true（`examples/demo-app/src/demo/demo-data.mjs` 的 `truthy()` 帮助函数），并新增 `tests/demo.test.mjs` 验证“未勾选保持锁定、勾选后解锁”。这是 Demo 数据层的写法，不改内核语义。

## 6. 测试策略

| 层 | 工具 | 覆盖 |
| --- | --- | --- |
| 协议内核 | `node --test` 针对 `dist/core/index.js` | 主题展平/覆盖、JSON Pointer 安全、`formatString`、模板作用域、`@checks`、action、异步 Agent、超时/取消、官方 Schema 夹具、Markdown 安全、i18n |
| 包产物 | `node --test` | 发布入口/导出字段、ESM 命名导入保留、CJS 入口、样式类覆盖与单位、主题静态文件 |
| Taro 构建产物 | `node --test`（需先构建 Demo） | H5 样式/JS 含组件库与 Taro 控件注册、CSS 转 rem；weapp WXSS 全量 rpx 与 0 裸 px、页面 JS 保留 mask、静态复制资源、app.json 元数据 |
| React 组件逻辑 | Vitest + jsdom + Testing Library | 见下 |
| 真实 H5 运行时 | Puppeteer Core + 本机 Chrome 无头 | 见 `docs/evidence/h5-results.json` 的 40 项检查 |
| 真实微信模拟器运行时 | 微信开发者工具 2.02.2612010 Stable + `miniprogram-automator`（Modal 内部用 CUA 真实指针） | 见 `docs/evidence/wechat-results.json` 的 40 项检查 |

Vitest 通过 `tests/mocks/taro.ts` 与 `tests/mocks/taro-components.tsx` 将 Taro 替换为 DOM 元素和可控事件形态（`{ detail: { value } }`），并用小号模拟音频上下文验证播放/暂停/进度/错误/销毁。测试直接导入 `src`（TSX），覆盖：

- `Taro.pxTransform` 主题/内联值转换与字符串样式的设计 px 语义；
- `A2uiText` 安全 Markdown（含 `<script>` 作为纯文本）、`A2uiIcon` mask 与回退、`A2uiImage`/`A2uiVideo` 降级、`A2uiAudioPlayer` 状态机；
- 独立控件的受控/非受控、错误态、`ChoicePicker` 多选/筛选/空结果、`Slider` 步长计算、`DateTimeInput` 日期+时间组合；
- `A2uiSurface` 空态→消息→数据更新→主题切换→删除、`A2uiRenderer` 多 Surface 枚举；
- 完整 Showcase：三套主题变量、模板 List、Tabs、Modal 流程、画廊控件写回、表单校验与 mock Agent 回写及重置；
- i18n、未知组件占位、独立 `A2uiTabs`/`A2uiModal` 的受控与非受控。

真实 H5 验收的 40 项检查详见 `docs/evidence/h5-results.json`，覆盖了实际浏览器中的主题 CSS 变量与计算样式、px→rem、圆角覆盖、Tabs 面板 display、真实键盘输入、ChoicePicker 搜索、CDP 触摸拖拽 Slider、Modal fixed 覆盖层与关闭、`@checks` 错误/清除/解锁、action 上下文、Agent `updateDataModel` 回写与重置，并断言浏览器无 console error / pageerror。

微信运行时验收的 40 项检查详见 `docs/evidence/wechat-results.json`（截图 `docs/assets/wechat-*.png`）。驱动方式与覆盖范围：

- **原生点击**：主题卡、圆角 chip、Tabs 由 `miniprogram-automator` 的 `Element.tap()` 发送原生点击；断言 `ui.themeName`、Surface Token、面板 `display` 与模型同步；
- **真实 AppService 事件分发**：Taro 3 会把部分子节点渲染到 `<comp>` 边界，Automator 的 `page.$` 不能穿透（并非组件缺事件）。脚本从真实 `outerWxml` 读取节点 `data-sid`，调用页面原生的 `eh(event)` 分发器，构造与原生 tap/input/change 相同形态的 `target/currentTarget/detail`，让事件走完整 Taro → React → session → `setData` → WXML 链路：TextField 输入、ChoicePicker 筛选/多选、Slider `change`、CheckBox、Button action、原生 `<picker mode=date/time>` 的日期+时间组合写回、整张预约表单的校验/提交/回写/重置；
- **真实窗口指针**：Modal 内部控件（由于 `<comp>` 边界，脚本无法用 `page.$` 定位）由脚本暂停并提示，实际通过桌面微信开发者工具模拟器窗口的指针点击「深度体验」「确认预订」「×」关闭，脚本轮询真实 session 数据验证每一步（`quick.plan=["deep"]`、`quick.status` 回写 2026-12-30 16:45 深度体验、覆盖层移除）。这是对真实模拟器 UI 的物理指针输入，不是合成调用组件内部方法；
- **断言结果**：40/40 通过，`mp.on('exception')` 未捕获异常 0，未收到 console error 级事件；与 H5 相互独立、同一套组件源码与 A2UI 消息。

## 7. 尚未完成的扩展点

- 微信真机 / 不同基础库 / 物理键盘输入法 / 原生日期弹层滚轮手势 / Slider 物理拖拽 / 真实媒体播放与性能回归（开发者工具模拟器运行时已验证，见 `docs/evidence/wechat-results.json`）；
- 微信端无障碍语义：Taro 3.6.37 的 weapp WXML 目前未保留 `role` / `aria-*` 属性；
- 支付宝/京东/QQ/抖音小程序等其它平台插件与产物验证；
- 完整运行时 JSON Schema 严格校验、自定义 Catalog codegen（上游路线图 0.2）；
- Video/AudioPlayer 的真实媒体播放、DateTimeInput 的原生弹层交互自动化；
- npm 正式发布（修改 `package.json` 的 `repository`/`homepage`/publishConfig 后按团队流程发布）。

## 8. 界面与验收截图

以下截图来自真实 Taro 3 生产构建，位于 `docs/assets/`。H5 截图由 `scripts/verify-h5.mjs` 与 `scripts/verify-h5-ai.mjs` 驱动真实交互/真实模型后生成；微信截图来自微信开发者工具模拟器。

| 真实大模型 A2UI 生成面板 | 真实模型生成的 A2UI 界面 |
| --- | --- |
| ![真实大模型面板](assets/h5-ai-panel.png) | ![真实模型生成结果](assets/h5-ai-generated.png) |

| 全组件画廊 · 媒体与分隔（Video / AudioPlayer / Divider） | 全部 18 个 Basic Catalog 组件 |
| --- | --- |
| ![媒体与分隔](assets/h5-gallery-media.png) | ![全部 18 个组件](assets/h5-catalog-matrix.png) |

| H5 默认主题 | H5 组件画廊 |
| --- | --- |
| ![H5 默认主题](assets/h5-aurora-home.png) | ![H5 组件画廊](assets/h5-gallery-filled.png) |

> 真实大模型证据见 `docs/evidence/llm-results.json`：2026-12-23 实时调用 `https://text.pollinations.ai/openai`（`openai-fast`，实际模型 `accounts/fireworks/models/nemotron-lightning-3p5-30b-a3b`），生成 9 个组件 / 1 条 A2UI `createSurface` 消息。
