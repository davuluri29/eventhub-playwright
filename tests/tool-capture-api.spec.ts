import 'dotenv/config';
import { test } from '@playwright/test';
// HELPER, not an assignment. Prints the API calls the app makes while you click.
// Run only when needed:
//   PowerShell: $env:CAPTURE=1; npx playwright test tool-capture-api --project=chromium --headed --retries=0
//   Git Bash:   CAPTURE=1 npx playwright test tool-capture-api --project=chromium --headed --retries=0
test.skip(!process.env.CAPTURE, 'Helper: run only with CAPTURE=1');
const email = process.env.EH_EMAIL!;
const password = process.env.EH_PASSWORD!;

// hides the token, your email and your password before printing
const clean = (s: string) =>
  s
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '<JWT>')
    .split(email).join('<EMAIL>')
    .split(password).join('<PASSWORD>');

test('capture api shape', async ({ page }) => {
  page.on('request', (req) => {
    if (!req.url().includes('/api/')) return;
    console.log('REQ ', req.method(), clean(req.url()), clean(req.postData() ?? ''));
  });
  page.on('response', async (res) => {
    const req = res.request();
    if (!res.url().includes('/api/') || req.method() === 'GET') return;
    let text = '';
    try { text = await res.text(); } catch {}
    console.log('RES ', res.status(), req.method(), clean(res.url()), clean(text).slice(0, 600));
  });

  await page.goto('/login');
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await page.getByTestId('nav-bookings').waitFor();

  const stored = await page.evaluate(() =>
    Object.keys(localStorage).map((k) => `${k} = ${String(localStorage.getItem(k)).slice(0, 60)}`)
  );
  console.log('LOCALSTORAGE', clean(stored.join('\n')));
  console.log('COOKIES', (await page.context().cookies()).map((c) => c.name).join(', '));

  // Now YOU do it by hand in the browser:
  // 1. Book 1 ticket for any event  2. Open My Bookings  3. Click View Details
  // 4. If the page has a Cancel or Delete button, click it
  // Then press Resume in the Inspector.
  await page.pause();
});