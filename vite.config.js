import { defineConfig } from 'vitest/config'

export default defineConfig({
  build: {
    target: 'es2022',
    outDir: 'demo-dist',
    rollupOptions: {
      input: {
        main: 'index.html',
        basic: 'examples/basic/index.html'
      }
    }
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.js']
  }
})
