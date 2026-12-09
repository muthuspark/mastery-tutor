import { chromium, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { performanceServer } from './performance-server.mjs';

// Real production HTML/auth/database; external email and AI stay in the isolated fixture.
const server = await performanceServer({ build: process.argv.includes('--build'), port: 3119, dist: '.next-e2e-security' });
let browser;
try {
  const cspNonces = [];
  for (const path of ['/', '/about', '/settings', '/api/courses', '/favicon.ico', '/robots.txt']) {
    const response = await fetch(server.origin + path, { redirect: 'manual' });
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(response.headers.get('permissions-policy')).toBe('camera=(), microphone=(), geolocation=()');
    expect(response.headers.get('strict-transport-security')).toBe('max-age=31536000');
  }
  for (let i = 0; i < 2; i++) {
    const response = await fetch(server.origin + '/', { headers: { 'x-nonce': 'untrusted-client-value' } });
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toContain('no-store');
    const policy = response.headers.get('content-security-policy');
    expect(policy).toContain("frame-ancestors 'none'");
    const scripts = policy.split(';').find(directive => directive.trim().startsWith('script-src '));
    expect(scripts).not.toContain('unsafe-inline');
    expect(scripts).not.toContain('unsafe-eval');
    const nonce = /'nonce-([^']+)'/.exec(scripts)[1];
    expect(nonce).not.toBe('untrusted-client-value');
    const html = await response.text();
    expect(html).toContain(`nonce="${nonce}"`);
    expect(html).toContain('application/ld+json');
    cspNonces.push(nonce);
  }
  expect(cspNonces[0]).not.toBe(cspNonces[1]);
  const favicon = await fetch(server.origin + '/favicon.ico');
  expect(favicon.status).toBe(200);
  expect(favicon.headers.get('content-type')).toMatch(/image\/(x-icon|vnd.microsoft.icon)/);
  const ico = Buffer.from(await favicon.arrayBuffer());
  expect(ico.readUInt16LE(2)).toBe(1);
  expect(ico.readUInt16LE(4)).toBe(3);
  expect([0, 1, 2].map(i => ico[6 + i * 16])).toEqual([16, 32, 48]);
  console.log('PASS production security headers, fresh nonces, and multi-size favicon');

  browser = await chromium.launch();
  const context = await browser.newContext();
  const violations = [];
  const errors = [];
  await context.exposeBinding('recordCspViolation', (_source, event) => violations.push(event));
  await context.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', event => {
      void window.recordCspViolation({ directive: event.effectiveDirective, blocked: event.blockedURI, source: event.sourceFile, line: event.lineNumber, column: event.columnNumber });
    });
  });
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  const page = await context.newPage();
  await page.goto(server.origin + '/');
  await expect(page.locator('link[rel="icon"][href^="/favicon.ico"]')).toHaveCount(1);
  const nonces = await page.locator('script').evaluateAll(scripts => scripts.map(script => script.nonce));
  expect(nonces.every(nonce => nonce && nonce === nonces[0])).toBe(true);
  await page.getByRole('link', { name: 'About Newton', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'About Newton', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Explore Newton', exact: true }).click();
  await page.getByLabel('Email address').fill('perf-populated@example.com');
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(page.getByLabel('Login code')).toBeVisible();
  const code = JSON.parse((await readFile(server.outbox, 'utf8')).trim().split('\n').at(-1)).code;
  const wrong = String((Number(code[0]) + 1) % 10) + code.slice(1);
  await page.getByLabel('Login code').fill(wrong);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: /code/i })).toBeVisible();
  await page.getByLabel('Login code').fill(code);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your learning workspace' })).toBeVisible();
  await page.locator('.site-header').getByRole('link', { name: 'Profile settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Profile settings' })).toBeVisible();
  console.log('PASS real OTP rejection/success and authenticated navigation');

  const wikiImage = 'https://upload.wikimedia.org/wikipedia/commons/security-fixture.png';
  server.db.prepare('UPDATE chapters SET content = content || ? WHERE id = ?')
    .run(`\n\n![Controlled Wikimedia image](${wikiImage})\n`, 'perf-chapter-0');
  await page.route(wikiImage, route => route.fulfill({ contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aS1cAAAAASUVORK5CYII=', 'base64') }));
  for (const direct of [true, false]) {
    if (direct) await page.goto(server.origin + '/course/perf-course-0/ch/0');
    else {
      await page.goto(server.origin + '/');
      await page.locator('a.study-link[href="/course/perf-course-0"]').click();
      await page.locator('a[href="/course/perf-course-0/ch/0"]').first().click();
    }
    await expect(page.locator('.katex-display')).toBeVisible();
    await expect(page.locator('.mermaid svg')).toBeVisible({ timeout: 30000 });
    await expect(page.getByRole('img', { name: 'Controlled Wikimedia image' })).toBeVisible();
    await expect.poll(() => page.getByRole('img', { name: 'Controlled Wikimedia image' }).evaluate(image => image.naturalWidth)).toBe(1);
  }
  const other = await context.newPage();
  await other.goto(server.origin + '/');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByLabel('Email address')).toBeVisible();
  await expect(other.getByLabel('Email address')).toBeVisible();
  expect((await context.request.get(server.origin + '/api/courses')).status()).toBe(401);
  expect(errors).toEqual([]);
  expect(violations).toEqual([]);
  console.log('PASS direct/client lesson math, diagrams, Wikimedia images, and cross-tab logout without CSP violations');

  // Insert an unapproved script in the document response, as a markup injection would.
  // A script created from trusted runtime code can inherit trust under strict-dynamic.
  await page.route(server.origin + '/', async route => {
    if (!route.request().isNavigationRequest()) return route.continue();
    const response = await route.fetch();
    const body = (await response.text()).replace('</head>', '<script>window.unapprovedScriptRan = true</script></head>');
    await route.fulfill({ response, body });
  });
  await page.goto(server.origin + '/');
  expect(await page.evaluate(() => window.unapprovedScriptRan)).toBeUndefined();
  await expect.poll(() => violations.some(event => event.directive === 'script-src-elem' && event.blocked === 'inline')).toBe(true);
  console.log('PASS unapproved inline JavaScript is blocked');
  await context.close();
} finally {
  await browser?.close();
  await server.close();
}
