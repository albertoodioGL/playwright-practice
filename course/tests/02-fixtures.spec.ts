// LESSON 02: Fixtures
// Run:  npx playwright test -c course 02
//
// Compare with lesson 01: no `new XxxPage(page)`, no `goto()` in every test,
// no beforeEach. Each test just ASKS for what it needs in its arguments.
import { test, expect } from "../fixtures/test";

test("formLayoutsPage arrives already on its page", async ({ formLayoutsPage }) => {
  await expect(formLayoutsPage.page).toHaveURL(/forms\/layouts/);

  await formLayoutsPage.submitGridForm("agent@test.com", "Welcome1", "Option 1");

  await expect(formLayoutsPage.radio("Option 1")).toBeChecked();
});

test("fixtures compose: ask for two at once", async ({ navigateTo, page }) => {
  // `navigateTo` and `page` are the SAME page instance: fixtures share dependencies.
  await navigateTo.open();
  await navigateTo.datepicker();
  await expect(page.getByPlaceholder("Form Picker")).toBeVisible();
});

test.describe("option fixture", () => {
  // Turn the option on for this block only. The auto `consoleGuard` fixture reads it
  // and fails the test if the page logged any console error.
  test.use({ failOnConsoleErrors: true });

  test("Form Layouts logs no console errors", async ({ formLayoutsPage }) => {
    await formLayoutsPage.submitInlineForm("Jane Agent", "jane@test.com", false);
    await expect(formLayoutsPage.inlineForm.getByRole("checkbox")).not.toBeChecked();
  });
});
