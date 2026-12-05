# 07 · Trace Viewer & debugging

**Code:** `tests/07-trace-viewer.spec.ts` (one passing test with steps, one broken test to debug)

## The idea
A **trace** is a zip file that records everything about a test run: every action, a DOM snapshot before and after each one, screenshots, console logs, network requests and responses, and the source line. You open it and travel back in time, **after the fact, on any machine**. That's why it's the main tool for "it fails only in CI".

```bash
npx playwright show-trace course/test-results/<test-folder>/trace.zip
```
```bash
npx playwright show-report course/playwright-report
```

The second command opens the HTML report, where each failed test has a "Trace" link. You can also drop a trace.zip on **trace.playwright.dev**; it runs locally in your browser.

## When traces get recorded (`use.trace`)
| Value | Meaning | Typical use |
|---|---|---|
| `"off"` | never | — |
| `"on"` | every test | local deep dive (slow, big) |
| `"retain-on-failure"` | record all, **keep only failures** | **this course**, and a good local default |
| `"on-first-retry"` | only when a test is retried | **CI default**: almost free on green runs |

Override from the CLI with `--trace on`.

## What to look at, in order
1. **Actions panel:** which step failed. With `test.step()` you see business steps ("request the quote"), not 40 raw clicks.
2. **Before / After snapshots:** what the DOM actually looked like. You can inspect elements in the snapshot and use the locator picker.
3. **Network tab:** what the API returned. Half of all "UI bugs" are a 400 or 500 here.
4. **Console tab:** front-end errors.
5. **Call / log:** what Playwright waited for and why it timed out (for example, "element is not enabled").

## The other debugging tools
| Tool | Command | Best for |
|---|---|---|
| **UI Mode** | `npx playwright test -c course --ui` | Day-to-day authoring: watch mode, time travel, pick locators |
| **Inspector** | `--debug`, or `await page.pause()` in code | Stepping through live, one action at a time |
| **Codegen** | `npx playwright codegen localhost:4300` | Discovering locators on a new screen (don't commit raw output) |
| **Headed + slowMo** | `--headed`, `use: { launchOptions: { slowMo: 500 } }` | Watching a quick visual check |
| **Attachments** | `testInfo.attach(name, { body })` | Adding API payloads or data to the report |

## Cypress → Playwright
| Cypress | Playwright |
|---|---|
| Time-travel in the open-mode runner (live only) | **Trace Viewer**: time travel that's **saved to a file** and works on CI runs |
| Cypress Cloud Test Replay (paid) | Traces + HTML report, free, kept as a CI artifact |
| `cy.pause()` / `.debug()` | `await page.pause()` / `--debug` |
| Selector Playground | UI Mode locator picker / `codegen` |
| Screenshots and videos on failure | `screenshot: "only-on-failure"`, `video: "retain-on-failure"` |

## Interview questions
**"A test passes locally but fails in CI. Walk me through it."**
> Open the trace artifact from the failed run. Find the failing action, then check the DOM snapshot and the network tab: often it's a slower environment, different data, a 500 from a dependency, or a timing race the test didn't wait for properly. Reproduce locally with the same conditions (`CI=1`, same browser, `--repeat-each=10`, workers=1 vs many). Fix the root cause: a web-first assertion, waiting on the right response, or isolating data. Never add `waitForTimeout`.

**"How do you find flaky tests?"**
> `--repeat-each=20` locally, plus the flaky marker in the report (passed on retry). Track the flake rate over time. Quarantine with a tag while fixing; don't silently retry forever.

## Exercise
1. Run `npx playwright test -c course 07 --trace on`, open the report, and find the **attachment** and the three named **steps**.
2. Change `test.fixme(` to `test(` on the broken test and run it. **Using only the trace**, find both bugs. Hints: what did `POST /api/quotes` return? Does a "Save quote" button exist in any snapshot?
3. Fix the test so it passes, then put `test.fixme` back so the suite stays green.
