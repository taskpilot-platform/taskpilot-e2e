import { defineConfig, devices } from '@playwright/test';
import { env } from './src/config/env.js';

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  expect: {
    timeout: 10000,
  },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
  ],
  use: {
    baseURL: env.baseUrl,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'setup',
      testMatch: /setup\/.*\.spec\.ts/,
    },
    {
      name: 'api',
      testMatch: /d[1-7].*\/.*\.api\.spec\.ts/,
      dependencies: ['setup'],
    },
    {
      name: 'ui',
      testMatch: /d[1-7].*\/.*\.ui\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
    },
    {
      name: 'realtime',
      testMatch: /(d5-chat|d6-meetings)\/.*\.realtime\.spec\.ts/,
      dependencies: ['setup'],
    },
    {
      name: 'ai-det',
      testMatch: /d7-ai\/.*\.spec\.ts/,
      dependencies: ['setup'],
    },
    {
      name: 'db',
      testMatch: /d8-db-integrity\/.*\.spec\.ts/,
      dependencies: ['api'],
    },
    {
      name: 'journeys',
      testMatch: /journeys\/.*\.spec\.ts/,
    },
    {
      name: 'teardown',
      testMatch: /teardown\/.*\.spec\.ts/,
    },
  ],
});
