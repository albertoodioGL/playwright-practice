// LESSON 05: Data-driven tests
// Run all:        npx playwright test -c course 05
// Run only smoke: npx playwright test -c course 05 --grep @smoke
//
// A plain `for` loop generates one independent test per row. Each gets its own title,
// its own result in the report, and can run in parallel and retry on its own.
import { test, expect } from "../fixtures/test";
import { premiumScenarios, invalidScenarios } from "../data/quoteScenarios";

test.describe("Premium rules via API (every scenario)", () => {
  for (const scenario of premiumScenarios) {
    // Titles MUST be unique, or Playwright refuses to run the file.
    test(`premium: ${scenario.name}`, { tag: scenario.tags ?? [] }, async ({ api }) => {
      const response = await api.post("/api/quotes", {
        data: {
          carrierId: scenario.carrierId,
          driverAge: scenario.driverAge,
          vehicleYear: scenario.vehicleYear,
          coverage: scenario.coverage,
        },
      });
      expect(response.status()).toBe(201);
      const quote = await response.json();
      expect(quote.premium).toBe(scenario.expectedPremium);
      await api.delete(`/api/quotes/${quote.id}`);
    });
  }
});

test.describe("Validation via API", () => {
  for (const { name, body, expectedError } of invalidScenarios) {
    test(`rejects: ${name}`, async ({ api }) => {
      const response = await api.post("/api/quotes", { data: body });
      expect(response.status()).toBe(400);
      expect((await response.json()).errors).toContain(expectedError);
    });
  }
});

// The pyramid in practice: ALL combinations at the cheap API level,
// only a few representative ones through the slow UI.
test.describe("Premium shown in the UI (smoke subset)", () => {
  const uiScenarios = premiumScenarios.filter((s) => s.tags?.includes("@smoke"));

  for (const scenario of uiScenarios) {
    test(`UI shows premium: ${scenario.name}`, { tag: "@smoke" }, async ({ quoteDeskPage, api }) => {
      await quoteDeskPage.requestQuote(scenario);

      await expect(quoteDeskPage.result).toContainText(`$${scenario.expectedPremium} per year`);
      await expect(quoteDeskPage.result).toContainText(scenario.carrier);

      // Cleanup through the API: read the id from the message, then delete.
      const id = (await quoteDeskPage.result.textContent())!.match(/#(\d+)/)![1];
      await api.delete(`/api/quotes/${id}`);
    });
  }
});
