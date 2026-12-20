import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const range = { start: '2026-12-14T00:00:00Z', end: '2026-12-20T12:00:00Z' };
const report = {
  ok: true, generatedAt: range.end, requestedDays: 7, cached: false,
  overview: { uniqueVisitors: 42, requests: 1000, pageViews: 100, bytes: 4096, cachedRequests: 500, cachedBytes: 2048, threats: 3, range, source: 'Daily zone analytics' },
  daily: [{ date: '2026-12-19', uniqueVisitors: 20, pageViews: 50, requests: 500 }, { date: '2026-12-20', uniqueVisitors: 30, pageViews: 50, requests: 500 }],
  traffic: { visits: 70, range },
  breakdowns: {
    countries: { rows: [{ label: 'LK', value: 750 }], range, metric: 'Requests' },
    paths: { rows: [{ label: '/shop', value: 90 }, { label: '<img src=x onerror=alert(1)>', value: 2 }], range, metric: 'Requests' },
    referrers: { error: 'Unavailable for your Cloudflare plan.' },
  },
  warnings: ['Detailed traffic covers a shorter period because of your Cloudflare dataset limits.'],
  notes: ['Unique visitors are IP-based estimates, not identified people.'],
};

async function mockApi(page, analytics = () => report) {
  await page.route('https://script.google.com/macros/s/**/exec*', (route) => {
    const request = JSON.parse(route.request().postData() || '{}');
    let result = { ok: true, products: [] };
    if (request.action === 'authenticate') result = { ok: request.accessKey === 'test-password', error: 'The admin password is incorrect.' };
    if (request.action === 'cloudflareAnalytics') result = analytics(request);
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(result) });
  });
  await page.route('https://docs.google.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/csv', body: 'Product_ID,Product_Name\n' }));
}

async function login(page) {
  await page.getByLabel('Admin password').fill('test-password');
  await page.getByRole('button', { name: /Open admin portal/ }).click();
}

test('analytics tab loads authenticated metrics, switches periods, exports and escapes paths', async ({ page }) => {
  const requests = [];
  const browserErrors = [];
  page.on('pageerror', (error) => browserErrors.push(error.message));
  await mockApi(page, (request) => { requests.push(request); return { ...report, requestedDays: request.days }; });
  await page.goto('/admin-key.html');
  expect(requests).toHaveLength(0);
  await login(page);
  await page.getByRole('button', { name: 'Visitors & traffic', exact: true }).click();
  await expect(page.locator('.traffic-metric').filter({ hasText: 'Unique visitors' })).toContainText('42');
  await expect(page.getByText('50.0%')).toBeVisible();
  await expect(page.getByText('<img src=x onerror=alert(1)>', { exact: true })).toBeVisible();
  await expect(page.locator('.traffic-table img')).toHaveCount(0);
  await page.getByLabel('Reporting period').selectOption('30');
  await expect.poll(() => requests.at(-1)?.days).toBe(30);
  expect(requests.every((request) => request.accessKey === 'test-password')).toBe(true);
  await expect(page.getByRole('button', { name: 'Export report' })).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export report' }).click();
  const download = await downloadPromise;
  const content = await readFile(await download.path(), 'utf8');
  expect(JSON.parse(content).overview.uniqueVisitors).toBe(42);
  expect(content).not.toContain('test-password');
  await page.getByLabel('Chart metric').selectOption('uniqueVisitors');
  await page.getByText('View daily figures').click();
  await expect(page.getByRole('cell', { name: '2026-12-19', exact: true })).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: 'test-results/analytics-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  await expect(page.locator('.traffic-dashboard')).toHaveCount(0);
  expect(browserErrors).toEqual([]);
});

test('analytics setup error can be retried and mobile dashboard fits', async ({ page }) => {
  let connected = false;
  await page.setViewportSize({ width: 390, height: 844 });
  await mockApi(page, () => connected ? report : { ok: false, error: 'Add CLOUDFLARE_API_TOKEN in Script Properties.' });
  await page.goto('/admin-key.html');
  await login(page);
  await page.getByRole('button', { name: 'Visitors & traffic', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('CLOUDFLARE_API_TOKEN');
  await expect(page.locator('.traffic-metric')).toHaveCount(0);
  connected = true;
  await page.getByRole('button', { name: 'Refresh analytics' }).click();
  await expect(page.locator('.traffic-metric')).toHaveCount(8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/analytics-mobile.png', fullPage: true });
});

test('admin offers install guidance and native Android prompt without sticky navigation', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await mockApi(page);
  await page.goto('/admin-key.html');
  await login(page);
  await page.getByRole('button', { name: 'Add admin to home screen' }).click();
  await expect(page.getByText(/Open this page in Safari/)).toBeVisible();
  await page.getByRole('button', { name: 'Close instructions' }).click();
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    event.prompt = async () => { window.installCalled = true; };
    event.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(event);
  });
  await page.getByRole('button', { name: 'Install DPK Admin', exact: true }).click();
  expect(await page.evaluate(() => window.installCalled)).toBe(true);
  await page.getByRole('button', { name: 'Visitors & traffic', exact: true }).click();
  await expect(page.locator('.traffic-metric--primary')).toContainText('42');
  await expect(page.locator('.store-header')).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 900));
  expect(await page.locator('.admin-tabs').evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
