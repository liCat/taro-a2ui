/**
 * Built-in UI copy for @keliyxyz/taro-app-a2ui components.
 * Components never hard-code user-facing strings; a2ui-surface provides the
 * dictionary derived from session.locale (zh-CN default, en-US supported).
 */

export const SUPPORTED_LOCALES = ['zh-CN', 'en-US']

const ZH_CN = {
  surfaceEmptyTitle: '正在等待界面数据',
  surfaceEmptyDescription: '通过 A2UI createSurface 与 updateComponents 消息填充',
  unsupportedComponentTitle: '不支持的组件：',
  unsupportedComponentDescription: '该 A2UI 组件尚未在 @keliyxyz/taro-app-a2ui 中实现。',
  checkboxAria: '复选框',
  textFieldDefaultError: '请检查输入内容',
  textFieldAria: '文本输入',
  dateTimeAria: '日期时间选择',
  selectDate: '选择日期',
  selectTime: '选择时间',
  dateTimeDisabled: '未启用日期或时间选择',
  modalAria: '弹窗内容',
  modalClose: '关闭弹窗',
  sliderAria: '滑块',
  videoAria: '视频播放器',
  videoLoadFailed: '视频加载失败',
  videoNoSource: '暂无视频地址',
  imageAria: '图片',
  imageLoadFailed: '图片加载失败',
  imageNoSource: '暂无图片',
  choiceAria: '选项',
  choiceSearchPlaceholder: '搜索选项',
  choiceEmpty: '没有匹配的选项',
  audioAria: '音频播放器',
  audioLoadFailed: '加载失败',
  audioNoSource: '暂无音频',
  audioTapToPlay: '点击播放',
  audioPause: '暂停音频',
  audioPlay: '播放音频',
  audioContent: '音频内容'
}

const EN_US = {
  surfaceEmptyTitle: 'Waiting for UI data',
  surfaceEmptyDescription: 'Populate it with A2UI createSurface and updateComponents messages',
  unsupportedComponentTitle: 'Unsupported component: ',
  unsupportedComponentDescription: 'This A2UI component is not implemented by @keliyxyz/taro-app-a2ui yet.',
  checkboxAria: 'Checkbox',
  textFieldDefaultError: 'Please check the input',
  textFieldAria: 'Text input',
  dateTimeAria: 'Date and time picker',
  selectDate: 'Select date',
  selectTime: 'Select time',
  dateTimeDisabled: 'Date and time selection is disabled',
  modalAria: 'Dialog content',
  modalClose: 'Close dialog',
  sliderAria: 'Slider',
  videoAria: 'Video player',
  videoLoadFailed: 'Video failed to load',
  videoNoSource: 'No video source',
  imageAria: 'Image',
  imageLoadFailed: 'Image failed to load',
  imageNoSource: 'No image',
  choiceAria: 'Options',
  choiceSearchPlaceholder: 'Search options',
  choiceEmpty: 'No matching options',
  audioAria: 'Audio player',
  audioLoadFailed: 'Failed to load',
  audioNoSource: 'No audio',
  audioTapToPlay: 'Tap to play',
  audioPause: 'Pause audio',
  audioPlay: 'Play audio',
  audioContent: 'Audio content'
}

export const MESSAGES = {
  'zh-CN': ZH_CN,
  'en-US': EN_US
}

export function normalizeLocale(locale) {
  const value = String(locale || '').trim().toLowerCase()
  return value.startsWith('en') ? 'en-US' : 'zh-CN'
}

export function createMessages(locale) {
  const code = normalizeLocale(locale)
  return { ...ZH_CN, ...MESSAGES[code], locale: code }
}

export const DEFAULT_MESSAGES = createMessages('zh-CN')
