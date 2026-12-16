import { defineConfig, devices } from "@playwright/test"

/**
 * Runs against E2E_BASE_URL (local dev server or the preview deployment) after
 * `bun scripts/seed-e2e.ts` has prepared the E2E institute on the same database.
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: 1,
  // One shared database and per-IP sign-in limits: keep the run serial.
  workers: 1,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: process.env.E2E_BASE_URL, trace: "retain-on-failure" },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "phone",
      use: { ...devices["Pixel 7"] },
      testMatch: /(library|a11y)\.spec\.ts/,
      dependencies: ["setup"],
    },
    {
      name: "desktop",
      use: { viewport: { width: 1280, height: 900 } },
      testMatch: /(slip-flow|title-journey|people|a11y|headers)\.spec\.ts/,
      dependencies: ["setup"],
    },
  ],
})
