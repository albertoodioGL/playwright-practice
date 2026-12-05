# 08 · CI & sharding

**Code:** `../.github/workflows/playwright-course.yml`, the CI branches in `playwright.config.ts`

## Two levels of parallelism
| Level | Setting | What it splits |
|---|---|---|
| **Workers** (one machine) | `workers: 4`, `fullyParallel: true` | Tests across processes on one machine |
| **Shards** (many machines) | `--shard=2/3` | The whole suite across machines; each runs 1/N of the tests, using its own workers |

`fullyParallel: true` lets tests *inside one file* run in parallel too. Without it, files are the unit of work. Workers need **isolated tests**: no shared mutable data, and no order dependency.

Try it locally:
```bash
npx playwright test -c course --shard=1/3 --list
```

## The config switches on `CI` (already in `playwright.config.ts`)
```ts
forbidOnly: !!process.env.CI,          // a stray test.only fails the build
retries: process.env.CI ? 2 : 0,        // retry in CI, never hide flakiness locally
reporter: process.env.CI ? [["blob"], ["github"]] : [["list"], ["html"]],
webServer: { reuseExistingServer: !process.env.CI, … },
```
- **blob** reporter: each shard writes raw results; a final job runs `npx playwright merge-reports` to build **one** HTML report.
- **github** reporter: failures show as annotations on the PR's changed lines.

## The workflow, step by step
1. `matrix.shardIndex: [1, 2, 3]` starts 3 jobs in parallel. `fail-fast: false` lets every shard finish, so you see all failures.
2. Each job runs: checkout, set up Node with an npm cache, `npm ci`, install only Chromium with OS dependencies, then run `--shard=i/3`.
3. Each uploads `blob-report-i`, even on failure (`if: !cancelled()`).
4. `merge-reports` downloads all blobs, merges them, and uploads **one** `playwright-report` artifact (traces included) to download from the run page.

## Cypress → Playwright
| Cypress | Playwright |
|---|---|
| Parallelism and load balancing need **Cypress Cloud** (paid) | `--shard` + `workers`, **free**, works on any CI |
| `cypress-io/github-action` | Plain `npx playwright test`; the official Docker image `mcr.microsoft.com/playwright` is optional |
| Dashboard for results | Merged HTML report artifact (or Allure, or a test-management tool via reporters) |
| One spec file per machine | Test-level splitting with `fullyParallel` |

## A realistic pipeline strategy (interview gold)
- **On every PR:** lint and type-check, API tests, then `@smoke` UI on Chromium. Target under 10 minutes.
- **On merge to main / nightly:** full regression, sharded, on all browser projects (Chromium, Firefox, WebKit) and maybe mobile viewports.
- **Before release:** full suite against staging, with the report attached to the release ticket.
- **Secrets** come from CI secrets or a vault as environment variables, never from the repo. Test accounts are per environment.
- **Artifacts:** HTML report with traces (`trace: "on-first-retry"`), kept 14 days.
- **Flakiness:** retries mark flaky tests; review the flaky list weekly and quarantine with a tag plus a ticket.

## Gotchas
- Shards split by **test count**, not duration. A shard full of slow UI tests finishes last. Rebalance with more shards or by splitting heavy files.
- `retries` can hide real bugs. Watch the "flaky" count, not just pass/fail.
- `webServer` in CI should start a **fresh** server, which is why `reuseExistingServer` is false there.
- Browsers need OS libraries in CI: `npx playwright install --with-deps`, or the official Docker image.
- Azure DevOps and GitLab have equivalent setups: a matrix or `parallel: 3` plus artifact merging. Same concepts, different YAML.

## Interview questions
**"How would you get a 2,000-test suite from 60 minutes to 10?"**
> Measure first: which tests are slow, and why. Move logic checks to the API level and use API setup instead of UI steps (often a 2–5× gain alone). Reuse auth through storageState. Then parallelize: `fullyParallel` with workers per machine, plus sharding across N machines, with blob reports merged into one. Keep PRs on a smoke subset and run the full regression nightly.

**"What runs on a PR vs. nightly?"**
> PR: fast and high signal: smoke UI on one browser plus API tests, blocking the merge. Nightly: everything, every browser, sharded, with the report sent to the team channel. Release: full suite on staging as a gate.

## Exercise
1. Read the workflow top to bottom and explain each step out loud in under 2 minutes. That's an interview answer.
2. Change it to run the `@smoke` subset on PRs and the full suite on a nightly `schedule:` cron. Hint: two jobs with an `if:` on `github.event_name`.
3. Add Firefox and WebKit projects to the config for the nightly run only. Where would you put that switch?

> The workflow only runs if this repo is pushed to GitHub. Pushing is up to you; nothing in the course requires it.
