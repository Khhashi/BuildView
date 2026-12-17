import { defineConfig, devices } from "@playwright/test";

/**
 * The full process with sign-in, the API and the database: see e2e-full/ and
 * docs/TESTING.md. Expects the web app on FULL_FLOW_URL (default
 * http://localhost:3100), the API it uses, and a session cookie in
 * FULL_FLOW_COOKIE (from scripts/test-session.mts).
 */
export default defineConfig({
  testDir: "e2e-full",
  timeout: 180_000,
  expect: { timeout: 60_000 },
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.FULL_FLOW_URL ?? "http://localhost:3100",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          args: [
            "--use-gl=angle",
            "--use-angle=swiftshader",
            "--enable-unsafe-swiftshader",
          ],
          executablePath: process.env.PW_CHROMIUM_PATH || undefined,
        },
      },
    },
  ],
});
