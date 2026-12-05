# 01 · Page Object Model

**Code:** `pages/NavigationPage.ts`, `pages/FormLayoutsPage.ts`, `tests/01-page-object-model.spec.ts`

## The idea
A page object is a class that wraps one area of the UI. It has two parts:
- **Locators**, defined once (usually in the constructor), so a selector change is fixed in one place.
- **Methods named after user intent**: `submitGridForm(email, password, option)`, not `clickThirdInput()`.

The test then reads like a business script, and the details of how the DOM works stay in the class.

```ts
export class FormLayoutsPage {
  readonly gridForm: Locator;
  readonly gridEmail: Locator;
  constructor(readonly page: Page) {
    this.gridForm  = page.locator("nb-card", { hasText: "Using the Grid" });
    this.gridEmail = this.gridForm.getByRole("textbox", { name: "Email" });
  }
  async submitGridForm(email: string, password: string, option: "Option 1" | "Option 2") { … }
}
```

## Cypress → Playwright
| Cypress habit | Playwright equivalent |
|---|---|
| Custom commands (`cy.login()`) attached to a global `cy` | Methods on a class you import, fully typed and discoverable with autocomplete |
| "App Actions" (call app code directly) | Possible through `page.evaluate`, but POM plus API setup (lesson 03) is the usual approach |
| Page objects that return `cy.get(...)` chains | Page objects that expose `Locator`s. Locators are **lazy**: they don't touch the DOM until you act or assert, so storing them in the constructor is safe |

The last row matters most. In Cypress, a stored element goes stale. A Playwright `Locator` is a *description* that is re-resolved every time you use it.

## Design rules (say these in the interview)
1. **One class per area, not per URL.** The side menu is on every page, so it gets its own `NavigationPage`.
2. **Scope locators to a container** (`gridForm.getByRole(...)`), so "Email" can't match the wrong form.
3. **No assertions inside page objects** (mostly). The page object knows *how*; the test decides *what is correct*. A common, defensible exception is a `waitUntilLoaded()` that checks the page is ready.
4. **Methods return `void` or data, not other page objects**, unless the app really navigates. Keep it simple.
5. **Read state from the DOM, don't assume it.** `expandGroup()` checks `aria-expanded` before clicking, because the menu toggles.
6. **Don't over-abstract.** Wrapping every `click` in a method with no added meaning just makes things harder to follow. A "base page" class is only worth it when it has real shared behavior.

## Gotchas
- `nb-radio` and `nb-checkbox` hide the real `<input>`. `check()` needs `{ force: true }` because the visible element is a custom one. Mention that you'd ask devs to make it accessible or add a `data-testid` rather than relying on `force` everywhere.
- Don't put `await page.goto()` inside the constructor. Constructors can't be `async`. Use a `goto()` method, or a fixture (lesson 02).

## Interview questions
**"Do you like POM? What are the alternatives?"**
> Yes, with thin page objects: locators plus intent-level methods, assertions in tests. Alternatives are the Screenplay pattern (actors, tasks, questions, good for very large suites) or plain helper functions for small suites. In Playwright I expose page objects through fixtures, so tests don't build them by hand.

**"Where do your assertions go?"**
> In the test. Page objects stay reusable across positive and negative cases. If the page object asserted "success", I couldn't reuse it to test the error path.

**"How do you pick locators?"**
> User-facing first: `getByRole` with an accessible name, then `getByLabel`, `getByPlaceholder`, `getByText`, then `getByTestId` for things with no good accessible name. CSS is a last resort. XPath almost never. Role-based locators also double as a basic accessibility check.

## Exercise
1. Create `pages/DatepickerPage.ts` with a method `selectCommonDate(daysFromToday: number)` that opens "Form Picker", picks a date, and returns the expected formatted string. Hint: the calendar cells are `nb-calendar-day-cell`; use `.filter({ hasText })` plus `{ exact: true }` to avoid matching "1" inside "11".
2. Write a test in `01-page-object-model.spec.ts` that asserts the input's value with `toHaveValue`.
3. Think about how you'd handle a date in next month. Where does that logic belong: the page object or the test?
