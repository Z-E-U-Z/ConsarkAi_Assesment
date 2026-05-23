import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright configuration for File.io Upload/Download automation suite.
 * Supports headless/headed modes via HEADLESS env var.
 */
export default defineConfig({
  // Root directory for test discovery
  testDir: './tests',

  // Match all spec files
  testMatch: '**/*.spec.ts',

  // Maximum time for the entire test suite
  globalTimeout: 5 * 60 * 1000,

  // Per-test timeout (generous for upload/download operations)
  timeout: 60 * 1000,

  // Expect assertion timeout
  expect: {
    timeout: 15 * 1000,
  },

  // Retry failed tests once on CI
  retries: process.env.CI ? 2 : 1,

  // Limit parallel workers; file.io may rate-limit
  workers: process.env.CI ? 1 : 1,

  // Fail fast: continue remaining tests if one fails
  fullyParallel: false,

  // Reporter configuration
  reporter: [
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['list'],
    ['json', { outputFile: 'playwright-report/results.json' }],
  ],

  use: {
    // Base URL for the application under test
    baseURL: 'https://www.file.io',

    // Headless mode — override with HEADLESS=false for headed runs
    headless: process.env.HEADLESS !== 'false',

    // Browser viewport
    viewport: { width: 1280, height: 720 },

    // Capture screenshot only on failure
    screenshot: 'only-on-failure',

    // Record trace on first retry for debugging
    trace: 'on-first-retry',

    // Record video on first retry
    video: 'on-first-retry',

    // Accept downloads
    acceptDownloads: true,

    // Ignore HTTPS certificate errors (not expected here, but safe default)
    ignoreHTTPSErrors: true,

    // Action timeout (individual click/fill/etc.)
    actionTimeout: 30 * 1000,

    // Navigation timeout
    navigationTimeout: 30 * 1000,
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    // Uncomment to run on additional browsers
    // {
    //   name: 'firefox',
    //   use: { ...devices['Desktop Firefox'] },
    // },
    // {
    //   name: 'webkit',
    //   use: { ...devices['Desktop Safari'] },
    // },
  ],

  // Output directory for test artifacts
  outputDir: 'test-results',
});
