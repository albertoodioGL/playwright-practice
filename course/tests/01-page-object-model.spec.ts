// LESSON 01: Page Object Model
// Run:  npx playwright test -c course 01
//
// Here we create the page objects BY HAND in each test (new XxxPage(page)).
// It works, but it repeats itself. Lesson 02 removes that with fixtures.
import { test, expect } from "@playwright/test";
import { NavigationPage } from "../pages/NavigationPage";
import { FormLayoutsPage } from "../pages/FormLayoutsPage";

test.describe("Form Layouts with page objects", () => {
  test("navigate through the side menu", async ({ page }) => {
    const navigateTo = new NavigationPage(page);

    await navigateTo.open();
    await navigateTo.formLayouts();
    await expect(page).toHaveURL(/forms\/layouts/);

    await navigateTo.datepicker();
    await expect(page).toHaveURL(/forms\/datepicker/);

    await navigateTo.toastr();
    await expect(page).toHaveURL(/modal-overlays\/toastr/);
  });

  test("submit the grid form", async ({ page }) => {
    const formLayouts = new FormLayoutsPage(page);
    await formLayouts.goto();

    await formLayouts.submitGridForm("agent@test.com", "Welcome1", "Option 2");

    // Assertions live in the TEST, not in the page object:
    // the page object knows HOW to do things, the test decides WHAT is correct.
    await expect(formLayouts.gridEmail).toHaveValue("agent@test.com");
    await expect(formLayouts.radio("Option 2")).toBeChecked();
    await expect(formLayouts.radio("Option 1")).not.toBeChecked();
  });

  test("submit the inline form", async ({ page }) => {
    const formLayouts = new FormLayoutsPage(page);
    await formLayouts.goto();

    await formLayouts.submitInlineForm("Jane Agent", "jane@test.com", true);

    await expect(formLayouts.inlineForm.getByRole("checkbox")).toBeChecked();
  });
});
