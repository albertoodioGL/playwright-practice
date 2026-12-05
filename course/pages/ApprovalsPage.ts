import { Page, Locator } from "@playwright/test";

/** Quote Desk "Quote approvals" page (localhost:4300/approvals). Managers only. */
export class ApprovalsPage {
  readonly page: Page;
  readonly table: Locator;
  readonly currentUser: Locator;

  constructor(page: Page) {
    this.page = page;
    this.table = page.getByRole("table", { name: "Quotes to approve" });
    this.currentUser = page.getByTestId("current-user");
  }

  async goto() {
    await this.page.goto("/approvals");
  }

  /** The row for one quote. Scoped by id, because the manager sees every agent's quotes. */
  row(quoteId: number): Locator {
    return this.table.getByRole("row", { name: new RegExp(`^${quoteId} `) });
  }

  async approve(quoteId: number) {
    await this.row(quoteId).getByRole("button", { name: "Approve" }).click();
  }
}
