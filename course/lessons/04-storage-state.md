# 04 · Reusing login with `storageState`

**Code:** `tests/auth.setup.ts`, `tests/04-storage-state.spec.ts`, `pages/ApprovalsPage.ts`, the `setup` and `quote-desk` projects in `playwright.config.ts`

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

## Two roles: agent and manager
Quote Desk has two users. The **agent** creates quotes; the **manager** approves them on `/approvals`. Each role gets its own setup test and its own file:

| Role | Setup test | File | Used by |
|---|---|---|---|
| Agent | `log in as the practice agent` | `.auth/agent.json` (`AGENT_STATE`) | Every quote-desk test, through the project's `use.storageState` |
| Manager | `log in as the practice manager` | `.auth/manager.json` (`MANAGER_STATE`) | Only tests that ask for it |

There are two ways to use the second role:
- **A whole block as the manager:** `test.use({ storageState: MANAGER_STATE })`. The default `page` is the manager.
- **Both users in one test:** ask for `browser` and create two contexts, one per file. The spec's "agent submits a quote, manager approves it" does this. Each context gets its own `newPage()`, and each context is closed at the end.

```ts
const agentContext   = await browser.newContext({ storageState: AGENT_STATE });
const managerContext = await browser.newContext({ storageState: MANAGER_STATE });
```

The spec also checks **authorization**: the agent is logged in, but `POST /api/quotes/:id/approve` returns **403**. Being authenticated isn't the same as being allowed.

## Patterns in the spec
- **Logged-out tests:** `test.use({ storageState: { cookies: [], origins: [] } })` for a `describe` block.
- **Two roles in one test:** `browser.newContext({ storageState: … })` twice, as in the agent and manager test above. Each context is an isolated "incognito profile".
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
2. The two-role test creates and closes its contexts by hand. Move them into fixtures, `agentPage` and `managerPage`, so each context closes itself after `use()`. Then rewrite the test with them.
3. Delete `course/.auth/agent.json` and run `npx playwright test -c course 04`. Why does it still work?
