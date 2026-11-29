// Browser tests against the built app: npm run build, then npm run e2e.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'line',
  timeout: 30000,
  use: { baseURL: 'http://127.0.0.1:4180' },
  webServer: { command: 'npx vite preview --host 127.0.0.1 --port 4180 --strictPort --bypass-lock', url: 'http://127.0.0.1:4180', reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
  ],
});
