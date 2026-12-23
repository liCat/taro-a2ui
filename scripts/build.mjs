// 构建 taro-app-a2ui：同时产出 CommonJS（dist/*.js）与 ESM（dist/esm/*.js）+ 类型声明。
//
// 为什么需要 ESM 产物：Taro 3 H5 的 @tarojs/components 是 sideEffects 标记的 ESM 包。
// 如果组件库只发布 CJS（require('@tarojs/components') 后按属性访问），webpack 无法静态
// 分析出 Input / Picker / Slider 等命名导入，会把这些组件当作未使用导出摇掉，导致运行时
// 元素类型为 undefined。ESM 产物保留 `import { Input, ... } from '@tarojs/components'`，
// 让 Taro 的 webpack 正确保留全部用到的组件。
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const tsc = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc')

function compile(project) {
  const result = spawnSync(process.execPath, [tsc, '-p', path.join(root, project)], {
    cwd: root,
    stdio: 'inherit'
  })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

fs.rmSync(dist, { recursive: true, force: true })
compile('tsconfig.json')
compile('tsconfig.esm.json')

for (const target of [dist, path.join(dist, 'esm')]) {
  fs.mkdirSync(path.join(target, 'styles'), { recursive: true })
  fs.mkdirSync(path.join(target, 'theme'), { recursive: true })
  fs.copyFileSync(path.join(root, 'src', 'styles', 'index.css'), path.join(target, 'styles', 'index.css'))
  fs.copyFileSync(path.join(root, 'src', 'theme', 'tokens.css'), path.join(target, 'theme', 'tokens.css'))
}
// 让 Node 将 dist/esm 下的 .js 识别为 ES Module（webpack 不依赖此文件）。
fs.writeFileSync(path.join(dist, 'esm', 'package.json'), JSON.stringify({ type: 'module', sideEffects: true }, null, 2) + '\n')
console.log('[taro-app-a2ui] build complete -> dist/ (CJS + ESM + d.ts + styles)')
