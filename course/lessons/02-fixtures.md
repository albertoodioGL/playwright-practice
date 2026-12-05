# 02 · Fixtures

**Code:** `fixtures/test.ts`, `tests/02-fixtures.spec.ts`

## The idea
You've already used fixtures: `{ page }`, `{ request }`, `{ browser }` are built-in fixtures. A fixture is **something a test asks for by name in its arguments**. Playwright builds it before the test, hands it over, and tears it down afterwards.

`test.extend()` lets you add your own:

```ts
export const test = base.extend<{ formLayoutsPage: FormLayoutsPage }>({
  formLayoutsPage: async ({ page }, use) => {
    const p = new FormLayoutsPage(page);  // setup
    await p.goto();
    await use(p);                          // ← the test runs here
    // teardown goes here
  },
});
```

Then in the spec: `import { test, expect } from "../fixtures/test"` and `test("…", async ({ formLayoutsPage }) => { … })`.

## Why it beats `beforeEach`
- **On demand:** a fixture only runs if a test asks for it. `beforeEach` runs for every test in the block.
- **Composable:** fixtures can depend on other fixtures (`api` depends on `apiToken` and `baseURL`).
- **Setup and teardown in one place:** the code after `use()` always runs, even when the test fails.
- **Typed:** autocomplete shows every fixture, with no global `cy` augmentation or `index.d.ts` hacks.

## The four kinds (all are in `fixtures/test.ts`)
| Kind | Example | Use it for |
|---|---|---|
| **Test-scoped** (default) | `formLayoutsPage`, `api` | Anything per test: page objects, clients, test data |
| **Worker-scoped** `{ scope: "worker" }` | `apiToken` | Expensive things shared by every test in one worker process: a login token, a DB connection, a seeded account |
| **Option** `[default, { option: true }]` | `failOnConsoleErrors` | Config a test or project can override with `test.use({...})` or in `playwright.config.ts` |
| **Auto** `{ auto: true }` | `consoleGuard` | Runs for every test without being asked: console-error collection, logging, global mocks |

## Cypress → Playwright
| Cypress | Playwright |
|---|---|
| `beforeEach(() => cy.visit(...))` | A fixture that navigates (`formLayoutsPage`) |
| `Cypress.Commands.add("login", …)` | A fixture (`api`, `quoteDeskPage`) or a setup project (lesson 04) |
| `cy.fixture("user.json")` (static data) | Just `import data from "./user.json"`. Playwright "fixtures" mean something different |
| `Cypress.env()` | Option fixtures, or `process.env` |
| `before()` for shared setup | Worker-scoped fixture, or a setup project |

⚠️ The naming trap: in Cypress, "fixture" means a static JSON file. In Playwright it means dependency injection. Say this out loud in the interview; it shows you know both tools.

## Gotchas
- **Worker fixtures can't use test fixtures** (no `page` inside `apiToken`). That's why `apiToken` builds its own `request.newContext()`.
- **Teardown order** is the reverse of setup, which is what you want.
- An option fixture must be listed in the type *and* declared with `{ option: true }`, or `test.use()` won't accept it.
- Don't shove everything into one giant fixture file in a big suite. Split it by domain and combine with `mergeTests(a, b)`.

## Interview questions
**"How do you share login across tests?"**
> For the browser, a setup project that saves `storageState` (lesson 04). For API clients, a worker-scoped fixture that gets a token once per worker, plus a test-scoped fixture that builds an authenticated `APIRequestContext` from it.

**"How do you guarantee cleanup when a test fails?"**
> Put cleanup after `await use()` in a fixture. It runs even when the test throws. For example, a `quote` fixture that creates data through the API and deletes it after `use()`.

**"What's the difference between worker and test scope?"**
> Test scope is built and torn down per test, so it's isolated. Worker scope is built once per worker process and shared by the tests that run in it, so it's fast but shared. Never put mutable state that tests change in a worker fixture.

## Exercise
1. Add a fixture `newQuote` to `fixtures/test.ts` that **creates** a quote through `api` before the test, hands the quote JSON to the test, and **deletes** it after `use()`.
2. Rewrite the hybrid test in `03-api-testing.spec.ts` to use it, so the test no longer has a manual `api.delete`.
3. Make one test fail on purpose (wrong expected premium) and confirm the quote still got deleted: `GET /api/quotes` from another test, or watch the trace.
