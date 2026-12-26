import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

/**
 * Node-only: everything under test here is the CPU side of the pipeline —
 * matrix maths, binary parsers, LUT construction. The GPU passes are verified
 * by driving the real app in a browser, not from here.
 */
export default defineConfig({
  resolve: { alias: { '@vi': fileURLToPath(new URL('./src/vi', import.meta.url)) } },
  esbuild: { jsx: 'automatic', jsxImportSource: '@vi' },
  test: {
    environment: 'node',
    // Nạp cả store lần đầu mất 3–5 giây khi máy bận; 5 giây mặc định là quá sát.
    testTimeout: 20_000,
    include: ['src/**/*.test.ts', 'src/vi/*.test.tsx'],
  },
})
