import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['docs/.vitepress/theme/**/*.test.ts'],
    environment: 'happy-dom',
  },
})
