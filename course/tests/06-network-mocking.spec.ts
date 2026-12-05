// LESSON 06: Network mocking with page.route (Cypress: cy.intercept)
// Run:  npx playwright test -c course 06
//
// Golden rule: register the route BEFORE the action that fires the request.
// That's why these tests use `page` and goto() themselves instead of the
// quoteDeskPage fixture (which navigates first, so the carriers call would already be done).
import { test, expect } from "../fixtures/test";
import { QuoteDeskPage } from "../pages/QuoteDeskPage";

test("stub a response: fake carriers list", async ({ page }) => {
  await page.route("**/api/carriers", (route) =>
    route.fulfill({ json: [{ id: 42, name: "Mocked Carrier Co." }] })
  );

  const quoteDesk = new QuoteDeskPage(page);
  await quoteDesk.goto();

  await expect(quoteDesk.carrier.locator("option")).toHaveText(["Select a carrier", "Mocked Carrier Co."]);
});

test("simulate a server error on page load", async ({ page }) => {
  await page.route("**/api/carriers", (route) =>
    route.fulfill({ status: 500, json: { error: "boom" } })
  );

  const quoteDesk = new QuoteDeskPage(page);
  await quoteDesk.goto();

  await expect(quoteDesk.error).toHaveText("Could not load carriers. Try again later.");
});

test("fail only the POST, let the GET through", async ({ page }) => {
  // Same URL, different methods: decide inside the handler.
  await page.route("**/api/quotes", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 503, body: "Service Unavailable" })
      : route.fallback() // continue to the next handler, or to the real network
  );

  const quoteDesk = new QuoteDeskPage(page);
  await quoteDesk.goto();
  await quoteDesk.requestQuote({ carrier: "Lone Star Mutual", driverAge: 40, vehicleYear: 2020, coverage: "basic" });

  await expect(quoteDesk.error).toHaveText("Something went wrong. Try again.");
  await expect(quoteDesk.result).toBeHidden();
});

test("modify a REAL response on the way back", async ({ page, api }) => {
  // route.fetch() sends the real request; we change the JSON before the page sees it.
  // Great for edge cases the backend can't easily produce (huge numbers, odd names).
  await page.route("**/api/quotes", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const response = await route.fetch();
    const quote = await response.json();
    await route.fulfill({ response, json: { ...quote, premium: 999999 } });
  });

  const quoteDesk = new QuoteDeskPage(page);
  await quoteDesk.goto();
  await quoteDesk.requestQuote({ carrier: "Gulf Coast Casualty", driverAge: 40, vehicleYear: 2020, coverage: "basic" });

  await expect(quoteDesk.result).toContainText("$999999 per year");

  const id = (await quoteDesk.result.textContent())!.match(/#(\d+)/)![1];
  await api.delete(`/api/quotes/${id}`);
});

test("spy without mocking: assert what the UI SENT", async ({ quoteDeskPage, api }) => {
  // No route at all: just wait for the real request/response and inspect it.
  // Start waiting BEFORE the click (don't await yet), then await after.
  const responsePromise = quoteDeskPage.page.waitForResponse(
    (r) => r.url().endsWith("/api/quotes") && r.request().method() === "POST"
  );
  await quoteDeskPage.requestQuote({ carrier: "Hill Country Insurance", driverAge: 70, vehicleYear: 2008, coverage: "full" });
  const response = await responsePromise;

  // The request payload: proves the form maps fields correctly (strings → numbers, etc.).
  expect(response.request().postDataJSON()).toEqual({
    carrierId: 3,
    driverAge: 70,
    vehicleYear: 2008,
    coverage: "full",
  });
  expect(response.status()).toBe(201);
  const quote = await response.json();
  // 1100 × 1.2 (senior) × 0.9 (old car) × 1.4 (full) = 1663.2 → 1663
  expect(quote.premium).toBe(1663);
  await expect(quoteDeskPage.result).toContainText("$1663");

  await api.delete(`/api/quotes/${quote.id}`);
});

test("block what you don't need (analytics, images, fonts)", async ({ page }) => {
  // Common in real suites: speed up and de-flake by aborting third-party calls.
  const blocked: string[] = [];
  await page.route(/\.(png|jpg|woff2?)$|google-analytics|hotjar/, (route) => {
    blocked.push(route.request().url());
    return route.abort();
  });

  const quoteDesk = new QuoteDeskPage(page);
  await quoteDesk.goto();
  await expect(quoteDesk.carrier.locator("option")).toHaveCount(4); // placeholder + 3 carriers
  expect(blocked).toEqual([]); // this app loads none; in a real app you'd see them here
});
