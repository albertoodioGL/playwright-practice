// LESSON 02: the course's custom `test`.
// Every spec from lesson 02 on imports { test, expect } from HERE, not from "@playwright/test".
import { test as base, expect, APIRequestContext, request as playwrightRequest } from "@playwright/test";
import { NavigationPage } from "../pages/NavigationPage";
import { FormLayoutsPage } from "../pages/FormLayoutsPage";
import { QuoteDeskPage } from "../pages/QuoteDeskPage";
import seed from "../server/seed.json";

const TEST_AGENT = seed.testAgent;

// What POST /api/quotes accepts, and what it returns.
export type QuoteInput = {
  carrierId: number;
  driverAge: number;
  vehicleYear: number;
  coverage: "basic" | "full";
};
export type Quote = QuoteInput & {
  id: number;
  carrierName: string;
  premium: number;
  createdAt: string;
};

// ---- 1. Declare the types of what the fixtures give you ----
type TestFixtures = {
  navigateTo: NavigationPage; // plain page object
  formLayoutsPage: FormLayoutsPage; // page object that is ALREADY on its page
  quoteDeskPage: QuoteDeskPage;
  api: APIRequestContext; // a logged-in API client (lesson 03)
  failOnConsoleErrors: boolean; // an OPTION a test can switch on with test.use()
  consoleGuard: void; // an AUTO fixture: runs for every test, nobody asks for it
  quoteInput: QuoteInput; // an OPTION: the data newQuote creates; override with test.use()
  newQuote: Quote; // a quote created through the API before the test, deleted after
};

type WorkerFixtures = {
  apiToken: string; // logged in ONCE per worker process, shared by its tests
};

// ---- 2. Implement them ----
export const test = base.extend<TestFixtures, WorkerFixtures>({
  // Simplest fixture: build something and hand it over with use().
  navigateTo: async ({ page }, use) => {
    await use(new NavigationPage(page));
  },

  // A fixture can do setup before use() ...
  formLayoutsPage: async ({ page }, use) => {
    const formLayouts = new FormLayoutsPage(page);
    await formLayouts.goto();
    await use(formLayouts);
    // ... and teardown after use(). Nothing to clean here.
  },

  quoteDeskPage: async ({ page }, use) => {
    const quoteDesk = new QuoteDeskPage(page);
    await quoteDesk.goto();
    await use(quoteDesk);
  },

  // Worker-scoped: expensive work done once per worker instead of once per test.
  apiToken: [
    async ({}, use, workerInfo) => {
      const baseURL = workerInfo.project.use.baseURL;
      const context = await playwrightRequest.newContext({ baseURL });
      const response = await context.post("/api/login", {
        data: { email: TEST_AGENT.email, password: TEST_AGENT.password },
      });
      expect(response.ok(), "API login should succeed").toBeTruthy();
      const { token } = await response.json();
      await context.dispose();
      await use(token);
    },
    { scope: "worker" },
  ],

  // Test-scoped API client that uses the worker's token. Disposed after each test.
  api: async ({ apiToken, baseURL }, use) => {
    const context = await playwrightRequest.newContext({
      baseURL,
      extraHTTPHeaders: { Authorization: `Bearer ${apiToken}` },
    });
    await use(context);
    await context.dispose();
  },

  // Option fixture with the default quote data. A describe can change it:
  //   test.use({ quoteInput: { carrierId: 2, driverAge: 22, vehicleYear: 2020, coverage: "full" } })
  quoteInput: [{ carrierId: 3, driverAge: 30, vehicleYear: 2015, coverage: "basic" }, { option: true }],

  // Test-scoped (a quote is mutable data, so never worker-scoped).
  // Setup: create through the API. Teardown: delete it, even if the test failed.
  newQuote: async ({ api, quoteInput }, use) => {
    const response = await api.post("/api/quotes", { data: quoteInput });
    expect(response.status(), "creating the test quote should succeed").toBe(201);
    const quote: Quote = await response.json();

    await use(quote);

    // 404 is fine: the test may have deleted the quote itself.
    const deleted = await api.delete(`/api/quotes/${quote.id}`);
    expect([204, 404], "cleanup should delete the quote").toContain(deleted.status());
  },

  // Option fixture: default false; a file or describe can do test.use({ failOnConsoleErrors: true }).
  failOnConsoleErrors: [false, { option: true }],

  // Auto fixture: wraps EVERY test. Collects console errors and fails the test at the end if asked.
  consoleGuard: [
    async ({ page, failOnConsoleErrors }, use) => {
      const errors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      await use();
      if (failOnConsoleErrors) {
        expect(errors, "the page should not log console errors").toEqual([]);
      }
    },
    { auto: true },
  ],
});

export { expect };
