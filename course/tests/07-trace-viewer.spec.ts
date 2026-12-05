// LESSON 07: Trace Viewer & debugging
//
// 1) Record a trace for a passing test and open it:
//      npx playwright test -c course 07 --trace on
//      npx playwright show-report course/playwright-report     (click the test → "Trace")
//
// 2) Make the broken test below run, watch it fail, and debug it from the trace:
//      change `test.fixme(` to `test(`, then
//      npx playwright test -c course 07
//      npx playwright show-trace course/test-results/<folder>/trace.zip
//    (config has trace: "retain-on-failure", so failures always keep their trace)
//
// 3) Step through live instead:
//      npx playwright test -c course 07 --debug      (Inspector, pauses on each action)
//      npx playwright test -c course --ui            (UI Mode: watch + time-travel)
import { test, expect } from "../fixtures/test";

test("quote flow with named steps", async ({ quoteDeskPage, api }, testInfo) => {
  // test.step groups actions under a readable name in the trace, the HTML report,
  // and the error output. Senior-level suites read like a script of the business flow.
  await test.step("fill in driver and vehicle", async () => {
    await quoteDeskPage.carrier.selectOption({ label: "Lone Star Mutual" });
    await quoteDeskPage.driverAge.fill("30");
    await quoteDeskPage.vehicleYear.fill("2018");
  });

  const id = await test.step("request the quote", async () => {
    await quoteDeskPage.getQuoteButton.click();
    await expect(quoteDeskPage.result).toContainText("$900 per year");
    return (await quoteDeskPage.result.textContent())!.match(/#(\d+)/)![1];
  });

  await test.step("quote is listed in Saved quotes", async () => {
    await expect(quoteDeskPage.savedQuotes.filter({ hasText: "Lone Star Mutual" }).first()).toBeVisible();
  });

  // Attach anything useful to the report: API payloads, generated data, logs.
  await testInfo.attach("quote-from-api", {
    body: JSON.stringify(await (await api.get(`/api/quotes/${id}`)).json(), null, 2),
    contentType: "application/json",
  });

  await api.delete(`/api/quotes/${id}`);
});

// EXERCISE: this test has TWO bugs. Find both using only the trace (don't read the app code):
//   - Which action failed? What did the DOM look like at that moment (Before/After tabs)?
//   - In the Network tab: what did POST /api/quotes return?
test.fixme("BROKEN: debug me with the trace", async ({ quoteDeskPage }) => {
  await quoteDeskPage.carrier.selectOption({ label: "Gulf Coast Casualty" });
  await quoteDeskPage.driverAge.fill("15");
  await quoteDeskPage.vehicleYear.fill("2021");
  await quoteDeskPage.getQuoteButton.click();
  await expect(quoteDeskPage.result).toContainText("$1000 per year");
  await expect(quoteDeskPage.page.getByRole("button", { name: "Save quote" })).toBeVisible();
});
