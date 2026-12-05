import { Page, Locator } from "@playwright/test";

export type Coverage = "basic" | "full";

export interface QuoteInput {
  carrier: string;
  driverAge: number;
  vehicleYear: number;
  coverage: Coverage;
}

/** Quote Desk "New auto quote" page (localhost:4300/quotes). */
export class QuoteDeskPage {
  readonly page: Page;
  readonly carrier: Locator;
  readonly driverAge: Locator;
  readonly vehicleYear: Locator;
  readonly getQuoteButton: Locator;
  readonly result: Locator;
  readonly error: Locator;
  readonly currentUser: Locator;
  readonly savedQuotes: Locator;

  constructor(page: Page) {
    this.page = page;
    this.carrier = page.getByLabel("Carrier");
    this.driverAge = page.getByLabel("Driver age");
    this.vehicleYear = page.getByLabel("Vehicle year");
    this.getQuoteButton = page.getByRole("button", { name: "Get quote" });
    this.result = page.getByRole("status");
    this.error = page.getByRole("alert");
    this.currentUser = page.getByTestId("current-user");
    this.savedQuotes = page.getByRole("table", { name: "Saved quotes" }).locator("tbody tr");
  }

  async goto() {
    await this.page.goto("/quotes");
  }

  async requestQuote({ carrier, driverAge, vehicleYear, coverage }: QuoteInput) {
    await this.carrier.selectOption({ label: carrier });
    await this.driverAge.fill(String(driverAge));
    await this.vehicleYear.fill(String(vehicleYear));
    await this.page.getByRole("radio", { name: coverage === "full" ? "Full" : "Basic" }).check();
    await this.getQuoteButton.click();
  }
}
