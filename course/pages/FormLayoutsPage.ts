import { Page, Locator } from "@playwright/test";

/**
 * Form Layouts page. Locators are defined once, in the constructor.
 * Methods describe what a USER does ("sign in with the grid form"),
 * not how the DOM works ("click the 3rd input").
 */
export class FormLayoutsPage {
  readonly page: Page;
  readonly gridForm: Locator;
  readonly gridEmail: Locator;
  readonly gridPassword: Locator;
  readonly inlineForm: Locator;

  constructor(page: Page) {
    this.page = page;
    // Scope every locator to its card, so "Email" can't match the wrong form.
    this.gridForm = page.locator("nb-card", { hasText: "Using the Grid" });
    this.gridEmail = this.gridForm.getByRole("textbox", { name: "Email" });
    this.gridPassword = this.gridForm.getByRole("textbox", { name: "Password" });
    this.inlineForm = page.locator("nb-card", { hasText: "Inline form" });
  }

  async goto() {
    await this.page.goto("/pages/forms/layouts");
  }

  /** Fills the "Using the Grid" form and submits it. */
  async submitGridForm(email: string, password: string, option: "Option 1" | "Option 2") {
    await this.gridEmail.fill(email);
    await this.gridPassword.fill(password);
    // nb-radio hides the real <input>; force the click on the visible label.
    await this.gridForm.getByRole("radio", { name: option }).check({ force: true });
    await this.gridForm.getByRole("button", { name: "Sign in" }).click();
  }

  /** Fills the "Inline form" and submits it. */
  async submitInlineForm(name: string, email: string, rememberMe: boolean) {
    await this.inlineForm.getByRole("textbox", { name: "Jane Doe" }).fill(name);
    await this.inlineForm.getByRole("textbox", { name: "Email" }).fill(email);
    if (rememberMe) {
      await this.inlineForm.getByRole("checkbox").check({ force: true });
    }
    await this.inlineForm.getByRole("button").click();
  }

  radio(option: string): Locator {
    return this.gridForm.getByRole("radio", { name: option });
  }
}
