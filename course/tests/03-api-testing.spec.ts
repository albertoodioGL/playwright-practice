// LESSON 03: API testing with `request`
// Run:  npx playwright test -c course 03
//
// No browser is opened in this file: `request` and our `api` fixture are plain HTTP clients.
// They're fast, so use them for (a) testing the API itself and (b) setting up data for UI tests.
import { test, expect } from "../fixtures/test";
import seed from "../server/seed.json";

test.describe("Auth API", () => {
  test("rejects a wrong password", async ({ request }) => {
    // `request` is the built-in fixture. It uses the project's baseURL
    // and, in this project, the saved login cookies (lesson 04).
    const response = await request.post("/api/login", {
      data: { email: seed.testAgent.email, password: "wrong" },
    });
    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ error: "Invalid email or password" });
  });

  test("protects endpoints without credentials", async ({ playwright, baseURL }) => {
    // A brand-new context with NO cookies and NO token: an anonymous caller.
    // GOTCHA: inside Playwright Test, new contexts INHERIT the project's `use` options,
    // including storageState. Without the explicit empty state this caller is logged in.
    const anonymous = await playwright.request.newContext({
      baseURL,
      storageState: { cookies: [], origins: [] },
    });
    const response = await anonymous.get("/api/carriers");
    expect(response.status()).toBe(401);
    await anonymous.dispose();
  });
});

test.describe("Quotes API (CRUD)", () => {
  test("lists carriers", async ({ api }) => {
    const response = await api.get("/api/carriers");
    expect(response.ok()).toBeTruthy();

    const carriers = await response.json();
    expect(carriers).toHaveLength(3);
    // Contract check: shape, not just values. basePremium is internal and must NOT leak.
    for (const carrier of carriers) {
      expect(carrier).toEqual({ id: expect.any(Number), name: expect.any(String) });
    }
  });

  test("create → read → delete a quote", async ({ api }) => {
    // CREATE
    const created = await api.post("/api/quotes", {
      data: { carrierId: 2, driverAge: 40, vehicleYear: 2020, coverage: "full" },
    });
    expect(created.status()).toBe(201);
    const quote = await created.json();
    expect(quote).toMatchObject({ carrierName: "Gulf Coast Casualty", premium: 1400 });
    expect(created.headers()["location"]).toBe(`/api/quotes/${quote.id}`);

    // READ
    const fetched = await api.get(`/api/quotes/${quote.id}`);
    expect(await fetched.json()).toEqual(quote);

    // DELETE (also our cleanup)
    const deleted = await api.delete(`/api/quotes/${quote.id}`);
    expect(deleted.status()).toBe(204);
    expect((await api.get(`/api/quotes/${quote.id}`)).status()).toBe(404);
  });

  test("validates input and returns every error at once", async ({ api }) => {
    const response = await api.post("/api/quotes", {
      data: { carrierId: 99, driverAge: 12, vehicleYear: 2020, coverage: "gold" },
    });
    expect(response.status()).toBe(400);
    const { errors } = await response.json();
    expect(errors).toEqual([
      "carrierId is not a known carrier",
      "driverAge must be an integer between 16 and 99",
      "coverage must be 'basic' or 'full'",
    ]);
  });
});

test.describe("Hybrid: API for setup, UI for the check", () => {
  test("a quote created via API shows in the UI table", async ({ newQuote, page }) => {
    // Arrange: the newQuote fixture (lesson 02) already created the quote through the API,
    // and it deletes it after the test, even if an assertion below fails.
    // Default data: Hill Country, driver 30, 2015 vehicle, basic coverage → $1100.

    // Assert through the UI, which is what this test is really about.
    // `page` has its own session, loaded from storageState (lesson 04), separate from `api`.
    await page.goto("/quotes");
    await expect(page.getByRole("row", { name: new RegExp(`^${newQuote.id} Hill Country`) })).toContainText(
      `$${newQuote.premium}`
    );
  });
});

test.describe("newQuote fixture: setup and teardown in one place (lesson 02)", () => {
  test("hands the test a quote that already exists", async ({ newQuote, api }) => {
    const response = await api.get(`/api/quotes/${newQuote.id}`);
    expect(response.status()).toBe(200);
    expect(newQuote).toMatchObject({ carrierName: "Hill Country Insurance", premium: 1100 });
  });

  test.describe("with different data", () => {
    // Override the option fixture: young driver, full coverage on Gulf Coast.
    // 1000 × 1.5 (driver < 25) × 1.4 (full) = 2100
    test.use({ quoteInput: { carrierId: 2, driverAge: 22, vehicleYear: 2020, coverage: "full" } });

    test("test.use changes what newQuote creates", async ({ newQuote }) => {
      expect(newQuote).toMatchObject({ carrierName: "Gulf Coast Casualty", premium: 2100 });
    });
  });
});
