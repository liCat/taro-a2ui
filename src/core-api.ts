/**
 * 带完整 TypeScript 类型的公共内核门面。
 * 实现来自 src/core（协议内核沿用 uni-app-a2ui 的 MIT 代码，仅做包名与 Taro 设计单位适配）。
 */
import * as sessionImpl from './core/session.js'
import * as themeImpl from './core/theme.js'
import * as iconsImpl from './core/icons.js'
import * as functionsImpl from './core/functions.js'
import * as markdownImpl from './core/markdown.js'
import * as i18nImpl from './core/i18n.js'
import * as pointerImpl from './core/json-pointer.js'
import type {
  A2uiFunction,
  A2uiMarkdownBlock,
  A2uiMessages,
  A2uiSession,
  A2uiSessionOptions,
  A2uiTheme,
  JsonValue,
  ThemeInput
} from './types.js'

export const A2UI_VERSION = sessionImpl.A2UI_VERSION as '1.0'
export const BASIC_CATALOG_ID = sessionImpl.BASIC_CATALOG_ID as string

export function createA2uiSession(options: A2uiSessionOptions = {}): A2uiSession {
  return (sessionImpl.createA2uiSession as any)(options)
}
export const createSession = createA2uiSession

export const DEFAULT_THEME = themeImpl.DEFAULT_THEME as A2uiTheme
export const PRESET_THEMES = themeImpl.PRESET_THEMES as Record<string, Partial<A2uiTheme>>

export function deepMerge<T extends Record<string, any>>(base: T, patch: Partial<T>): T {
  return (themeImpl.deepMerge as any)(base, patch)
}
export function createTheme(input: ThemeInput = {}): A2uiTheme {
  return (themeImpl.createTheme as any)(input)
}
export function themeToCssVars(input: ThemeInput = {}): Record<string, string> {
  return (themeImpl.themeToCssVars as any)(input)
}
export function themeToStyle(input: ThemeInput = {}): Record<string, string> {
  return (themeImpl.themeToStyle as any)(input)
}
export function withTheme(input: ThemeInput, patch: Partial<A2uiTheme>): A2uiTheme {
  return (themeImpl.withTheme as any)(input, patch)
}

export const ICON_ATTRIBUTION = iconsImpl.ICON_ATTRIBUTION as string
export const ICON_BODIES = iconsImpl.ICON_BODIES as Record<string, string>
export function buildIconDataUri(pathOrName: string): string {
  return (iconsImpl.buildIconDataUri as any)(pathOrName)
}
export function hasIcon(name: string): boolean {
  return (iconsImpl.hasIcon as any)(name)
}

export function coerceString(value: unknown): string {
  return (functionsImpl.coerceString as any)(value)
}
export function coerceNumber(value: unknown, fallback = 0): number {
  return (functionsImpl.coerceNumber as any)(value, fallback)
}
export function coerceBoolean(value: unknown): boolean {
  return (functionsImpl.coerceBoolean as any)(value)
}
export function coerceStringList(value: unknown): string[] {
  return (functionsImpl.coerceStringList as any)(value)
}
export function normalizeValidationResult(value: unknown): { valid: boolean; [key: string]: unknown } {
  return (functionsImpl.normalizeValidationResult as any)(value)
}
export function createBasicFunctions(options: { locale?: string } = {}): Record<string, A2uiFunction> {
  return (functionsImpl.createBasicFunctions as any)(options)
}
export function evaluateExpression(expression: string, ctx: any): unknown {
  return (functionsImpl.evaluateExpression as any)(expression, ctx)
}
export function evaluateTemplate(template: string, ctx: any): string {
  return (functionsImpl.evaluateTemplate as any)(template, ctx)
}

export function renderMarkdownBlocks(input: unknown, theme: A2uiTheme, variant = 'body'): A2uiMarkdownBlock[] {
  return (markdownImpl.renderMarkdownBlocks as any)(input, theme, variant)
}
export function markdownToPlainText(input: unknown): string {
  return (markdownImpl.markdownToPlainText as any)(input)
}

export const SUPPORTED_LOCALES = i18nImpl.SUPPORTED_LOCALES as readonly string[]
export const MESSAGES = i18nImpl.MESSAGES as unknown as Record<string, A2uiMessages>
export const DEFAULT_MESSAGES = i18nImpl.DEFAULT_MESSAGES as A2uiMessages
export function normalizeLocale(locale?: string): string {
  return (i18nImpl.normalizeLocale as any)(locale)
}
export function createMessages(locale?: string): A2uiMessages {
  return (i18nImpl.createMessages as any)(locale)
}

export function cloneJson<T>(value: T): T {
  return (pointerImpl.cloneJson as any)(value)
}
export function parsePointer(pointer?: string): string[] {
  return (pointerImpl.parsePointer as any)(pointer)
}
export function normalizePointer(pointer?: string): string {
  return (pointerImpl.normalizePointer as any)(pointer)
}
export function joinPointer(base: string, segment: string | number): string {
  return (pointerImpl.joinPointer as any)(base, segment)
}
export function getByPointer(root: JsonValue, pointer?: string): JsonValue | undefined {
  return (pointerImpl.getByPointer as any)(root, pointer)
}
export function setByPointer(root: JsonValue, pointer: string | undefined, value: JsonValue): JsonValue {
  return (pointerImpl.setByPointer as any)(root, pointer, value)
}
