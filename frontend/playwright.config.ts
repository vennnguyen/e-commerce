import { defineConfig } from "@playwright/test";
import { BACKEND_URL, backendEnv, FRONTEND_URL, frontendEnv } from "./e2e/env.mjs";

const server = { reuseExistingServer: false, timeout: 60_000 };

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: true,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: FRONTEND_URL,
    // The installed browser, also present on GitHub's runners: no download.
    channel: "chrome",
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // The database and the builds come from e2e/prepare.mjs (`pnpm test:e2e`).
  webServer: [
    {
      ...server,
      command: "node dist/main.js",
      cwd: "../backend",
      env: backendEnv,
      url: `${BACKEND_URL}/api/v1/i18n/locales`,
    },
    {
      ...server,
      command: "pnpm exec next start -p 3090",
      env: frontendEnv,
      url: `${FRONTEND_URL}/robots.txt`,
    },
  ],
});
