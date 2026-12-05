# 05 · Data-driven tests

**Code:** `data/quoteScenarios.ts`, `tests/05-data-driven.spec.ts`

## The idea
Playwright has no special "parameterize" API. You don't need one: **a `for` loop around `test()` generates one real test per row.** Each test has its own title, its own pass/fail, its own retry, and runs in parallel.

```ts
for (const s of premiumScenarios) {
  test(`premium: ${s.name}`, { tag: s.tags ?? [] }, async ({ api }) => {
    const quote = await (await api.post("/api/quotes", { data: { … } })).json();
    expect(quote.premium).toBe(s.expectedPremium);
  });
}
```

## Designing the data (this is where seniority shows)
- **Data outside the spec, typed.** `QuoteScenario` gives autocomplete and catches typos at compile time. JSON or CSV works too (`import rows from "./x.json"`, or parse a CSV with `csv-parse`).
- **Expected result next to the input.** Never compute the expected value in the test with the same formula as the app; that just copies the bug.
- **Readable names**, because they become test titles in the report: "boundary: age 25 is adult" beats "case 4".
- **Boundary values on purpose:** 24/25 and 64/65 for age, 2009/2010 for vehicle year. That's equivalence partitioning and boundary value analysis, the classic QA techniques. Name them in the interview.
- **Negative data too** (`invalidScenarios`): each invalid field, one per row.

## The test pyramid in one file
All 9 premium combinations run at the **API** level (milliseconds each). Only the 2 rows tagged `@smoke` also run through the **UI**, to prove the form and display are wired correctly. Running every combination through the UI would be slow and add nothing.

## Tags and filtering
```ts
test("title", { tag: "@smoke" }, async () => {})   // or tag: ["@smoke", "@quotes"]
```
```bash
npx playwright test -c course --grep @smoke
```
```bash
npx playwright test -c course --grep-invert @slow
```

## Cypress → Playwright
| Cypress | Playwright |
|---|---|
| `data.forEach(row => it(row.name, …))` | Same idea: `for (const row of data) test(row.name, …)` |
| `cy.fixture("rows.json").then(…)` inside a test (one test, many rows) | Import the data at the top and generate **separate tests**: better reporting and parallelism |
| `@cypress/grep` plugin for tags | Built in: `{ tag }`, `--grep`, `--grep-invert` |

## Other parameterization tools (know they exist)
- **Projects as parameters:** the same tests under different `use` values (browsers, locales, roles, environments). Example: `projects: [{ name: "en", use: { locale: "en-US" } }, { name: "es", use: { locale: "es-ES" } }]`.
- **Option fixtures** (lesson 02): `test.use({ carrier: "Gulf Coast" })` per describe.
- `test.describe` inside the loop, to group several tests per data row.

## Gotchas
- **Titles must be unique** across the file, or Playwright refuses to run it.
- Loops run at **collection time**: the data must be available synchronously (imported), not fetched inside a `beforeAll`.
- Parallel rows share the same user's data. Never assert global counts; clean up what each row creates.

## Interview questions
**"Insurance scenario: 10 carriers, 6 rating factors, 3 coverage levels. How do you test it?"**
> I don't run 180 UI tests. All combinations, or a pairwise subset if the full set explodes, go at the API or service level, data-driven from a typed table with expected premiums agreed with business or actuarial teams. Then a handful of representative end-to-end UI journeys per carrier tagged `@smoke`, plus boundary values for each factor.

**"Where does your test data come from?"**
> Static scenarios in typed files in the repo, for determinism. Dynamic entities created through the API per test and cleaned up in fixtures, for isolation. Never shared mutable records in a staging DB, and never production customer data. In insurance that's personal data.

## Exercise
1. Add the missing boundary row: **age 64** (not senior yet). What's the expected premium for Gulf Coast, 2020, basic?
2. Add a rule mentally: *"drivers under 21 can't buy full coverage"*. Write the rows you'd add (valid and invalid) before writing any code.
3. Convert `invalidScenarios` to a `invalid.csv` file and load it (Node's `fs` plus a split is enough for a simple CSV).
