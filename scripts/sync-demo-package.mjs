// 重新构建/打包组件库，并刷新 examples/demo-app 中通过 vendor tarball 安装的依赖。
// 说明：npm 会按 package-lock.json 中的旧 integrity 复用同名同版本的 file: tarball；
// 因此这里在重新安装前移除 demo 的 lockfile 与旧的已安装包，确保 demo 始终验证最新产物。
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const demo = path.join(root, 'examples', 'demo-app')
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'

function run(args, cwd) {
  const result = spawnSync(npm, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

fs.mkdirSync(path.join(demo, 'vendor'), { recursive: true })
run(['run', 'pack:demo'], root)

for (const relative of [
  'node_modules/taro-app-a2ui',
  'node_modules/@keliyxyz/taro-app-a2ui',
  'node_modules/@licat/taro-app-a2ui'
]) {
  const installed = path.join(demo, relative)
  if (installed.startsWith(path.join(demo, 'node_modules')) && fs.existsSync(installed)) {
    fs.rmSync(installed, { recursive: true, force: true })
  }
}
const lock = path.join(demo, 'package-lock.json')
if (fs.existsSync(lock)) fs.rmSync(lock, { force: true })
run(['install', '--no-audit', '--no-fund', '--legacy-peer-deps', '--loglevel=error'], demo)
console.log('[@keliyxyz/taro-app-a2ui] demo package refreshed from freshly packed tarball')
