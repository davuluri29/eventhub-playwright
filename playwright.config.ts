import 'dotenv/config';
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  retries: 1, // re-run a failed test once
  fullyParallel: true,
  forbidOnly: !!process.env.CI, // fails CI if test.only is left in
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'https://eventhub.rahulshettyacademy.com',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
});
