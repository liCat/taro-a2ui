/**
 * A2UI v1.0 Basic Catalog functions and the small, non-eval expression
 * interpreter used by formatString. Nothing in this file uses eval/new Function,
 * so it can run in WeChat/Alipay mini program JS engines.
 */

export function coerceString(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  try {
    return JSON.stringify(value)
  } catch (error) {
    return String(value)
  }
}

export function coerceNumber(value, fallback = 0) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : fallback
  }
  return fallback
}

export function coerceBoolean(value) {
  if (typeof value === 'boolean') return value
  if (value && typeof value === 'object' && typeof value.valid === 'boolean') return value.valid
  if (typeof value === 'string') return value.toLowerCase() === 'true'
  if (typeof value === 'number') return value !== 0
  return false
}

export function coerceStringList(value) {
  if (!Array.isArray(value)) return []
  return value.map((item) => coerceString(item))
}

export function normalizeValidationResult(value) {
  if (value && typeof value === 'object' && typeof value.valid === 'boolean') {
    return value
  }
  return { valid: Boolean(value) }
}

function findClosingBrace(text, start) {
  // start points to the first character after `${`
  let depth = 1
  let quote = ''
  for (let i = start; i < text.length; i += 1) {
    const char = text[i]
    const prev = i > 0 ? text[i - 1] : ''
    if (quote) {
      if (char === quote && prev !== '\\') quote = ''
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      continue
    }
    if (char === '\\') {
      i += 1
      continue
    }
    if (char === '$' && text[i + 1] === '{') {
      depth += 1
      i += 1
      continue
    }
    if (char === '}') {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return -1
}

function splitTopLevel(text, delimiter) {
  const parts = []
  let current = ''
  let quote = ''
  let paren = 0
  let bracket = 0
  let brace = 0
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    const prev = i > 0 ? text[i - 1] : ''
    if (quote) {
      current += char
      if (char === quote && prev !== '\\') quote = ''
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      current += char
      continue
    }
    if (char === '(') paren += 1
    else if (char === ')') paren = Math.max(0, paren - 1)
    else if (char === '[') bracket += 1
    else if (char === ']') bracket = Math.max(0, bracket - 1)
    else if (char === '{' && prev === '$') brace += 1
    else if (char === '}' && brace > 0) brace -= 1
    if (char === delimiter && paren === 0 && bracket === 0 && brace === 0) {
      parts.push(current)
      current = ''
      continue
    }
    current += char
  }
  if (current.trim() !== '' || parts.length) parts.push(current)
  return parts
}

function findTopLevelColon(text) {
  let quote = ''
  let paren = 0
  let brace = 0
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    const prev = i > 0 ? text[i - 1] : ''
    if (quote) {
      if (char === quote && prev !== '\\') quote = ''
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      continue
    }
    if (char === '(') paren += 1
    else if (char === ')') paren = Math.max(0, paren - 1)
    else if (char === '{' && prev === '$') brace += 1
    else if (char === '}' && brace > 0) brace -= 1
    if (char === ':' && paren === 0 && brace === 0) return i
  }
  return -1
}

function parseLiteral(raw) {
  const value = raw.trim()
  if (
    (value.charAt(0) === "'" && value.charAt(value.length - 1) === "'") ||
    (value.charAt(0) === '"' && value.charAt(value.length - 1) === '"')
  ) {
    return { literal: value.slice(1, -1).replace(/\\(['"\\])/g, '$1') }
  }
  if (value === 'true') return { literal: true }
  if (value === 'false') return { literal: false }
  if (value === 'null') return { literal: null }
  if (/^-?\d+(\.\d+)?$/.test(value)) return { literal: Number(value) }
  return { expression: value }
}

function parseCallExpression(text) {
  const trimmed = text.trim()
  if (!trimmed.endsWith(')')) return null
  const open = trimmed.indexOf('(')
  if (open <= 0) return null
  const name = trimmed.slice(0, open).trim()
  if (!/^[@A-Za-z_][\w@.-]*$/.test(name)) return null
  const inner = trimmed.slice(open + 1, -1)
  const args = {}
  if (inner.trim()) {
    const parts = splitTopLevel(inner, ',')
    let position = 0
    parts.forEach((part) => {
      const colon = findTopLevelColon(part)
      if (colon > 0 && /^[A-Za-z_][\w-]*$/.test(part.slice(0, colon).trim())) {
        const key = part.slice(0, colon).trim()
        args[key] = parseLiteral(part.slice(colon + 1))
      } else {
        args[`$${position}`] = parseLiteral(part)
        position += 1
      }
    })
  }
  return { name, args }
}

function evaluateArgValue(token, ctx) {
  if (!token) return undefined
  if (Object.prototype.hasOwnProperty.call(token, 'literal')) return token.literal
  return evaluateExpression(token.expression, ctx)
}

export function evaluateExpression(expression, ctx) {
  const text = String(expression == null ? '' : expression).trim()
  if (!text) return ''
  // `${...}` nested explicitly inside an argument expression.
  if (text.startsWith('${') && findClosingBrace(text, 2) === text.length - 1) {
    return evaluateExpression(text.slice(2, -1), ctx)
  }
  const call = parseCallExpression(text)
  if (call) {
    const resolvedArgs = {}
    const positional = []
    Object.keys(call.args).forEach((key) => {
      const value = evaluateArgValue(call.args[key], ctx)
      if (key.charAt(0) === '$') positional.push(value)
      else resolvedArgs[key] = value
    })
    if (positional.length) resolvedArgs.$args = positional
    return ctx.callFunction(call.name, resolvedArgs, { raw: text })
  }
  const value = ctx.resolvePath(text)
  return value
}

/**
 * Evaluates a formatString template such as:
 *   "Hello ${/user/name}, total ${formatCurrency(value:${/total}, currency:'CNY')}"
 */
export function evaluateTemplate(template, ctx) {
  const text = String(template == null ? '' : template)
  if (text.indexOf('${') === -1) return text
  let output = ''
  let cursor = 0
  while (cursor < text.length) {
    const start = text.indexOf('${', cursor)
    if (start === -1) {
      output += text.slice(cursor)
      break
    }
    // Escaped literal: \${ -> ${
    if (start > 0 && text[start - 1] === '\\') {
      output += text.slice(cursor, start - 1) + '${'
      cursor = start + 2
      continue
    }
    output += text.slice(cursor, start)
    const end = findClosingBrace(text, start + 2)
    if (end === -1) {
      output += text.slice(start)
      break
    }
    const expression = text.slice(start + 2, end)
    const value = evaluateExpression(expression, ctx)
    output += coerceString(value)
    cursor = end + 1
  }
  return output
}

const CURRENCY_SYMBOLS = {
  CNY: '¥',
  RMB: '¥',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  HKD: 'HK$',
  KRW: '₩',
  AUD: 'A$',
  CAD: 'C$',
  SGD: 'S$'
}

const ZERO_DECIMAL_CURRENCIES = new Set(['JPY', 'KRW', 'VND', 'CLP'])
const THREE_DECIMAL_CURRENCIES = new Set(['KWD', 'BHD', 'OMR', 'JOD'])

function formatWithIntlNumber(value, options) {
  try {
    if (typeof Intl !== 'undefined' && Intl.NumberFormat) {
      return new Intl.NumberFormat(options.locale || 'zh-CN', options.intl || {}).format(value)
    }
  } catch (error) {
    // fall through to deterministic formatter
  }
  return null
}

function formatDecimalFallback(value, decimals, grouping) {
  const safeDecimals = Math.max(0, Math.min(20, decimals))
  const fixed = Number(value).toFixed(safeDecimals)
  if (!grouping) return fixed
  const parts = fixed.split('.')
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return parts.join('.')
}

function formatDateValue(value, format, locale) {
  let date
  if (value instanceof Date) date = value
  else if (typeof value === 'number') date = new Date(value)
  else if (typeof value === 'string' && value.trim()) {
    const raw = value.trim()
    // Treat plain yyyy-MM-dd as local calendar dates, matching native pickers.
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
    const timeOnly = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(raw)
    if (dateOnly) date = new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    else if (timeOnly) {
      date = new Date(1970, 0, 1, Number(timeOnly[1]), Number(timeOnly[2]), Number(timeOnly[3] || 0))
    } else date = new Date(raw)
  } else date = new Date(NaN)
  if (!date || Number.isNaN(date.getTime())) return ''
  const pad = (num, size = 2) => String(num).padStart(size, '0')
  const isZh = String(locale || '').toLowerCase().startsWith('zh')
  const months = isZh
    ? ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月']
    : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  const monthsShort = isZh
    ? ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
    : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const days = isZh
    ? ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
    : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const daysShort = isZh
    ? ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
    : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const year = date.getFullYear()
  const month = date.getMonth()
  const day = date.getDate()
  const weekDay = date.getDay()
  const hour24 = date.getHours()
  const hour12 = hour24 % 12 || 12
  const tokens = [
    ['yyyy', pad(year, 4)],
    ['yy', pad(year % 100)],
    ['MMMM', months[month]],
    ['MMM', monthsShort[month]],
    ['MM', pad(month + 1)],
    ['M', String(month + 1)],
    ['EEEE', days[weekDay]],
    ['EEE', daysShort[weekDay]],
    ['E', daysShort[weekDay]],
    ['dd', pad(day)],
    ['d', String(day)],
    ['HH', pad(hour24)],
    ['H', String(hour24)],
    ['hh', pad(hour12)],
    ['h', String(hour12)],
    ['mm', pad(date.getMinutes())],
    ['ss', pad(date.getSeconds())],
    ['a', hour24 < 12 ? (isZh ? '上午' : 'AM') : isZh ? '下午' : 'PM']
  ]
  let output = ''
  let cursor = 0
  const pattern = String(format || 'yyyy-MM-dd')
  while (cursor < pattern.length) {
    if (pattern[cursor] === "'") {
      const end = pattern.indexOf("'", cursor + 1)
      if (end === -1) {
        cursor += 1
        continue
      }
      output += pattern.slice(cursor + 1, end)
      cursor = end + 1
      continue
    }
    let matched = false
    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i][0]
      if (pattern.startsWith(token, cursor)) {
        output += tokens[i][1]
        cursor += token.length
        matched = true
        break
      }
    }
    if (!matched) {
      output += pattern[cursor]
      cursor += 1
    }
  }
  return output
}

export function createBasicFunctions(options = {}) {
  const defaultLocale = options.locale || 'zh-CN'

  const functions = {
    required(args = {}) {
      const value = args.value
      const valid = !(
        value === null ||
        value === undefined ||
        value === '' ||
        (Array.isArray(value) && value.length === 0)
      )
      return valid ? { valid: true } : { valid: false, code: 'REQUIRED', message: '请填写此项' }
    },
    regex(args = {}) {
      const pattern = String(args.pattern == null ? '' : args.pattern)
      const value = coerceString(args.value)
      if (Array.from(pattern).length > 256) throw new Error('regex pattern exceeds 256 code points')
      if (Array.from(value).length > 4096) return { valid: false, message: '内容过长' }
      // Keep untrusted expressions away from common catastrophic-backtracking shapes.
      if (/\([^)]*[+*][^)]*\)[+*{]/.test(pattern) || /(?:\[\^?[^\]]+\][+*]){2,}/.test(pattern)) {
        throw new Error('Unsafe regular expression pattern')
      }
      let regex
      try {
        regex = new RegExp(pattern, 'u')
      } catch (error) {
        throw new Error('Invalid regular expression pattern')
      }
      const valid = regex.test(value)
      return valid ? { valid: true } : { valid: false, code: 'REGEX', message: '格式不正确' }
    },
    length(args = {}) {
      const value = args.value
      const length = typeof value === 'string' ? Array.from(value).length : Array.isArray(value) ? value.length : 0
      const min = args.min === undefined || args.min === null ? null : Number(args.min)
      const max = args.max === undefined || args.max === null ? null : Number(args.max)
      const valid = (min === null || length >= min) && (max === null || length <= max)
      return valid ? { valid: true } : { valid: false, code: 'LENGTH', message: '长度不符合要求' }
    },
    numeric(args = {}) {
      const raw = args.value
      const number = typeof raw === 'number' ? raw : Number(raw)
      const min = args.min === undefined || args.min === null ? null : Number(args.min)
      const max = args.max === undefined || args.max === null ? null : Number(args.max)
      const valid =
        raw !== '' && raw !== null && raw !== undefined && Number.isFinite(number) &&
        (min === null || number >= min) &&
        (max === null || number <= max)
      return valid ? { valid: true } : { valid: false, code: 'NUMERIC', message: '数值不符合要求' }
    },
    email(args = {}) {
      const value = coerceString(args.value)
      const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
      return valid ? { valid: true } : { valid: false, code: 'EMAIL', message: '请输入有效的邮箱地址' }
    },
    formatString(args = {}, ctx = {}) {
      const value = args.value
      if (typeof value !== 'string') return coerceString(value)
      return evaluateTemplate(value, ctx)
    },
    formatNumber(args = {}) {
      const value = coerceNumber(args.value, NaN)
      if (!Number.isFinite(value)) return ''
      const decimals =
        args.decimals === undefined || args.decimals === null
          ? 0
          : Math.max(0, Math.min(20, Math.floor(coerceNumber(args.decimals, 0))))
      const grouping = args.grouping === undefined ? true : coerceBoolean(args.grouping)
      const locale = args.locale || defaultLocale
      const intl = formatWithIntlNumber(value, {
        locale,
        intl: { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: grouping }
      })
      return intl !== null ? intl : formatDecimalFallback(value, decimals, grouping)
    },
    formatCurrency(args = {}) {
      const value = coerceNumber(args.value, NaN)
      if (!Number.isFinite(value)) return ''
      const currency = String(args.currency || 'CNY').toUpperCase()
      const defaultDecimals = ZERO_DECIMAL_CURRENCIES.has(currency)
        ? 0
        : THREE_DECIMAL_CURRENCIES.has(currency)
          ? 3
          : 2
      const decimals =
        args.decimals === undefined || args.decimals === null
          ? defaultDecimals
          : Math.max(0, Math.min(20, Math.floor(coerceNumber(args.decimals, defaultDecimals))))
      const grouping = args.grouping === undefined ? true : coerceBoolean(args.grouping)
      const locale = args.locale || defaultLocale
      const intl = formatWithIntlNumber(value, {
        locale,
        intl: {
          style: 'currency',
          currency,
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
          useGrouping: grouping
        }
      })
      if (intl !== null) return intl
      const symbol = CURRENCY_SYMBOLS[currency] || `${currency} `
      const formatted = formatDecimalFallback(Math.abs(value), decimals, grouping)
      return `${value < 0 ? '-' : ''}${symbol}${formatted}`
    },
    formatDate(args = {}) {
      return formatDateValue(args.value, args.format, args.locale || defaultLocale)
    },
    pluralize(args = {}) {
      const value = coerceNumber(args.value, 0)
      const exactKey = value === 0 ? 'zero' : value === 1 ? 'one' : value === 2 ? 'two' : ''
      if (exactKey && args[exactKey] !== undefined) return coerceString(args[exactKey])
      let category = value === 1 ? 'one' : 'other'
      const locale = args.locale || defaultLocale
      try {
        if (typeof Intl !== 'undefined' && Intl.PluralRules) {
          category = new Intl.PluralRules(locale).select(value)
        }
      } catch (error) {
        // deterministic fallback above
      }
      if (args[category] !== undefined) return coerceString(args[category])
      return coerceString(args.other === undefined ? '' : args.other)
    },
    and(args = {}) {
      const values = Array.isArray(args.values) ? args.values : []
      return values.every((item) => coerceBoolean(item))
    },
    or(args = {}) {
      const values = Array.isArray(args.values) ? args.values : []
      return values.some((item) => coerceBoolean(item))
    },
    not(args = {}) {
      return !coerceBoolean(args.value)
    },
    openUrl(args = {}, ctx = {}) {
      if (ctx && typeof ctx.openUrl === 'function') {
        return ctx.openUrl(coerceString(args.url))
      }
      return null
    }
  }

  return functions
}
