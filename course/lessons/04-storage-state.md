# 04 · Reusing login with `storageState`

**Code:** `tests/auth.setup.ts`, `tests/04-storage-state.spec.ts`, the `setup` and `quote-desk` projects in `playwright.config.ts`

## The idea
Logging in through the UI in every test is slow and is the #1 source of setup flakiness. Instead:

1. A **setup project** logs in **once** and saves the browser's cookies and localStorage to a JSON file:
   ```ts
   await page.context().storageState({ path: AGENT_STATE });
   ```
2. The real project **depends on** it and **loads** that file into every new browser context:
   ```ts
   { name: "setup", testMatch: /auth\.setup\.ts/ },
   { name: "quote-desk", dependencies: ["setup"], use: { storageState: AGENT_STATE } },
   ```
3. Every test starts already logged in, with zero login steps.

Open `course/.auth/agent.json` after a run to see what gets saved: the `session` cookie (HttpOnly included) and any localStorage origins.

## Cypress → Playwright
| Cypress | Playwright |
|---|---|
| `cy.session("agent", () => login())` caches per spec/run | Setup project + `storageState` file shared by **all workers** |
| `cy.session` validates with a `validate()` callback | Assert something in the setup test *before* saving (we wait for `current-user`) |
| Clearing session between tests (`testIsolation`) | Isolation is the default: every test gets a **fresh context**, loaded from the file |
| Multiple users = multiple `cy.session` keys | Multiple setup tests + files (`agent.json`, `admin.json`), chosen per project or per `test.use()` |

## Patterns in the spec
- **Logged-out tests:** `test.use({ storageState: { cookies: [], origins: [] } })` for a `describe` block.
- **Two roles in one test:** `browser.newContext({ storageState: … })` twice, for example agent vs. admin, or a chat between two users. Each context is an isolated "incognito profile".
- **Logout tests must not use the shared session.** Logging out kills that session on the server for *every* test reusing `agent.json`. Log in fresh in that test.

## Gotchas
- ⚠️ `browser.newContext()` inside a test **inherits the project's storageState**. An "anonymous" context with no arguments is logged in. Always pass an explicit state (see the spec).
- **Tokens expire.** If the session lasts 15 minutes and the suite runs for 40, later tests fail with 401. Options: refresh in setup per shard, use a worker-scoped login, or ask for a longer-lived test token.
- Never commit `.auth/`. It contains live session cookies (`course/.gitignore` excludes it).
- If the app stores its token in **sessionStorage**, `storageState` does **not** save it. Use `addInitScript` to restore it (documented in the Playwright auth guide).
- Setup can log in through the **API** (much faster) when the API sets the same cookie; see the commented alternative in `auth.setup.ts`.

## Interview questions
**"How do you handle authentication in your suite?"**
> A setup project logs in once per run, through the API when possible, and saves storageState. Test projects depend on it and load the file, so tests start authenticated. Different roles get different state files. Tests that exercise login or logout use an empty state and log in themselves.

**"How do you test with two users at once?"**
> Two browser contexts in the same test, each with its own storageState. They're fully isolated, like two incognito windows, so I can have an agent submit something and a manager approve it in the same test.

**"What about MFA / SSO?"**
> Don't automate the real SSO provider in every run. Ask for a test bypass or test tenant, or log in once per run in setup and reuse the state. Third-party sign-in pages also change without notice, which makes them flaky.

## Exercise
1. Switch `auth.setup.ts` to the API login (uncomment the alternative) and compare setup time in the report.
2. Imagine a second role, "manager". Sketch the config change: a second setup test, a second state file, and either a second project or `test.use({ storageState: MANAGER_STATE })`. Write it out, even if Quote Desk has only one user.
3. Delete `course/.auth/agent.json` and run `npx playwright test -c course 04`. Why does it still work?
