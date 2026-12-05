# 06 · Network mocking with `page.route`

**Code:** `tests/06-network-mocking.spec.ts`

## The idea
`page.route(urlPattern, handler)` intercepts requests made by the page. Inside the handler you decide what happens:

| Call | Effect |
|---|---|
| `route.fulfill({ json, status, headers, body })` | Return a fake response; the server is never called |
| `route.fetch()`, then `route.fulfill({ response, json })` | Call the **real** server, then change the response before the page sees it |
| `route.continue({ headers, postData })` | Send the request on, optionally modified |
| `route.abort()` | Fail it, as if the network were down or the request blocked |
| `route.fallback()` | "Not mine": pass to the next matching handler, or to the network |

To **observe without changing anything**, use `page.waitForResponse(predicate)` / `page.waitForRequest(predicate)`.

## The golden rules
1. **Register the route before the action that fires the request.** The carriers call fires on page load, so the route must exist before `goto()`. That's why lesson 06 doesn't use the `quoteDeskPage` fixture, which navigates first.
2. **Start waiting before you click:**
   ```ts
   const responsePromise = page.waitForResponse(r => r.url().endsWith("/api/quotes"));
   await button.click();          // fires the request
   const response = await responsePromise;
   ```
   If you `await waitForResponse` *after* the click, the response may already be gone, which makes the test flaky.
3. **Match narrowly.** Check the method too (`route.request().method()`) when GET and POST share a URL.

## Cypress → Playwright
| Cypress | Playwright |
|---|---|
| `cy.intercept("GET", "/api/carriers", { fixture: "carriers.json" })` | `page.route("**/api/carriers", r => r.fulfill({ json: carriers }))` |
| `cy.intercept(…).as("save")` + `cy.wait("@save")` | `const p = page.waitForResponse(…)` before the action, then `await p` |
| `req.reply(res => { res.body.x = 1 })` | `const res = await route.fetch(); route.fulfill({ response: res, json: {...} })` |
| `req.continue()` / `req.destroy()` | `route.continue()` / `route.abort()` |
| `cy.wait("@save").its("request.body")` | `response.request().postDataJSON()` |
| Intercepts reset per test | Same: routes belong to the page or context, and every test gets new ones |

## What mocking is for (and not for)
**Good uses:**
- **Error states** that are hard to reproduce for real: 500 on load, 503 on submit, timeouts.
- **Edge-case data:** an empty list, 500 carriers, a very long name, a $999,999 premium.
- **Unstable third parties:** carrier rating APIs, payment, maps, analytics. Abort or stub them.
- **Front-end tests before the backend exists**, using an agreed contract.

**The risk:** a mocked test can pass while the real API has changed its contract. Balance it: keep real-backend tests for the critical paths, contract or API tests (lesson 03) to keep the mocks honest, and mock-based tests for UI states.

## Other tools to name
- `context.route()`: applies to every page in the context, including popups.
- `page.routeFromHAR("file.har", { update: true })`: record real traffic once, replay it later.
- `page.unroute()` / `page.unrouteAll()`.
- `test.use({ offline: true })` or `context.setOffline(true)` for offline mode.

## Gotchas
- A glob pattern like `**/api/quotes` doesn't match `/api/quotes/5`. Use a regex or a predicate when you need precision.
- Service workers can bypass routing. Set `serviceWorkers: "block"` in `use` if the app has them.
- `route.fulfill({ json })` sets `Content-Type: application/json` for you; with `body` you set it yourself.

## Interview questions
**"How do you test the UI's error handling?"**
> Route the endpoint to `fulfill({ status: 500 })` and assert the user-facing message and that the UI recovers (button re-enabled, no half-rendered result). One test per state: load failure, submit failure, validation 400.

**"Mocks vs. real backend?"**
> Both, for different purposes. Critical journeys run against a real test environment. UI states and third-party dependencies are mocked for determinism and speed. Contract or API tests make sure the mocks still match reality.

**"How do you check what the front end sends?"**
> `waitForResponse` (or `waitForRequest`) started before the action, then `request().postDataJSON()`. This catches mapping bugs, like a number sent as a string, that the UI would never show.

## Exercise
1. Mock `/api/carriers` to return `[]`. What does the dropdown show? Is that good UX? Write the test you'd file with the bug.
2. Simulate a **slow** carrier API: in the handler, wait 3 seconds before `route.continue()`. Does the user see any loading state? Should they?
3. Use `route.continue({ postData: … })` to change `driverAge` to `15` on the way out, and assert the validation message shown in the UI.
