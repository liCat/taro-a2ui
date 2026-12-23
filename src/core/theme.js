/**
 * Theme tokens for @keliyxyz/taro-app-a2ui. Adapted from @licat/uni-app-a2ui (MIT).
 *
 * Every visual value used by the component library is derived from these tokens.
 * Hosts pass a partial theme to <A2uiSurface theme={...}> / <A2uiRenderer>
 * or call createTheme() directly. Components never accept arbitrary CSS from an
 * A2UI agent message.
 *
 * Tokens use Taro design units (750 design width). The runtime converts these
 * px design values to the current Taro target through pxTransform().
 */

export const DEFAULT_THEME = {
  color: {
    primary: '#2563eb',
    primaryStrong: '#1d4ed8',
    primarySoft: '#eaf1ff',
    onPrimary: '#ffffff',
    background: '#f3f6fb',
    surface: '#ffffff',
    surfaceMuted: '#f8fafc',
    surfaceStrong: '#eef2f7',
    text: '#0f172a',
    textSecondary: '#475569',
    textMuted: '#94a3b8',
    border: '#e2e8f0',
    borderStrong: '#cbd5e1',
    success: '#0f9f6e',
    successSoft: '#e7f8f2',
    warning: '#d97706',
    warningSoft: '#fff7e8',
    danger: '#dc2626',
    dangerSoft: '#fef2f2',
    overlay: 'rgba(15, 23, 42, 0.48)',
    shadow: 'rgba(15, 23, 42, 0.08)',
    shadowStrong: 'rgba(15, 23, 42, 0.16)'
  },
  typography: {
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Helvetica Neue", Arial, sans-serif',
    monoFamily: '"SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace',
    sizeXs: '22px',
    sizeSm: '24px',
    sizeMd: '28px',
    sizeLg: '32px',
    sizeXl: '38px',
    size2xl: '46px',
    size3xl: '56px',
    lineTight: '1.22',
    lineNormal: '1.55',
    lineRelaxed: '1.75',
    weightRegular: '400',
    weightMedium: '500',
    weightSemibold: '600',
    weightBold: '700'
  },
  radius: {
    xs: '8px',
    sm: '14px',
    md: '20px',
    lg: '28px',
    xl: '36px',
    pill: '999px',
    full: '50%'
  },
  spacing: {
    xxs: '6px',
    xs: '10px',
    sm: '14px',
    md: '20px',
    lg: '28px',
    xl: '36px',
    xxl: '48px',
    section: '64px'
  },
  size: {
    controlSm: '68px',
    controlMd: '88px',
    controlLg: '100px',
    tabBar: '76px',
    avatar: '72px',
    iconSm: '32px',
    iconMd: '40px',
    iconLg: '52px',
    hero: '340px'
  },
  shadow: {
    card: '0 16px 44px rgba(15, 23, 42, 0.07)',
    floating: '0 24px 64px rgba(15, 23, 42, 0.14)',
    button: '0 12px 30px rgba(37, 99, 235, 0.24)',
    inset: 'inset 0 1px 0 rgba(255, 255, 255, 0.55)'
  },
  motion: {
    fast: '160ms',
    normal: '240ms',
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
  }
}

export const PRESET_THEMES = {
  aurora: {},
  jade: {
    color: {
      primary: '#0f766e',
      primaryStrong: '#115e59',
      primarySoft: '#e3f5f1',
      onPrimary: '#ffffff',
      background: '#f1f7f4',
      surface: '#ffffff',
      surfaceMuted: '#f5faf8',
      surfaceStrong: '#e8f2ee',
      text: '#102a2a',
      textSecondary: '#456361',
      textMuted: '#8aa5a0',
      border: '#dceae5',
      borderStrong: '#bfd6cf',
      success: '#0f9f6e',
      successSoft: '#e6f8f0',
      warning: '#b7791f',
      warningSoft: '#fff8e7',
      danger: '#d14343',
      dangerSoft: '#fdf0f0',
      shadow: 'rgba(16, 42, 42, 0.08)',
      shadowStrong: 'rgba(16, 42, 42, 0.16)'
    },
    shadow: {
      card: '0 16px 44px rgba(16, 42, 42, 0.07)',
      floating: '0 24px 64px rgba(16, 42, 42, 0.14)',
      button: '0 12px 30px rgba(15, 118, 110, 0.24)'
    }
  },
  midnight: {
    color: {
      primary: '#8aa7ff',
      primaryStrong: '#6f8fff',
      primarySoft: '#1c2a4b',
      onPrimary: '#0a1020',
      background: '#0a1120',
      surface: '#121c30',
      surfaceMuted: '#162238',
      surfaceStrong: '#1e2d48',
      text: '#f2f6ff',
      textSecondary: '#b8c4dc',
      textMuted: '#7d8caa',
      border: '#243451',
      borderStrong: '#34486b',
      success: '#57d6a4',
      successSoft: '#13372f',
      warning: '#f0b35a',
      warningSoft: '#3a2d1c',
      danger: '#ff7b7b',
      dangerSoft: '#3d2028',
      overlay: 'rgba(2, 6, 18, 0.68)',
      shadow: 'rgba(0, 0, 0, 0.22)',
      shadowStrong: 'rgba(0, 0, 0, 0.4)'
    },
    shadow: {
      card: '0 18px 48px rgba(0, 0, 0, 0.24)',
      floating: '0 28px 70px rgba(0, 0, 0, 0.42)',
      button: '0 12px 32px rgba(111, 143, 255, 0.22)',
      inset: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)'
    }
  }
}

function isPlainObject(value) {
  return Object.prototype.toString.call(value) === '[object Object]'
}

export function deepMerge(base, patch) {
  if (!isPlainObject(base) || !isPlainObject(patch)) {
    return patch === undefined ? base : patch
  }
  const result = { ...base }
  Object.keys(patch).forEach((key) => {
    const next = patch[key]
    if (next === undefined) return
    result[key] = isPlainObject(next) && isPlainObject(base[key]) ? deepMerge(base[key], next) : next
  })
  return result
}

/**
 * Accepts a preset name, a partial tokens object or a complete theme.
 */
export function createTheme(input = {}) {
  if (input && input.__a2uiTheme) return input
  let patch = input
  if (typeof input === 'string') {
    patch = PRESET_THEMES[input] || {}
  } else if (input && typeof input.key === 'string') {
    patch = deepMerge(PRESET_THEMES[input.key] || {}, input.overrides || {})
  }
  if (input && input.tokens && isPlainObject(input.tokens)) {
    patch = deepMerge(patch || {}, input.tokens)
  }
  const theme = deepMerge(DEFAULT_THEME, patch || {})
  Object.defineProperty(theme, '__a2uiTheme', { value: true, enumerable: false })
  return theme
}

function toKebab(value) {
  return String(value).replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`)
}

/**
 * Flattens nested theme tokens into CSS custom properties.
 * Example: theme.color.primary -> --a2ui-color-primary
 */
export function themeToCssVars(input = {}) {
  const theme = createTheme(input)
  const vars = {}
  const walk = (value, path) => {
    if (isPlainObject(value)) {
      Object.keys(value).forEach((key) => walk(value[key], path.concat(toKebab(key))))
      return
    }
    if (value === undefined || value === null) return
    vars[`--a2ui-${path.join('-')}`] = String(value)
  }
  walk(theme, [])
  // Friendly aliases used by component CSS and host applications.
  Object.keys(theme.typography || {}).forEach((key) => {
    const suffix = toKebab(key.replace(/^(size|weight)/, '')).replace(/^-/, '')
    if (key.startsWith('size')) {
      vars[`--a2ui-font-size-${suffix}`] = String(theme.typography[key])
    } else if (key.startsWith('weight')) {
      vars[`--a2ui-font-weight-${suffix}`] = String(theme.typography[key])
    }
  })
  return vars
}

export function themeToStyle(input = {}) {
  return themeToCssVars(input)
}

export function withTheme(input, patch) {
  return createTheme(deepMerge(createTheme(input), patch || {}))
}
