# Playwright for Cypress engineers: the missing chapters

A hands-on course covering the topics the Udemy course (Sections 1–5) didn't reach yet, and the ones interviewers dig into most for someone coming from Cypress.

Every lesson has two parts:
- **`lessons/NN-*.md`**: the concept, the Cypress → Playwright comparison, gotchas, interview questions with model answers, and an exercise.
- **`tests/NN-*.spec.ts`**: runnable, commented code. Read it next to the notes, then break it on purpose.

## Syllabus

| # | Lesson | App under test | Interview angle |
|---|---|---|---|
| 01 | [Page Object Model](lessons/01-page-object-model.md) | ngx-admin (Angular) | "How do you structure a framework?" |
| 02 | [Fixtures](lessons/02-fixtures.md) | ngx-admin | "What replaces custom commands / beforeEach?" |
| 03 | [API testing with `request`](lessons/03-api-testing.md) | Quote Desk | "Do you test APIs? How do you set up test data?" |
| 04 | [Reusing login with `storageState`](lessons/04-storage-state.md) | Quote Desk | "How do you avoid logging in in every test?" |
| 05 | [Data-driven tests](lessons/05-data-driven.md) | Quote Desk | "How do you cover 10 carriers × 6 rules?" |
| 06 | [Network mocking with `page.route`](lessons/06-network-mocking.md) | Quote Desk | "cy.intercept equivalent? Testing error states?" |
| 07 | [Trace Viewer & debugging](lessons/07-trace-viewer.md) | Quote Desk | "A test fails only in CI. What do you do?" |
| 08 | [CI & sharding](lessons/08-ci-and-sharding.md) | both | "How do you run 2,000 tests in 10 minutes?" |

Suggested pace: two lessons per sitting (01+02, 03+04, 05+06, 07+08). Do each exercise before moving on.

## The two apps

- **ngx-admin** (`localhost:4200`): the Angular app from the Udemy course. Real UI components, no backend.
- **Quote Desk** (`localhost:4300`): a tiny local insurance-agent portal written for this course (`server/quote-desk.mjs`, no dependencies). It has a login, a carriers API, a quote form and premium rules, so we have something real to call, mock and log into. Test-only credentials are in `server/seed.json`. Data lives in memory, so restarting the server resets it.

Premium rules (you'll test these in lesson 05):
`base (900 / 1000 / 1100 by carrier) × 1.5 if driver < 25 × 1.2 if driver ≥ 65 × 0.9 if vehicle < 2010 × 1.4 if full coverage`, rounded.

## Running

Playwright starts both servers for you (`webServer` in `course/playwright.config.ts`). If `npm start` is already running, it reuses it.

```bash
npx playwright test -c course
```
```bash
npx playwright test -c course 05
```
```bash
npx playwright test -c course --ui
```
```bash
npx playwright show-report course/playwright-report
```

The first Angular compile takes about 1–2 minutes. Later runs reuse the server.

## Layout

```
course/
  playwright.config.ts   projects: angular · setup · quote-desk; webServer for both apps
  pages/                 page objects (01)
  fixtures/test.ts       the custom `test` with our fixtures (02); specs import from here
  data/                  typed scenarios for data-driven tests (05)
  server/                Quote Desk app + seed data
  tests/
    auth.setup.ts        logs in once, saves .auth/agent.json (04)
    01…07-*.spec.ts      one spec per lesson
../.github/workflows/playwright-course.yml   sharded CI (08)
```
