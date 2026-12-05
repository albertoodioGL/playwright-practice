// LESSON 04: the "setup" project.
// Runs ONCE before the quote-desk project (see `dependencies: ["setup"]` in the config),
// logs in through the real UI, and saves cookies + localStorage to course/.auth/agent.json.
// Every quote-desk test then starts already logged in, via `use.storageState`.
import { test as setup, expect } from "@playwright/test";
import { AGENT_STATE } from "../playwright.config";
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

// Faster alternative: log in through the API instead of the UI.
// The `request` context stores the Set-Cookie it receives, and storageState() saves it.
//
// setup("log in via API", async ({ request }) => {
//   await request.post("/api/login", { data: { email: seed.testAgent.email, password: seed.testAgent.password } });
//   await request.storageState({ path: AGENT_STATE });
// });
