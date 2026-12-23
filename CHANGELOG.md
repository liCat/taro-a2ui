# Changelog

本项目遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 的结构，版本号采用 SemVer。当前最新版本为 `0.1.2`。

## [0.1.2] - 2026-12-23

### 新增

- Demo 静态消息展示全部 18 个 Basic Catalog 组件：新增本地 `Video`（MP4 + 海报，`preload="none"`）、`AudioPlayer`（MP3）与 `Divider` 的「媒体与分隔」卡片，以及「全部 18 个 Basic Catalog 组件」清单卡。
- 新增真实大模型 A2UI 实时生成面板与 `examples/demo-app/src/demo/llm-agent.mjs`：调用 OpenAI 兼容 `/chat/completions`，归一化模型输出为 A2UI `createSurface` 消息并渲染到 `ai` surface；默认公共端点 `https://text.pollinations.ai/openai` / `openai-fast`，可用 `window.__A2UI_LLM_CONFIG__` 覆盖端点/模型/Key。
- 新增 `tests/demo-llm.test.mjs`、`scripts/verify-h5-ai.mjs`、真实大模型 H5 截图与 `docs/evidence/llm-results.json`；README、`docs/architecture.md`、Demo README 与截图资源更新。

### 变更

- `A2uiVideo` 增加 `preload="none"`，避免首屏或隐藏面板自动请求视频内容。
- H5 验证脚本 `typeInto` 清空输入改为原生 setter + input 事件，兼容 macOS/Linux 无头浏览器；新增媒体/全组件截图。
- Demo 依赖的 vendored tarball 更新为 `keliyxyz-taro-app-a2ui-0.1.2.tgz`。

### 验证

- `node --test tests/*.test.mjs`：38/38 通过。
- `vitest run`：23/23 通过。
- H5 真实浏览器验收 `npm run verify:h5`：40/40 项通过，并重新生成 H5 截图。
- 真实大模型 H5 实时调用通过：`openai-fast`（实际模型 `accounts/fireworks/models/nemotron-lightning-3p5-30b-a3b`）生成 9 个组件 / 1 条 `createSurface` 消息；证据 `docs/evidence/llm-results.json`。
- 根与 Demo `typecheck` 通过，Taro H5 与 weapp 构建通过。

## [0.1.1] - 2026-12-23

### 变更

- 当前 `latest` 版本，已以 `public` 访问级别发布至 npm 公共注册表：https://www.npmjs.com/package/@keliyxyz/taro-app-a2ui 。
- 修正 README 的 npm 发布状态与安装说明，Demo 的 vendored tarball 更新为 `keliyxyz-taro-app-a2ui-0.1.1.tgz`；功能与 `0.1.0` 一致。

## [0.1.0] - 2026-12-23

### 新增

- 基于 `@licat/uni-app-a2ui 0.1.1`（MIT）移植的 **Taro 3（React）** A2UI v1.0 渲染器与组件库，包名 `@keliyxyz/taro-app-a2ui`。
- 与框架无关的协议内核：`createSurface` / `updateComponents` / `updateDataModel` / `deleteSurface` / `callRendererFunction` / `agentFunctionResponse`；RFC 6901 JSON Pointer、模板 List、相对/绝对作用域、`@index`、`formatString` 安全解释器；14 个 Basic Catalog 函数；`@checks`；`action.event`、`action.functionCall`、`callAgentFunction` 异步 pending/超时/取消；`host.openUrl`；中英内置文案；诊断记录。
- Taro React 绑定层：`A2uiSurface` / `A2uiRenderer` / `A2uiNode` 与 18 个可独立使用的组件（Text、Image、Icon、Video、AudioPlayer、Row、Column、List、Card、Tabs、Modal、Divider、Button、TextField、CheckBox、ChoicePicker、Slider、DateTimeInput），以及 `A2uiSurfaceEmpty`、`useA2uiTheme`、`useA2uiMessages`、`useSessionRevision`。
- 独立使用模式：受控 `value`、非受控 `defaultValue`、协议 `session + surfaceId + valuePath` 三合一（`useFieldValue`）。
- 主题 Token 系统：默认「云境蓝 / Aurora」，预设「松石青 / Jade」「曜石黑 / Midnight」，支持局部 Token 覆盖与运行时切换；导出 `createTheme`、`withTheme`、`themeToCssVars`、`themeToTaroVars`、`themeToStyleString`、`transformPx`、`scaleCssValue`、`scaleStyleObject`；提供可选静态 [`theme/tokens.css`](src/theme/tokens.css)。
- 设计单位适配：源码/主题统一 750 设计稿 `px`；静态样式交给 Taro `postcss-pxtransform`，运行时内联样式/CSS 变量通过 `Taro.pxTransform()`。实测：H5 静态/运行时均为 `rem`；微信小程序静态 WXSS 为 `rpx`，运行时内联 Token 由 Taro 解析为按设备宽度缩放的 `px`（390×753 模拟器：28 设计 px → 14px、控制高度 88 → 45px）。
- 安全 Markdown 子集渲染（无 HTML 注入）、59 个 Lucide 图标 CSS mask 着色与未知图标回退、Image/Video/AudioPlayer 降级与事件处理、`zh-CN`/`en-US` 文案。
- 双格式发布产物：`dist`（CommonJS）+ `dist/esm`（ESM，保留 `@tarojs/components` 命名导入，避免 Taro H5 tree-shaking 裁剪）+ `.d.ts` + 独立样式文件；根入口自动引入样式。
- npm 分发：作用域包名统一为 `@keliyxyz/taro-app-a2ui`，`publishConfig` 指向 npm 公共注册表并设为 `public`。
- Taro 3.6.37 + React 18 + Webpack 5.78.0 的完整离线 Showcase（[`examples/demo-app`](examples/demo-app)）：三套主题/三档圆角实时切换、模板 List、Tabs、Modal 快速预订、组件画廊、带 `@checks` 的预约表单、mock Agent 回写与重置；H5 与微信小程序两端生产构建。
- 测试与验收：`node:test` 34 项（协议、函数、i18n、官方 Schema 夹具、Demo 校验、包产物、Taro 产物静态检查）+ Vitest 23 项组件/集成测试 + Puppeteer Core 真实 Chrome H5 验收 40 项（含真实键盘输入与 CDP 触摸拖拽 Slider）+ **微信开发者工具 2.02.2612010 Stable 模拟器真实运行时验收 40 项**（Taro 3.6.37 / 基础库 3.18.2：原生点击主题/圆角/Tab、真实 WXML/AppService 事件驱动表单与控件、CUA 真实窗口指针完成 Modal 内选择/确认/关闭；0 未捕获异常）。H5 与微信截图、验收结果保存在 `docs/`。
- 文档：中文 README（安装、最小示例、独立使用、主题定制、单位约定、验证状态与限制）、[`docs/architecture.md`](docs/architecture.md)（数据流、双格式构建、Taro 兼容性排障记录）、Demo README、MIT LICENSE 与完整 NOTICE。

### 与上游的差异

- Vue 3 SFC → React 18 函数组件 + Hooks + Context；`<a2ui-surface>`/`<a2ui-renderer>` 改为 `<A2uiSurface>`/`<A2uiRenderer>` 等命名导出；无需 easycom/usingComponents 注册。
- 设计单位由 `rpx` 改为 Taro 750 设计 `px`（静态构建期 + 运行时两层转换）。
- `AudioPlayer` 使用 `Taro.createInnerAudioContext()`。
- `ChoicePicker` 的 `chips` 模式在无可选项/无匹配项时也显示空态文案（上游仅在 checkbox 列表模式显示）。
- `A2uiImage`/`A2uiVideo` 在 URL 变更时重置失败态；`A2uiModal` 支持 `onOpenChange` 与默认非受控使用。
- Demo 预约表单的“同意预约说明”改用 `not(not(value))` 强制校验布尔 `true`，修复上游 Demo 中 `required(false)` 放行未勾选项的问题；协议内核 `required` 语义保持不变。
- 包名/文案/i18n 中的库名引用更新为 `@keliyxyz/taro-app-a2ui`；演示页宿主生态与运行环境文案改为 Taro 3 / Taro 3 React。

### 已知限制

- H5 端完成真实浏览器交互验收；微信小程序端完成生产构建、产物静态检查与**微信开发者工具模拟器真实运行时验收 40 项**；尚未在真机（iOS/Android）运行，也未覆盖物理键盘/中文输入法、原生日期弹层滚轮手势、Slider 物理拖拽、真机性能。
- 实测 Taro 3.6.37 的微信 WXML 没有保留 `role`/`aria-*` 属性；ARIA 语义仅在 H5 端验证，微信端无障碍适配列为后续工作。
- 未验证其它 Taro 目标端（支付宝/京东/QQ/抖音小程序、RN、鸿蒙）、真实媒体播放、DateTimeInput 原生弹层内部手势；详见 README “验证状态与已知限制”。
- 与上游 0.1.x 一致：完整的运行时官方 JSON Schema 严格校验、自定义 Catalog codegen 仍属后续计划。
