import process from 'node:process'
import { defineConfig, devices } from '@playwright/test'

/**
 * Playwright E2E test configuration for VitePress docs site
 * See https://playwright.dev/docs/test-configuration
 */
const baseURL = process.env.DOCS_PREVIEW
  ? 'http://localhost:4173/ez-web-audio/'
  : 'http://localhost:5173/ez-web-audio/'

export default defineConfig({
  testDir: './e2e',

  /* Run tests in files in parallel */
  fullyParallel: true,

  /* Fail the build on CI if you accidentally left test.only in the source code */
  forbidOnly: !!process.env.CI,

  /* Retry flaky network tests once */
  retries: 1,

  /* Limit parallel workers on CI */
  workers: process.env.CI ? 1 : undefined,

  /* Reporter to use */
  reporter: 'html',

  /* Shared settings for all the projects below */
  use: {
    /* Base URL to use in actions like `await page.goto('/')` */
    baseURL,

    /* Collect trace when retrying the failed test */
    trace: 'on-first-retry',
  },

  /* Test timeouts */
  timeout: 30000,
  expect: {
    timeout: 10000,
  },

  /* Configure projects for browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  /* Run VitePress dev server before starting tests */
  webServer: {
    command: process.env.DOCS_PREVIEW ? 'pnpm docs:preview --port 4173 --strictPort' : 'pnpm dev',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120000, // VitePress can be slow to start
  },
})
