# 03 · API testing with `request`

**Code:** `tests/03-api-testing.spec.ts`, the `api` and `apiToken` fixtures in `fixtures/test.ts`

## The idea
Playwright ships an HTTP client, `APIRequestContext`. You get it three ways:

| How | When |
|---|---|
| `{ request }` fixture | Quick calls. Uses the project's `baseURL` **and its `storageState` cookies** |
| `playwright.request.newContext({...})` | Your own client with its own headers, auth or baseURL. Remember to `dispose()` it |
| `page.request` / `context.request` | Shares cookies **with the browser page**: log in through the UI, then call the API as that user |

```ts
const response = await api.post("/api/quotes", { data: { carrierId: 2, driverAge: 40, … } });
expect(response.status()).toBe(201);
const quote = await response.json();
expect(quote).toMatchObject({ carrierName: "Gulf Coast Casualty", premium: 1400 });
```

`data` is serialized to JSON automatically. Use `form` for URL-encoded data and `multipart` for file uploads.

## The two jobs of API calls in a UI suite
1. **Test the API itself:** status codes, contract or shape, validation messages, auth rules. Fast and stable.
2. **Arrange and clean up for UI tests:** create the policy, customer or quote through the API in milliseconds, then use the UI only for the part the test is about. This is the biggest speed and stability win in any E2E suite, and interviewers love hearing it.

## Cypress → Playwright
| Cypress | Playwright |
|---|---|
| `cy.request()` (queued, chainable) | `await request.get()/post()…` (a plain promise) |
| `cy.request` automatically shares browser cookies | `request` fixture shares **storageState**; `page.request` shares the **live page's** cookies |
| Response in `.then(res => res.body)` | `await response.json()`, `.text()`, `.status()`, `.headers()`, `.ok()` |
| `failOnStatusCode: false` to allow 4xx | Playwright **never throws on 4xx/5xx** by default; you assert on the status. Pass `failOnStatusCode: true` if you want it to throw |

## What to assert (beyond "200 OK")
- **Status** *and* **body**. A 200 with `{ error: … }` is still a bug.
- **Contract/shape:** `expect(carrier).toEqual({ id: expect.any(Number), name: expect.any(String) })`. The lesson's test also proves `basePremium` (internal data) **doesn't leak**.
- **Headers:** `Location` on 201, content type, caching.
- **Negative paths:** 401 without credentials, 400 with *all* validation errors, 404 for another user's resource.
- For larger APIs, validate against the OpenAPI schema (e.g. with `ajv`). Mention it; you don't need to build it here.

## Gotchas
- ⚠️ **New contexts inherit the project's `use` options, including `storageState`.** `playwright.request.newContext()` with no arguments inside a test is *already logged in* here. For a truly anonymous caller, pass `storageState: { cookies: [], origins: [] }`. This came up for real while building the course; see the comment in the spec.
- Forgetting `await response.json()` gives you a Promise, and the assertion fails confusingly.
- `dispose()` contexts you create yourself; fixtures do it for you after `use()`.
- Don't test API business logic only through the UI. It's slow and it hides which layer broke.

## Interview questions
**"How would you test an endpoint like POST /quotes?"**
> Happy path with status, body and Location header, then read it back with GET. Validation: each invalid field, plus several at once to check all errors are returned. Auth: no token gives 401, another user's quote gives 404. Contract: response shape, and no internal fields exposed. Clean up with DELETE or a fixture teardown.

**"Do you mix API and UI in one test?"**
> Yes, deliberately: API for arrange and cleanup, UI for the behavior under test. It cuts runtime a lot and removes flakiness from setup steps that aren't the point of the test.

**"Playwright vs. Postman for API tests?"**
> Postman is great for exploring and for collections that non-engineers can run. Playwright API tests live in the same repo, language and CI as the E2E suite, and can share fixtures and data with UI tests. I use both for different jobs.

## Exercise
1. Add a test: create a quote, then try to fetch it as an anonymous caller and assert 401.
2. Add a test that `GET /api/quotes` returns only quotes you created in this test. Hint: tests run in parallel and share the user, so filter by the id you created instead of asserting the total count. Why would asserting `toHaveLength(1)` be flaky?
3. Bonus: use `page.request` instead of `api` in the hybrid test and explain the difference in one sentence.
