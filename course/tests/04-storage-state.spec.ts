// LESSON 04: Reusing login with storageState
// Run:  npx playwright test -c course 04
// (Playwright runs auth.setup.ts first automatically, because of `dependencies`.)
import { test, expect } from "../fixtures/test";
import seed from "../server/seed.json";
import { AGENT_STATE } from "../playwright.config";

test("starts already logged in, with no login steps", async ({ page }) => {
  await page.goto("/quotes");
  // No redirect to /login: the session cookie came from course/.auth/agent.json.
  await expect(page).toHaveURL(/\/quotes$/);
  await expect(page.getByTestId("current-user")).toHaveText(seed.testAgent.email);
});

test.describe("logged-out scenarios", () => {
  // Override storageState with an EMPTY state for this block.
  test.use({ storageState: { cookies: [], origins: [] } });

  test("redirects anonymous users to login", async ({ page }) => {
    await page.goto("/quotes");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("shows an error for bad credentials", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(seed.testAgent.email);
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toHaveText("Invalid email or password");
  });
});

test("two roles in one test with two browser contexts", async ({ browser }) => {
  // Each context is an isolated "incognito profile". Useful for agent vs. admin,
  // or for a chat between two users. Here: one logged-in context and one anonymous.
  // GOTCHA: browser.newContext() inherits the project's `use` options (baseURL, storageState...),
  // so a context with no arguments would ALREADY be logged in. Be explicit for both roles.
  const agent = await browser.newContext({ storageState: AGENT_STATE });
  const anonymous = await browser.newContext({ storageState: { cookies: [], origins: [] } });

  const agentPage = await agent.newPage();
  const anonymousPage = await anonymous.newPage();

  await agentPage.goto("/quotes"); // baseURL is inherited too
  await anonymousPage.goto("/quotes");

  await expect(agentPage.getByTestId("current-user")).toBeVisible();
  await expect(anonymousPage).toHaveURL(/\/login$/);

  await agent.close();
  await anonymous.close();
});

test.describe("logout", () => {
  // Logging out kills the session on the server, so it must NOT use the shared session
  // (it would log out every other test that reuses agent.json). Log in fresh instead.
  test.use({ storageState: { cookies: [], origins: [] } });

  test("signs out and blocks the quotes page", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(seed.testAgent.email);
    await page.getByLabel("Password").fill(seed.testAgent.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByTestId("current-user")).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/quotes");
    await expect(page).toHaveURL(/\/login$/);
  });
});
