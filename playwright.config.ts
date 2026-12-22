import { defineConfig, devices } from '@playwright/test'

const port = 4199
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: `http://localhost:${port}/rasieren/`, locale: 'de-DE', timezoneId: 'Europe/Berlin', trace: 'retain-on-failure' },
  // Geprüft wird immer der fertige Build, samt Sicherheitsrichtlinie und Offline-Speicher
  webServer: { command: `npx vite preview --port ${port} --strictPort`, url: `http://localhost:${port}/rasieren/`, reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 15'], locale: 'de-DE' } },
    { name: 'pc', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, locale: 'de-DE' } },
  ],
})
