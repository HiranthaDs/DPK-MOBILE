import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const source = readFileSync(new URL('../Code.gs', import.meta.url), 'utf8');
const password = 'test-admin-password';
const token = 'test-server-only-token';
const digest = (value) => createHash('sha256').update(String(value)).digest('hex');
const day = 86400;
const now = Date.parse('2026-12-20T12:00:00Z');
const response = (body, status = 200) => ({ getResponseCode: () => status, getContentText: () => JSON.stringify(body) });
const zoneResponse = (data) => response({ data: { viewer: { zones: [data] } } });

function harness(options = {}) {
  const properties = { ADMIN_PASSWORD_HASH: digest(password), CLOUDFLARE_API_TOKEN: token, ...options.properties };
  const cache = new Map();
  const calls = [];
  const dataset = { enabled: true, maxDuration: 31 * day, notOlderThan: 31 * day, maxPageSize: 1000 };
  const settings = { httpRequests1dGroups: { ...dataset, ...options.daily }, httpRequestsAdaptiveGroups: { ...dataset, ...options.adaptive } };
  function fetch(request) {
    calls.push(request);
    const query = JSON.parse(request.payload).query;
    if (options.status) return response({}, options.status);
    if (options.response) {
      const custom = options.response(query);
      if (custom) return custom;
    }
    if (query.includes('settings {')) return zoneResponse({ settings });
    if (query.includes('browserMap')) return zoneResponse({ rows: [{ sum: { browserMap: [{ uaBrowserFamily: 'Chrome', pageViews: 80 }] } }] });
    if (query.includes('httpRequests1dGroups')) return zoneResponse({
      totals: options.empty ? [] : [{ sum: { requests: 1000, pageViews: 100, bytes: 4096, cachedRequests: 500, cachedBytes: 2048, threats: 3 }, uniq: { uniques: 42 } }],
      daily: options.empty ? [] : [20, 30].map((uniques, index) => ({ dimensions: { date: `2026-12-${19 + index}` }, sum: { requests: 500, pageViews: 50 }, uniq: { uniques } })),
    });
    if (query.includes('totals:')) return zoneResponse({ totals: options.empty ? [] : [{ count: 990, sum: { edgeResponseBytes: 4000, visits: 70 } }], daily: options.empty ? [] : [{ dimensions: { date: '2026-12-20' }, count: 990 }] });
    return zoneResponse({ rows: options.empty ? [] : [{ count: 750, dimensions: { label: 'LK' } }] });
  }
  class FixedDate extends Date { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } }
  const context = vm.createContext({
    Date: FixedDate,
    PropertiesService: { getScriptProperties: () => ({ getProperty: (key) => properties[key] }) },
    CacheService: { getScriptCache: () => ({ get: (key) => cache.get(key), put: (key, value) => cache.set(key, value) }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (_, value) => [...createHash('sha256').update(value).digest()],
      newBlob: (value) => ({ getBytes: () => [...Buffer.from(value)] }),
    },
    UrlFetchApp: { fetch: (_, request) => fetch(request), fetchAll: (requests) => requests.map(fetch) },
    ContentService: { MimeType: { JSON: 'application/json' }, createTextOutput: (value) => ({ setMimeType: () => JSON.parse(value) }) },
  });
  vm.runInContext(source, context);
  const request = (payload = {}) => JSON.parse(JSON.stringify(context.handleAdminRequest({ action: 'cloudflareAnalytics', accessKey: password, days: 7, ...payload })));
  return { context, request, calls, cache, properties };
}

test('analytics is private through both RPC and POST; GET never exposes analytics', () => {
  const app = harness();
  assert.equal(app.request({ accessKey: 'wrong' }).ok, false);
  assert.equal(app.context.doPost({ postData: { contents: JSON.stringify({ action: 'cloudflareAnalytics' }) } }).ok, false);
  assert.equal(app.context.doGet({ parameter: { action: 'cloudflareAnalytics' } }).overview, undefined);
  assert.equal(app.calls.length, 0);
});

test('missing token gives setup instructions without a network call', () => {
  const app = harness({ properties: { CLOUDFLARE_API_TOKEN: '' } });
  assert.match(app.request().error, /CLOUDFLARE_API_TOKEN/);
  assert.equal(app.calls.length, 0);
});

test('period uniques use their own aggregation; token is server-only; cached requests still authenticate', () => {
  const app = harness();
  const result = app.request({ zoneId: 'untrusted-zone', token: 'untrusted-token' });
  assert.equal(result.ok, true);
  assert.equal(result.overview.uniqueVisitors, 42);
  assert.equal(result.daily.reduce((sum, row) => sum + row.uniqueVisitors, 0), 50);
  assert.equal(result.overview.cachedRequests, 500);
  assert.equal(result.traffic.visits, 70);
  assert.equal(result.breakdowns.browsers.rows[0].value, 80);
  assert.ok(!JSON.stringify(result).includes(token));
  app.calls.forEach((call) => {
    assert.equal(call.headers.Authorization, `Bearer ${token}`);
    assert.equal(JSON.parse(call.payload).variables.zoneTag, 'ae255953aac7e0fb4c46b452df1dbaf5');
  });
  const callCount = app.calls.length;
  assert.equal(app.request().cached, true);
  assert.equal(app.calls.length, callCount);
  assert.equal(app.request({ accessKey: '' }).ok, false);
  app.properties.CLOUDFLARE_API_TOKEN = 'rotated-token';
  assert.equal(app.request().cached, false);
});

test('unsupported daily dataset falls back to traffic without inventing visitors', () => {
  const app = harness({ daily: { enabled: false } });
  const result = app.request();
  assert.equal(result.ok, true);
  assert.equal(result.overview.uniqueVisitors, null);
  assert.equal(result.overview.pageViews, null);
  assert.equal(result.overview.requests, 990);
  assert.equal(result.traffic.visits, 70);
  assert.match(result.warnings.join(' '), /unavailable/);
});

test('HTTP-200 GraphQL errors in one optional dataset do not discard working metrics', () => {
  const app = harness({ response: (query) => query.includes('label: clientRefererHost') ? response({ errors: [{ message: `Permission denied ${token}` }] }) : null });
  const result = app.request();
  assert.equal(result.ok, true);
  assert.equal(result.overview.uniqueVisitors, 42);
  assert.match(result.breakdowns.referrers.error, /Permission denied \[redacted\]/);
  assert.ok(!JSON.stringify(result).includes(token));
});

test('plan windows are clamped and reported separately', () => {
  const app = harness({ daily: { maxDuration: 7 * day }, adaptive: { maxDuration: day } });
  const result = app.request({ days: 30 });
  assert.equal(result.overview.range.start, '2026-12-14T00:00:00.000Z');
  assert.equal(result.traffic.range.start, '2026-12-19T12:00:00.000Z');
  assert.equal(result.breakdowns.countries.range.start, result.traffic.range.start);
  assert.ok(result.warnings.length >= 2);
});

test('zero traffic is distinct from unavailable metrics', () => {
  const result = harness({ empty: true }).request();
  assert.equal(result.ok, true);
  assert.equal(result.overview.requests, 0);
  assert.equal(result.overview.uniqueVisitors, 0);
  assert.equal(result.traffic.visits, 0);
  assert.deepEqual(result.daily, []);
});

test('unauthorized tokens, rate limits, missing zones and invalid periods are actionable', () => {
  assert.match(harness({ status: 401 }).request().error, /token/);
  assert.match(harness({ status: 429 }).request().error, /rate limit/);
  assert.match(harness({ response: () => response({ data: { viewer: { zones: [] } } }) }).request().error, /no zone/);
  const app = harness();
  assert.equal(app.request({ days: '7); malicious' }).ok, false);
  assert.equal(app.calls.length, 0);
});

test('field restrictions produce unavailable metrics and skip forbidden queries', () => {
  const fields = ['count', 'dimensions_date', 'sum_edgeResponseBytes'];
  const app = harness({ daily: { enabled: false }, adaptive: { availableFields: fields } });
  const result = app.request();
  assert.equal(result.traffic.visits, null);
  assert.ok(result.breakdowns.referrers.error);
  assert.equal(app.calls.length, 2);
  assert.ok(!app.calls[1].payload.includes('visits'));
});

test('adaptive row limits cannot silently truncate the trend period', () => {
  const app = harness({ daily: { enabled: false }, adaptive: { maxPageSize: 5 } });
  const result = app.request({ days: 30 });
  assert.equal(result.traffic.range.start, '2026-12-16T00:00:00.000Z');
  assert.ok(app.calls.some((call) => call.payload.includes('httpRequestsAdaptiveGroups(limit: 5, orderBy: [date_ASC]')));
});

test('missing returned adaptive fields stay unavailable rather than becoming zero', () => {
  const app = harness({ daily: { enabled: false }, response: (query) => query.includes('totals: httpRequestsAdaptiveGroups') ? zoneResponse({ totals: [{ count: 12 }], daily: [] }) : null });
  const result = app.request();
  assert.equal(result.traffic.visits, null);
  assert.equal(result.overview.bytes, null);
});
