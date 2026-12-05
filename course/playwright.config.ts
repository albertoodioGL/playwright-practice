import { defineConfig, devices } from "@playwright/test";
import path from "path";

/**
 * Course config. Run everything with:   npx playwright test -c course
 * Open UI mode with:                     npx playwright test -c course --ui
 *
 * Two apps under test:
 *   - ngx-admin (Angular) on :4200  -> lessons 01-02
 *   - Quote Desk (local API) on :4300 -> lessons 03-08
 */
export const ANGULAR_URL = "http://localhost:4200";
export const QUOTE_DESK_URL = "http://localhost:4300";
export const AGENT_STATE = path.join(__dirname, ".auth/agent.json");
// Lesson 04: one saved session per role. The setup project writes both files.
export const MANAGER_STATE = path.join(__dirname, ".auth/manager.json");

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Lesson 08: in CI each shard writes a "blob" report that a later job merges.
  reporter: process.env.CI ? [["blob"], ["github"]] : [["list"], ["html", { open: "never" }]],
  expect: { timeout: 5_000 },

  use: {
    // Lesson 07: keep a trace for every failure, without paying for it on green runs.
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    testIdAttribute: "data-testid",
  },

  // Playwright starts (or reuses) both servers before the tests, and stops them after.
  webServer: [
    {
      command: "npm start",
      cwd: "..",
      url: ANGULAR_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
    },
    {
      command: "node course/server/quote-desk.mjs",
      cwd: "..",
      url: `${QUOTE_DESK_URL}/health`,
      reuseExistingServer: !process.env.CI,
    },
  ],

  projects: [
    // ---------- Angular app ----------
    {
      name: "angular",
      testMatch: /0[12]-.*\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: ANGULAR_URL },
    },

    // ---------- Quote Desk ----------
    // Lesson 04: log in once, save cookies to a file, reuse them in every test.
    {
      name: "setup",
      testMatch: /auth\.setup\.ts/,
      use: { baseURL: QUOTE_DESK_URL },
    },
    {
      name: "quote-desk",
      testMatch: /0[3-8]-.*\.spec\.ts/,
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], baseURL: QUOTE_DESK_URL, storageState: AGENT_STATE },
    },
  ],
});
