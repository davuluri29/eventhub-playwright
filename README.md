# EventHub login smoke tests (Playwright + TypeScript)

## Setup
    npm install
    npx playwright install chromium

## Run
    npm test              # full suite (headless)
    npm run test:headed   # watch the browser
    npm run report        # open the HTML report

## playwright vs @playwright/test
- `playwright`: core browser automation library. You launch/close the browser yourself; no runner or `expect`.
- `@playwright/test`: test runner built on the core. Adds `test`, auto-retrying `expect`, fixtures, config, parallel execution and reports.

## Focus exercise
1. Change one `test(` to `test.only(` in `tests/login.spec.ts`.
2. Run `npm test`: only 1 test runs.
3. Remove `.only`, run again: 2 tests run.

## Progress
- [ ] `npm install` and browser install done
- [ ] First test passes
- [ ] Second test passes
- [ ] `test.only` observed (1 test ran)
- [ ] `.only` removed
- [ ] Full suite: 2 passed

## Assignments
| No. | Topic | Test file |
| --- | --- | --- |
| 1 | EventHub login page smoke tests | tests/assignment01-login.spec.ts |
| 2 | Config, page fixture and browser context | tests/assignment02-config-context.spec.ts |
| 3 | Events page locators | tests/assignment03-events-locators.spec.ts |
Assignment 3 needs EH_EMAIL and EH_PASSWORD in a local .env file.
| 4 | Two bookings matched by reference | tests/assignment04-bookings.spec.ts |
| 5 | Mocked events catalog | tests/assignment05-mock-events.spec.ts |
| 6 | Patch one booking in transit | tests/assignment06-patch-booking.spec.ts |  
| 7 | API booking, UI check and cancel | tests/assignment07-api-booking.spec.ts |