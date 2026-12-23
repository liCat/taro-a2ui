import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const root = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  resolve: {
    alias: {
      '@tarojs/components': path.join(root, 'tests/mocks/taro-components.tsx'),
      '@tarojs/taro': path.join(root, 'tests/mocks/taro.ts')
    }
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    testTimeout: 20000
  }
})
