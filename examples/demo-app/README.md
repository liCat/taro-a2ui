# @keliyxyz/taro-app-a2ui Demo（Taro 3.6.37 · React · Webpack 5）

这是 `@keliyxyz/taro-app-a2ui` 的完整 Showcase：同一组 A2UI v1.0 消息驱动三套主题、场景体验、全组件画廊与带校验的预约表单，展示全部 18 个 Basic Catalog 组件（含本地媒体 Video / AudioPlayer 与 Divider）。除使用 `src/demo/mock-agent.mjs` 演示离线 `action → mock Agent → updateDataModel → 界面回写` 外，顶部还提供**真实大模型 A2UI 生成面板**（`src/demo/llm-agent.mjs`，调用 OpenAI 兼容 `/chat/completions` 并渲染到 `ai` surface）。

## 快速开始

在仓库根目录执行（推荐）：

```bash
npm install
npm run demo:build:h5          # 会自动重新 pack 组件库、刷新 demo 依赖并构建
node examples/demo-app/scripts/serve-h5.mjs
# 浏览器打开 http://127.0.0.1:4173/
```

微信小程序构建：

```bash
npm run demo:build:weapp       # 输出 examples/demo-app/dist/weapp
```

然后在微信开发者工具中导入 `examples/demo-app` 目录。`project.config.json` 的 `miniprogramRoot` 指向 `dist/weapp/`，`appid` 是 `touristappid` 占位；当前较新的开发者工具会拒绝 `touristappid`（`APPID_ERROR`），本机运行可在被 gitignore 的 `project.private.config.json` 中配置自己的测试号 AppID（本机已验证时使用的是已有接口测试号），或直接修改 `project.config.json`；真机预览/上传前请换成自己的 AppID 并配置媒体/请求域名。

也可以进入本目录后直接使用 Taro 脚本：

```bash
npm install --legacy-peer-deps
npm run build:h5
npm run build:weapp
npm run type-check
```

> 依赖 `@keliyxyz/taro-app-a2ui` 指向 `vendor/keliyxyz-taro-app-a2ui-0.1.1.tgz`。如果修改了根目录组件库源码，请在根目录执行 `npm run demo:sync`（或在根目录重新 `npm run demo:build:h5`），不要只在本目录直接 `npm install`——npm 可能按旧 lockfile 的 integrity 复用缓存里的旧 tarball。原因见根目录 `docs/architecture.md` 第 5 节。

## 环境注意事项

- Node `>=18`（本机验证 Node `22.21.1`）。
- `webpack` 已固定为 `5.78.0`：Taro 3.6.37 的 `webpackbar` 与 Webpack 5.114 的 `ProgressPlugin` 选项 schema 不兼容。
- `react` / `react-dom` 使用 `^18.2.0`（安装解析为 18.3.1）；`@tarojs/*` 与 `@tarojs/cli` 固定 `3.6.37`。
- `config/index.js` 将 `outputRoot` 设为 `` `dist/${process.env.TARO_ENV || 'weapp'}` ``，因此两套产物分别位于 `dist/h5/` 与 `dist/weapp/`，互不覆盖；`src/static` 由 `copy.patterns` 复制到对应端。
- H5 构建的 2 条体积 warning 来自 Taro H5 通用运行时，不影响功能。

## 页面结构

- 顶部品牌区 + 三套主题切换（云境蓝 / 松石青 / 曜石黑）+ 三档圆角覆盖（紧凑 / 标准 / 圆润）+ 复制当前 Token CSS。
- **真实大模型 · A2UI 实时生成**：输入自然语言需求（或选快捷提示），调用真实模型输出 A2UI v1.0 消息并归一化后渲染到独立 `ai` surface；默认公共端点 `https://text.pollinations.ai/openai` / `openai-fast`（匿名额度约 45 秒 1 次），可用 `window.__A2UI_LLM_CONFIG__` 覆盖为自己的 OpenAI 兼容端点/模型/Key。
- `<A2uiSurface session={session} surfaceId="showcase" theme={activeTheme} />` 渲染全部 A2UI Surface。
- 三个 Tab 全部由 A2UI 消息定义（`src/demo/demo-data.mjs`）：
  1. **场景体验**：模板 List 的目的地卡片、指标卡片、`Modal` 快速预订（`DateTimeInput`、`ChoicePicker`、确认按钮 action）。
  2. **组件画廊**：Markdown（标题、粗斜体、行内代码、引用、列表、代码块）、59 图标中的代表图标、Image 封面、**Video 本地视频 + 海报、AudioPlayer 本地音频、Divider**、全部 18 组件清单，以及 TextField、可搜索多选 ChoicePicker、Slider、CheckBox、三种 Button。
  3. **表单校验**：TextField / ChoicePicker / DateTimeInput / Slider / CheckBox 的 `@checks` 校验，提交按钮自动禁用/解锁，提交后 mock Agent 写回 `/booking/status`，支持重置。
- Demo 在 effect 中把 `{ session }` 挂到 `globalThis.__A2UI_DEMO__`，供 `scripts/verify-h5.mjs`（H5 中 `globalThis === window`）与 `scripts/verify-wechat.mjs`（微信 AppService）核对数据模型；仅存在于 Demo 页面，组件库本身不依赖该调试句柄。

## 验收

```bash
# 在仓库根目录，先构建 H5 并启动 examples/demo-app/scripts/serve-h5.mjs
npm run verify:h5
```

真实大模型 H5 验收与截图（需先构建 H5 并启动 `serve-h5.mjs`）：

```bash
node scripts/verify-h5-ai.mjs
# 输出 docs/assets/h5-ai-panel.png、h5-ai-generated.png 与 docs/evidence/llm-results.json
```

脚本默认用本机 Chrome（`C:/Program Files/Google/Chrome/Application/chrome.exe` 或 `CHROME_PATH`），在 390×844 视口下驱动真实点击、键盘输入与 CDP 触摸拖拽，输出：

- `docs/evidence/h5-results.json`：40 项检查结果、耗时/错误信息摘要；
- `docs/assets/h5-*.png`：`云境蓝/松石青/曜石黑` 首页、组件画廊、Modal、表单提交成功截图。

### 微信开发者工具真实运行时验收（已通过 40 项）

前置：用微信开发者工具打开本目录并启用自动化端口（`cli.bat auto --project <repo>/examples/demo-app --auto-port 9421 --trust-project`；若被拒，先按上文配置私有 AppID）。

```bash
# 在仓库根目录执行；确保 dist/weapp 为最新构建
npm run verify:wechat
```

脚本在 **微信开发者工具 2.02.2612010 Stable** 的 iPhone 12/13 Pro 模拟器（390×753，基础库 3.18.2）里执行：

- 主题卡/圆角 chip/Tab 使用 `miniprogram-automator` 的 `Element.tap()` 原生点击；
- Taro `<comp>` 边界内的 TextField、ChoicePicker、Slider、CheckBox、Button、DateTimeInput、表单控件通过真实 `outerWxml` 的 `data-sid` 调用页面原生 `eh(event)` 分发器，事件形态对应原生 tap/input/change；
- Modal 内「深度体验」选择、「确认预订」与「×」关闭由 **CUA 真实窗口指针点击** 完成：脚本会暂停并打印提示（约 180 秒等待），按提示点击即可；脚本实时轮询 `globalThis.__A2UI_DEMO__.session` 校验 `quick.plan=["deep"]`、`quick.status` 回写和覆盖层移除。无人值守可设置 `WECHAT_NONINTERACTIVE=1` 跳过 Modal 内部点击（只验证打开/内容后点遮罩关闭）。

输出：

- `docs/evidence/wechat-results.json`：40 项检查、真实指针步骤耗时、未捕获异常与日志事件统计（本次 40/40 通过，异常 0、console error 0）；
- `docs/assets/wechat-*.png`：`云境蓝/松石青/曜石黑` 首页、组件画廊、Modal、确认回写、表单提交成功截图。

本次**未在微信真机运行**；物理键盘/中文输入法、原生日期弹层滚轮手势、Slider 物理拖拽、Modal 滚动穿透、真实媒体播放与不同基础库兼容性仍需真机回归。另实测微信端 WXML 不保留 `role`/`aria-*` 属性，无障碍语义目前仅在 H5 端验证。详见根目录 README。

## 关键文件

- `src/pages/index/index.tsx`：Showcase 页面（主题/圆角状态、会话生命周期、`A2uiSurface`）；
- `src/pages/index/index.css`：演示页样式（750 设计 px，由上游 Showcase 样式 `rpx → px` 移植）；
- `src/demo/demo-data.mjs`：A2UI 消息与初始 dataModel（对上游数据的改动：runtime 文案改为 Taro 3、包名文案、预约同意项使用双重 `not` 强制布尔校验、页面环境强调 Taro 生态）；
- `src/demo/mock-agent.mjs`：确定性离线模拟 Agent（与上游一致）；
- `src/static/showcase-cover.png` 等：来自上游（MIT）的演示插图；
- `config/index.js`、`config/prod.js`、`config/dev.js`：Taro 构建配置；
- `scripts/serve-h5.mjs`：零依赖静态服务器；
- `project.config.json`：微信工程配置（占位 AppID）；本机 `project.private.config.json` 保存自己的测试 AppID（已在根 `.gitignore` 中忽略）；
- 验收脚本位于仓库根 [`scripts/verify-h5.mjs`](../../scripts/verify-h5.mjs) 与 [`scripts/verify-wechat.mjs`](../../scripts/verify-wechat.mjs)。
