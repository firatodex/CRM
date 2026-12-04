import { defineConfig } from 'vitest/config'

// The business runs in India: run every test in IST so date maths behaves as in the browser.
process.env.TZ = 'Asia/Kolkata'

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: {
    include: ['tests/**/*.test.{js,jsx}'],
    environment: 'node',
  },
})
