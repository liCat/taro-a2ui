// 零依赖静态服务器：用于本地预览与无头 Chrome 验收 examples/demo-app/dist/h5。
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const demoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const webRoot = path.join(demoRoot, 'dist', 'h5')
const port = Number(process.env.PORT || 4173)
const host = process.env.HOST || '127.0.0.1'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
}

if (!fs.existsSync(path.join(webRoot, 'index.html'))) {
  console.error('[serve-h5] dist/h5/index.html not found. Run "npm run build:h5" first.')
  process.exit(1)
}

const server = http.createServer((request, response) => {
  try {
    const url = new URL(request.url || '/', 'http://localhost')
    let pathname = decodeURIComponent(url.pathname)
    if (pathname === '/') pathname = '/index.html'
    let file = path.resolve(webRoot, '.' + pathname)
    if (!file.startsWith(webRoot)) {
      response.writeHead(403)
      response.end('Forbidden')
      return
    }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(webRoot, 'index.html')
    const body = fs.readFileSync(file)
    response.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    })
    response.end(body)
  } catch (error) {
    response.writeHead(500)
    response.end(String(error))
  }
})

server.listen(port, host, () => {
  console.log(`[serve-h5] http://${host}:${port}/ -> ${webRoot}`)
})
