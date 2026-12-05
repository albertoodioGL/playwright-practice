import { Page, Locator } from "@playwright/test";

/**
 * The side menu of ngx-admin. One page object per "area" of the UI,
 * not necessarily one per URL: the menu is on every page, so it gets its own class.
 */
export class NavigationPage {
  readonly page: Page;
  private readonly sideMenu: Locator;

  constructor(page: Page) {
    this.page = page;
    this.sideMenu = page.locator("nb-sidebar");
  }

  async open() {
    await this.page.goto("/");
  }

  async formLayouts() {
    await this.expandGroup("Forms");
    await this.sideMenu.getByRole("link", { name: "Form Layouts" }).click();
  }

  async datepicker() {
    await this.expandGroup("Forms");
    await this.sideMenu.getByRole("link", { name: "Datepicker" }).click();
  }

  async toastr() {
    await this.expandGroup("Modal & Overlays");
    await this.sideMenu.getByRole("link", { name: "Toastr" }).click();
  }

  /**
   * Menu groups toggle: clicking an open group closes it.
   * Read the state from the DOM (aria-expanded) instead of assuming it.
   */
  private async expandGroup(title: string) {
    const group = this.sideMenu.getByTitle(title);
    if ((await group.getAttribute("aria-expanded")) === "false") {
      await group.click();
    }
  }
}
