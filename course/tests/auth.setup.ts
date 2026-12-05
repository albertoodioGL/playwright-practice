// LESSON 04: the "setup" project.
// Runs ONCE before the quote-desk project (see `dependencies: ["setup"]` in the config),
// logs in through the real UI, and saves cookies + localStorage to course/.auth/*.json.
// Every quote-desk test then starts already logged in as the agent, via `use.storageState`.
// The manager's file is loaded only where a test asks for it (two-role tests in lesson 04).
import { test as setup, expect } from "@playwright/test";
import { AGENT_STATE, MANAGER_STATE } from "../playwright.config";
import seed from "../server/seed.json";

setup("log in as the practice agent", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(seed.testAgent.email);
  await page.getByLabel("Password").fill(seed.testAgent.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  // Wait for proof that login worked BEFORE saving: otherwise you may save a half-set state.
  await expect(page.getByTestId("current-user")).toHaveText(seed.testAgent.email);

  await page.context().storageState({ path: AGENT_STATE });
});

// One setup test and one file per role. Both setup tests run in parallel.
setup("log in as the practice manager", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(seed.testManager.email);
  await page.getByLabel("Password").fill(seed.testManager.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  // The manager lands on /approvals, not /quotes. Same rule: prove login worked, then save.
  await expect(page).toHaveURL(/\/approvals$/);
  await expect(page.getByTestId("current-user")).toHaveText(seed.testManager.email);

  await page.context().storageState({ path: MANAGER_STATE });
});

// Faster alternative: log in through the API instead of the UI.
// The `request` context stores the Set-Cookie it receives, and storageState() saves it.
//
// setup("log in via API", async ({ request }) => {
//   await request.post("/api/login", { data: { email: seed.testAgent.email, password: seed.testAgent.password } });
//   await request.storageState({ path: AGENT_STATE });
// });
