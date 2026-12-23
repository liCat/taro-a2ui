/**
 * A2UI v1.0 message stream used by the Taro 3 React showcase (ported from uni-app-a2ui).
 * The same messages drive H5, WeChat mini program and Alipay mini program.
 */

export const BASIC_CATALOG_ID = 'https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json'

function fmt(value) {
  return { '@call': 'formatString', args: { value } }
}

function path(value) {
  return { '@path': value }
}

function required(pointer, message) {
  return {
    condition: { '@call': 'required', args: { value: path(pointer) } },
    message
  }
}

function email(pointer, message) {
  return {
    condition: { '@call': 'email', args: { value: path(pointer) } },
    message
  }
}

// Basic Catalog 的 required 把布尔 false 视为“已提供”；用双重 not 明确要求复选框为 true。
function truthy(pointer, message) {
  return {
    condition: {
      '@call': 'not',
      args: { value: { '@call': 'not', args: { value: path(pointer) } } }
    },
    message
  }
}

export const INITIAL_DEMO_MODEL = {
  ui: {
    themeName: '云境蓝',
    protocol: 'A2UI v1.0',
    runtime: 'Taro 3'
  },
  user: {
    name: '体验官'
  },
  destinations: [
    {
      icon: 'home',
      name: '松间温泉 · 山野疗愈',
      tag: '2 天 1 夜',
      date: '12 月 28 日',
      priceLabel: '¥1,280'
    },
    {
      icon: 'star',
      name: '云上书房 · 灵感夜谈',
      tag: '3 小时',
      date: '12 月 30 日',
      priceLabel: '¥399'
    },
    {
      icon: 'favorite',
      name: '港湾晚宴 · 主厨餐桌',
      tag: '限定 8 席',
      date: '1 月 2 日',
      priceLabel: '¥888'
    }
  ],
  notify: {
    message: '点击下方按钮或切换主题，观察 A2UI 数据模型实时回写。'
  },
  quick: {
    dateTime: '2026-12-29T15:00',
    plan: ['standard'],
    status: '选择合适的时间与方案，点击确认即可。'
  },
  profile: {
    name: '',
    interests: ['design'],
    budget: 2600,
    agree: true
  },
  booking: {
    name: '',
    email: '',
    plan: ['standard'],
    dateTime: '2026-12-28T14:30',
    addons: ['window'],
    budget: 2400,
    agree: false,
    status: '填写信息并提交，模拟 Agent 会更新此处状态。'
  }
}

export const SHOWCASE_COMPONENTS = [
  { id: 'root', component: 'Column', children: ['contextCard', 'tabs'] },

  { id: 'contextCard', component: 'Card', child: 'contextCol' },
  { id: 'contextCol', component: 'Column', children: ['contextRow'] },
  { id: 'contextRow', component: 'Row', children: ['ctxTheme', 'ctxProtocol', 'ctxRuntime'], justify: 'spaceBetween', align: 'center' },
  { id: 'ctxTheme', component: 'Column', children: ['ctxThemeLabel', 'ctxThemeValue'], weight: 1 },
  { id: 'ctxThemeLabel', component: 'Text', text: '当前主题', variant: 'caption' },
  { id: 'ctxThemeValue', component: 'Text', text: fmt('**${/ui/themeName}**') },
  { id: 'ctxProtocol', component: 'Column', children: ['ctxProtocolLabel', 'ctxProtocolValue'], weight: 1 },
  { id: 'ctxProtocolLabel', component: 'Text', text: '协议版本', variant: 'caption' },
  { id: 'ctxProtocolValue', component: 'Text', text: fmt('**${/ui/protocol}**') },
  { id: 'ctxRuntime', component: 'Column', children: ['ctxRuntimeLabel', 'ctxRuntimeValue'], weight: 1 },
  { id: 'ctxRuntimeLabel', component: 'Text', text: '宿主生态', variant: 'caption' },
  { id: 'ctxRuntimeValue', component: 'Text', text: fmt('**${/ui/runtime}**') },

  {
    id: 'tabs',
    component: 'Tabs',
    tabs: [
      { title: '场景体验', child: 'sceneTab' },
      { title: '组件画廊', child: 'galleryTab' },
      { title: '表单校验', child: 'formTab' }
    ]
  },

  // --------------------------------------------------------------------------
  // Tab 1: scene experience
  // --------------------------------------------------------------------------
  { id: 'sceneTab', component: 'Column', children: ['greeting', 'greetingSub', 'metricsRow', 'destinationsTitle', 'destinationsList', 'sceneActions', 'notifyText'] },
  { id: 'greeting', component: 'Text', text: fmt('## 下午好，${/user/name}') },
  { id: 'greetingSub', component: 'Text', text: '一份为产品体验官准备的轻盈行程，所有内容都由 A2UI 消息实时渲染。', variant: 'caption' },

  { id: 'metricsRow', component: 'Row', children: ['metricA', 'metricB'], justify: 'start', align: 'stretch' },
  { id: 'metricA', component: 'Card', child: 'metricACol', weight: 1 },
  { id: 'metricACol', component: 'Column', children: ['metricARow', 'metricAValue', 'metricALabel'] },
  { id: 'metricARow', component: 'Row', children: ['metricAIcon', 'metricATitle'], align: 'center' },
  { id: 'metricAIcon', component: 'Icon', name: 'settings' },
  { id: 'metricATitle', component: 'Text', text: '标准组件', variant: 'caption', weight: 1 },
  { id: 'metricAValue', component: 'Text', text: '# 18' },
  { id: 'metricALabel', component: 'Text', text: '布局 · 媒体 · 表单 · 动作', variant: 'caption' },
  { id: 'metricB', component: 'Card', child: 'metricBCol', weight: 1 },
  { id: 'metricBCol', component: 'Column', children: ['metricBRow', 'metricBValue', 'metricBLabel'] },
  { id: 'metricBRow', component: 'Row', children: ['metricBIcon', 'metricBTitle'], align: 'center' },
  { id: 'metricBIcon', component: 'Icon', name: 'star' },
  { id: 'metricBTitle', component: 'Text', text: '主题 Token', variant: 'caption', weight: 1 },
  { id: 'metricBValue', component: 'Text', text: '# 3' },
  { id: 'metricBLabel', component: 'Text', text: '预设可切换，全部可覆盖', variant: 'caption' },

  { id: 'destinationsTitle', component: 'Text', text: '### 为你精选' },
  { id: 'destinationsList', component: 'List', children: { path: '/destinations', componentId: 'destinationCard' } },
  { id: 'destinationCard', component: 'Card', child: 'destinationRow' },
  { id: 'destinationRow', component: 'Row', children: ['destIcon', 'destTextCol', 'destPrice'], align: 'center' },
  { id: 'destIcon', component: 'Icon', name: path('icon') },
  { id: 'destTextCol', component: 'Column', children: ['destName', 'destMeta'], weight: 1 },
  { id: 'destName', component: 'Text', text: fmt('**${name}**') },
  { id: 'destMeta', component: 'Text', text: fmt('${tag} · ${date}'), variant: 'caption' },
  { id: 'destPrice', component: 'Text', text: fmt('**${priceLabel}**') },

  { id: 'sceneActions', component: 'Row', children: ['bookModal', 'wishlistBtn'], align: 'center' },
  { id: 'bookModal', component: 'Modal', trigger: 'bookTriggerBtn', content: 'bookModalContent', weight: 1 },
  { id: 'bookTriggerBtn', component: 'Button', child: 'bookTriggerLabel', variant: 'primary', action: { event: { name: 'open_quick_booking' } } },
  { id: 'bookTriggerLabel', component: 'Text', text: '预订体验名额' },
  { id: 'wishlistBtn', component: 'Button', child: 'wishlistLabel', variant: 'default', weight: 1, action: { event: { name: 'add_wishlist', context: { theme: path('/ui/themeName') } } } },
  { id: 'wishlistLabel', component: 'Text', text: '收藏这份清单' },
  { id: 'notifyText', component: 'Text', text: path('/notify/message'), variant: 'caption' },

  { id: 'bookModalContent', component: 'Column', children: ['quickTitle', 'quickSubtitle', 'quickDate', 'quickPlan', 'quickConfirmBtn', 'quickStatus'] },
  { id: 'quickTitle', component: 'Text', text: '## 预订体验名额' },
  { id: 'quickSubtitle', component: 'Text', text: '选择时间与方案，模拟 Agent 会即时回写状态。', variant: 'caption' },
  { id: 'quickDate', component: 'DateTimeInput', label: '到访日期与时间', enableDate: true, enableTime: true, value: path('/quick/dateTime') },
  {
    id: 'quickPlan',
    component: 'ChoicePicker',
    label: '体验方案',
    variant: 'mutuallyExclusive',
    displayStyle: 'chips',
    options: [
      { label: '标准体验', value: 'standard' },
      { label: '深度体验', value: 'deep' }
    ],
    value: path('/quick/plan')
  },
  {
    id: 'quickConfirmBtn',
    component: 'Button',
    child: 'quickConfirmLabel',
    variant: 'primary',
    action: {
      event: {
        name: 'quick_confirm',
        context: {
          dateTime: path('/quick/dateTime'),
          plan: path('/quick/plan')
        }
      }
    }
  },
  { id: 'quickConfirmLabel', component: 'Text', text: '确认预订' },
  { id: 'quickStatus', component: 'Text', text: path('/quick/status'), variant: 'caption' },

  // --------------------------------------------------------------------------
  // Tab 2: component gallery
  // --------------------------------------------------------------------------
  { id: 'galleryTab', component: 'Column', children: ['typographyCard', 'iconCard', 'imageCard', 'mediaCard', 'interactiveCard', 'buttonCard', 'catalogMatrixCard'] },

  { id: 'typographyCard', component: 'Card', child: 'typoCol' },
  { id: 'typoCol', component: 'Column', children: ['typoTitle', 'typoBody', 'typoQuote', 'typoList', 'typoCode'] },
  { id: 'typoTitle', component: 'Text', text: '## 排版与内容' },
  { id: 'typoBody', component: 'Text', text: '清晰的层级、从容的留白。**重要信息**可以被看见，*补充说明*也不必喧哗，代码样式同样自然融入：`formatString`。' },
  { id: 'typoQuote', component: 'Text', text: '> 好的界面不是堆砌组件，而是让每一个选择都显得理所当然。' },
  { id: 'typoList', component: 'Text', text: '- 语义化文字层级\n- 自适应多行与安全换行\n- 原生 Text 渲染，无 HTML 注入风险' },
  { id: 'typoCode', component: 'Text', text: '```a2ui\n{\n  "component": "Text",\n  "text": "Hello A2UI"\n}\n```' },

  { id: 'iconCard', component: 'Card', child: 'iconCol' },
  { id: 'iconCol', component: 'Column', children: ['iconTitle', 'iconRow', 'iconCaption'] },
  { id: 'iconTitle', component: 'Text', text: '### 图标体系' },
  { id: 'iconRow', component: 'Row', children: ['iconHome', 'iconFavorite', 'iconStar', 'iconCalendar', 'iconSettings', 'iconCheck'], justify: 'spaceBetween', align: 'center' },
  { id: 'iconHome', component: 'Icon', name: 'home' },
  { id: 'iconFavorite', component: 'Icon', name: 'favorite' },
  { id: 'iconStar', component: 'Icon', name: 'star' },
  { id: 'iconCalendar', component: 'Icon', name: 'calendarToday' },
  { id: 'iconSettings', component: 'Icon', name: 'settings' },
  { id: 'iconCheck', component: 'Icon', name: 'check' },
  { id: 'iconCaption', component: 'Text', text: '59 个 A2UI 命名图标，共享同一套线性语言，并随主题 Token 自动着色。', variant: 'caption' },

  { id: 'imageCard', component: 'Card', child: 'imageCol' },
  { id: 'imageCol', component: 'Column', children: ['imageTitle', 'showcaseImage', 'imageCaption'] },
  { id: 'imageTitle', component: 'Text', text: '### 图像与场景' },
  { id: 'showcaseImage', component: 'Image', url: '/static/showcase-cover.png', description: 'A2UI 抽象星环插画', fit: 'cover', variant: 'header' },
  { id: 'imageCaption', component: 'Text', text: 'Image 组件 · 自适应圆角与裁切 · 加载失败自动兜底', variant: 'caption' },

  { id: 'mediaCard', component: 'Card', child: 'mediaCol' },
  { id: 'mediaCol', component: 'Column', children: ['mediaTitle', 'mediaVideo', 'mediaVideoCaption', 'mediaAudio', 'mediaDivider', 'mediaCaption'] },
  { id: 'mediaTitle', component: 'Text', text: '### 媒体与分隔' },
  { id: 'mediaVideo', component: 'Video', url: '/static/a2ui-showcase.mp4', posterUrl: '/static/a2ui-showcase-poster.png' },
  { id: 'mediaVideoCaption', component: 'Text', text: 'Video 组件 · 本地 MP4 演示视频 + 海报封面', variant: 'caption' },
  { id: 'mediaAudio', component: 'AudioPlayer', url: '/static/a2ui-tone.mp3', description: 'A2UI 演示音频 · 1 秒提示音' },
  { id: 'mediaDivider', component: 'Divider', axis: 'horizontal' },
  { id: 'mediaCaption', component: 'Text', text: 'AudioPlayer 与 Divider · 本地静态媒体，无需远程域名', variant: 'caption' },

  { id: 'catalogMatrixCard', component: 'Card', child: 'catalogMatrixCol' },
  { id: 'catalogMatrixCol', component: 'Column', children: ['catalogMatrixTitle', 'catalogMatrixList', 'catalogMatrixCaption'] },
  { id: 'catalogMatrixTitle', component: 'Text', text: '### 全部 18 个 Basic Catalog 组件' },
  { id: 'catalogMatrixList', component: 'Text', text: '**Text** · **Image** · **Icon** · **Video** · **AudioPlayer** · **Row** · **Column** · **List** · **Card** · **Tabs** · **Modal** · **Divider** · **Button** · **TextField** · **CheckBox** · **ChoicePicker** · **Slider** · **DateTimeInput**' },
  { id: 'catalogMatrixCaption', component: 'Text', text: '本页静态展示全部 18 个组件；顶部「真实大模型」面板可让模型实时生成新的 A2UI 界面。', variant: 'caption' },

  { id: 'interactiveCard', component: 'Card', child: 'interactiveCol' },
  { id: 'interactiveCol', component: 'Column', children: ['interactiveTitle', 'profileName', 'profileInterests', 'profileBudget', 'profileAgree', 'profileHint'] },
  { id: 'interactiveTitle', component: 'Text', text: '### 输入与选择' },
  { id: 'profileName', component: 'TextField', label: '你的昵称', placeholder: '输入昵称，体验本地双向绑定', value: path('/profile/name') },
  {
    id: 'profileInterests',
    component: 'ChoicePicker',
    label: '感兴趣的方向',
    variant: 'multipleSelection',
    displayStyle: 'chips',
    filterable: true,
    options: [
      { label: '界面设计', value: 'design' },
      { label: '前端工程', value: 'engineering' },
      { label: '智能体', value: 'agent' },
      { label: '品牌视觉', value: 'brand' }
    ],
    value: path('/profile/interests')
  },
  { id: 'profileBudget', component: 'Slider', label: '体验预算（元）', min: 0, max: 5000, steps: 10, value: path('/profile/budget') },
  { id: 'profileAgree', component: 'CheckBox', label: '希望收到主题 Token 更新提示', value: path('/profile/agree') },
  { id: 'profileHint', component: 'Text', text: '所有输入仅更新本地数据模型，不会触发网络请求。', variant: 'caption' },

  { id: 'buttonCard', component: 'Card', child: 'buttonCol' },
  { id: 'buttonCol', component: 'Column', children: ['buttonTitle', 'buttonRow', 'learnMoreBtn'] },
  { id: 'buttonTitle', component: 'Text', text: '### 动作与反馈' },
  { id: 'buttonRow', component: 'Row', children: ['defaultDemoBtn', 'primaryDemoBtn'], align: 'center' },
  {
    id: 'defaultDemoBtn',
    component: 'Button',
    child: 'defaultDemoLabel',
    variant: 'default',
    weight: 1,
    action: { event: { name: 'demo_notify', context: { message: '默认按钮已触发 A2UI action。' } } }
  },
  { id: 'defaultDemoLabel', component: 'Text', text: '默认按钮' },
  {
    id: 'primaryDemoBtn',
    component: 'Button',
    child: 'primaryDemoLabel',
    variant: 'primary',
    weight: 1,
    action: { event: { name: 'demo_notify', context: { message: '主要按钮已触发 A2UI action，状态已回写。' } } }
  },
  { id: 'primaryDemoLabel', component: 'Text', text: '主要按钮' },
  {
    id: 'learnMoreBtn',
    component: 'Button',
    child: 'learnMoreLabel',
    variant: 'borderless',
    action: { event: { name: 'demo_notify', context: { message: '文字按钮同样遵循 A2UI 动作协议。' } } }
  },
  { id: 'learnMoreLabel', component: 'Text', text: '了解更多 · Borderless' },

  // --------------------------------------------------------------------------
  // Tab 3: validated booking form
  // --------------------------------------------------------------------------
  { id: 'formTab', component: 'Column', children: ['bookingCard', 'privacyNote'] },
  { id: 'bookingCard', component: 'Card', child: 'bookingCol' },
  {
    id: 'bookingCol',
    component: 'Column',
    children: [
      'bookingTitle',
      'bookingSubtitle',
      'bookingName',
      'bookingEmail',
      'bookingPlan',
      'bookingDateTime',
      'bookingAddons',
      'bookingBudget',
      'bookingAgree',
      'bookingActions',
      'bookingStatus'
    ]
  },
  { id: 'bookingTitle', component: 'Text', text: '## 预约一次沉浸体验' },
  { id: 'bookingSubtitle', component: 'Text', text: '填写信息，校验通过后提交按钮自动解锁；模拟 Agent 会更新预约状态。', variant: 'caption' },
  {
    id: 'bookingName',
    component: 'TextField',
    label: '姓名',
    placeholder: '请输入姓名',
    value: path('/booking/name'),
    '@checks': [required('/booking/name', '请填写姓名')]
  },
  {
    id: 'bookingEmail',
    component: 'TextField',
    label: '邮箱',
    placeholder: 'name@example.com',
    value: path('/booking/email'),
    '@checks': [required('/booking/email', '请填写邮箱'), email('/booking/email', '邮箱格式似乎不正确')]
  },
  {
    id: 'bookingPlan',
    component: 'ChoicePicker',
    label: '体验方案',
    variant: 'mutuallyExclusive',
    displayStyle: 'chips',
    options: [
      { label: '标准体验', value: 'standard' },
      { label: '深度体验', value: 'deep' }
    ],
    value: path('/booking/plan'),
    '@checks': [required('/booking/plan', '请选择体验方案')]
  },
  {
    id: 'bookingDateTime',
    component: 'DateTimeInput',
    label: '到访日期与时间',
    enableDate: true,
    enableTime: true,
    value: path('/booking/dateTime'),
    '@checks': [required('/booking/dateTime', '请选择到访日期与时间')]
  },
  {
    id: 'bookingAddons',
    component: 'ChoicePicker',
    label: '可选附加',
    variant: 'multipleSelection',
    displayStyle: 'checkbox',
    options: [
      { label: '窗边座位', value: 'window' },
      { label: '摄影记录', value: 'photo' },
      { label: '茶歇升级', value: 'tea' }
    ],
    value: path('/booking/addons')
  },
  { id: 'bookingBudget', component: 'Slider', label: '预算（元）', min: 500, max: 5000, steps: 18, value: path('/booking/budget') },
  {
    id: 'bookingAgree',
    component: 'CheckBox',
    label: '我同意使用以上信息预留体验名额',
    value: path('/booking/agree'),
    '@checks': [truthy('/booking/agree', '请先同意预约说明')]
  },
  { id: 'bookingActions', component: 'Row', children: ['bookingSubmit', 'bookingReset'], align: 'center' },
  {
    id: 'bookingSubmit',
    component: 'Button',
    child: 'bookingSubmitLabel',
    variant: 'primary',
    weight: 1,
    action: {
      event: {
        name: 'submit_booking',
        context: {
          name: path('/booking/name'),
          email: path('/booking/email'),
          plan: path('/booking/plan'),
          dateTime: path('/booking/dateTime'),
          addons: path('/booking/addons'),
          budget: path('/booking/budget')
        }
      }
    },
    '@checks': [
      required('/booking/name', '请填写姓名'),
      required('/booking/email', '请填写邮箱'),
      email('/booking/email', '邮箱格式不正确'),
      required('/booking/dateTime', '请选择到访日期与时间'),
      truthy('/booking/agree', '请先同意预约说明')
    ]
  },
  { id: 'bookingSubmitLabel', component: 'Text', text: '提交预约' },
  {
    id: 'bookingReset',
    component: 'Button',
    child: 'bookingResetLabel',
    variant: 'default',
    weight: 1,
    action: { event: { name: 'reset_booking' } }
  },
  { id: 'bookingResetLabel', component: 'Text', text: '重置表单' },
  { id: 'bookingStatus', component: 'Text', text: path('/booking/status'), variant: 'caption' },
  { id: 'privacyNote', component: 'Text', text: '静态展示与表单交互仅在本地数据模型运行；顶部「真实大模型」面板会按需调用网络生成 A2UI 消息。', variant: 'caption' }
]

export function createShowcaseMessages() {
  return [
    {
      version: '1.0',
      createSurface: {
        surfaceId: 'showcase',
        catalogId: BASIC_CATALOG_ID,
        components: SHOWCASE_COMPONENTS,
        dataModel: INITIAL_DEMO_MODEL
      }
    }
  ]
}
