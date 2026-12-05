// LESSON 04: Reusing login with storageState
// Run:  npx playwright test -c course 04
// (Playwright runs auth.setup.ts first automatically, because of `dependencies`.)
import { test, expect } from "../fixtures/test";
import seed from "../server/seed.json";
import { AGENT_STATE, MANAGER_STATE } from "../playwright.config";
import { QuoteDeskPage } from "../pages/QuoteDeskPage";
import { ApprovalsPage } from "../pages/ApprovalsPage";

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

test.describe("two real roles: agent and manager", () => {
  test("agent submits a quote, manager approves it", async ({ browser }) => {
    // Ask for `browser`, not `page`: the default page is tied to ONE saved session (the agent's).
    // Each newContext() is an isolated incognito window, loaded with a different state file.
    const agentContext = await browser.newContext({ storageState: AGENT_STATE });
    const managerContext = await browser.newContext({ storageState: MANAGER_STATE });
    const agent = new QuoteDeskPage(await agentContext.newPage());
    const manager = new ApprovalsPage(await managerContext.newPage());

    // 1. The agent requests a quote through the UI.
    await agent.goto();
    await agent.requestQuote({ carrier: "Lone Star Mutual", driverAge: 40, vehicleYear: 2018, coverage: "basic" });
    await expect(agent.result).toContainText("Quote #");
    const quoteId = Number((await agent.result.textContent())!.match(/#(\d+)/)![1]);

    // 2. The manager, in a separate session, sees it pending and approves it.
    await manager.goto();
    await expect(manager.row(quoteId)).toContainText(seed.testAgent.email);
    await expect(manager.row(quoteId)).toContainText("pending");
    await manager.approve(quoteId);
    await expect(manager.row(quoteId)).toContainText("approved");

    // 3. Back in the agent's window: the status changed for them too.
    await agent.page.reload();
    await expect(agent.page.getByRole("row", { name: new RegExp(`^${quoteId} `) })).toContainText("approved");

    // Cleanup. context.request shares that context's cookies, so this DELETE runs as the agent.
    await agentContext.request.delete(`/api/quotes/${quoteId}`);
    await agentContext.close();
    await managerContext.close();
  });

  test("an agent cannot approve: logged in is not the same as allowed", async ({ request, newQuote }) => {
    // `request` uses the project's storageState, so it's the agent. Authenticated, but not authorized.
    const response = await request.post(`/api/quotes/${newQuote.id}/approve`);
    expect(response.status()).toBe(403);
    expect(await response.json()).toEqual({ error: "Only managers can approve quotes" });
  });

  test.describe("as the manager", () => {
    // Switch a whole block to the manager's saved session: no newContext() needed.
    test.use({ storageState: MANAGER_STATE });

    test("lands on approvals instead of the agent's quote form", async ({ page }) => {
      await page.goto("/quotes");
      await expect(page).toHaveURL(/\/approvals$/);
      await expect(page.getByTestId("current-user")).toHaveText(seed.testManager.email);
    });
  });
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
