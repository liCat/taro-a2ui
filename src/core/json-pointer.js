/**
 * Minimal RFC 6901 JSON Pointer helpers used by the A2UI surface store.
 * Writes are guarded against prototype-polluting keys.
 */

const UNSAFE_KEYS = new Set(['__proto__', 'prototype', 'constructor'])

export function isPlainObject(value) {
  return Object.prototype.toString.call(value) === '[object Object]'
}

export function isObjectLike(value) {
  return value !== null && typeof value === 'object'
}

export function isUnsafeKey(key) {
  return UNSAFE_KEYS.has(String(key))
}

export function cloneJson(value) {
  if (value === undefined) return undefined
  if (value === null || typeof value !== 'object') return value
  return JSON.parse(JSON.stringify(value))
}

export function normalizePointer(pointer = '/') {
  let value = String(pointer == null || pointer === '' ? '/' : pointer)
  if (value.charAt(0) !== '/') value = `/${value}`
  value = value.replace(/\/+/g, '/')
  if (value.length > 1 && value.charAt(value.length - 1) === '/') {
    value = value.slice(0, -1)
  }
  return value || '/'
}

export function parsePointer(pointer = '') {
  if (pointer == null || pointer === '' || pointer === '/') return []
  const normalized = String(pointer)
  const raw = normalized.charAt(0) === '/' ? normalized.slice(1) : normalized
  if (!raw) return []
  return raw.split('/').map((token) => {
    const decoded = token.replace(/~1/g, '/').replace(/~0/g, '~')
    return decoded
  })
}

export function joinPointer(base, segment) {
  const left = normalizePointer(base || '/')
  const right = String(segment).replace(/~/g, '~0').replace(/\//g, '~1')
  if (left === '/') return `/${right}`
  return `${left}/${right}`
}

export function getByPointer(root, pointer = '/') {
  const tokens = parsePointer(pointer)
  let current = root
  for (let i = 0; i < tokens.length; i += 1) {
    if (current === null || current === undefined) return undefined
    const key = tokens[i]
    if (isUnsafeKey(key)) return undefined
    if (Array.isArray(current)) {
      if (!/^\d+$/.test(key)) return undefined
      current = current[Number(key)]
    } else if (typeof current === 'object') {
      if (!Object.prototype.hasOwnProperty.call(current, key)) return undefined
      current = current[key]
    } else {
      return undefined
    }
  }
  return current
}

/**
 * Upsert a JSON Pointer value with A2UI v1.0 semantics:
 * - path omitted or "/" replaces the root;
 * - value === null deletes the target key;
 * - missing intermediate containers are created.
 * Returns the (possibly replaced) root.
 */
export function setByPointer(root, pointer, value) {
  const tokens = parsePointer(pointer == null ? '/' : pointer)
  if (!tokens.length) {
    return value === null ? null : cloneJson(value)
  }
  if (!isObjectLike(root)) {
    root = /^\d+$/.test(tokens[1] || '') ? [] : {}
  }
  let current = root
  for (let i = 0; i < tokens.length - 1; i += 1) {
    const key = tokens[i]
    if (isUnsafeKey(key)) throw new Error(`Unsafe JSON Pointer token: ${key}`)
    const nextKey = tokens[i + 1]
    let next = Array.isArray(current)
      ? /^\d+$/.test(key)
        ? current[Number(key)]
        : undefined
      : current[key]
    if (!isObjectLike(next)) {
      next = /^\d+$/.test(nextKey) ? [] : {}
      if (Array.isArray(current)) {
        if (!/^\d+$/.test(key)) throw new Error(`Invalid array index: ${key}`)
        current[Number(key)] = next
      } else {
        current[key] = next
      }
    }
    current = next
  }
  const last = tokens[tokens.length - 1]
  if (isUnsafeKey(last)) throw new Error(`Unsafe JSON Pointer token: ${last}`)
  if (value === null) {
    if (Array.isArray(current)) {
      if (/^\d+$/.test(last)) current.splice(Number(last), 1)
    } else {
      delete current[last]
    }
    return root
  }
  if (Array.isArray(current)) {
    if (!/^\d+$/.test(last)) throw new Error(`Invalid array index: ${last}`)
    current[Number(last)] = cloneJson(value)
  } else {
    current[last] = cloneJson(value)
  }
  return root
}

export function removeByPointer(root, pointer = '/') {
  if (normalizePointer(pointer) === '/') return null
  return setByPointer(root, pointer, null)
}
