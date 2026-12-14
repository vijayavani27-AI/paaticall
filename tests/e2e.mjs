// End-to-end check with Playwright (optional dev tool, not needed to run the app).
//   npm i playwright-core   &&   python3 -m http.server 8123 &   &&   CHROME=/usr/bin/google-chrome node tests/e2e.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert';
const URL_ = process.env.URL || 'http://localhost:8123/';
const OUT = process.env.SHOTS || '../screenshots';
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, locale: 'en-IN' });
const page = await ctx.newPage();
const problems = [];
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') problems.push('console.' + m.type() + ': ' + m.text()); });
page.on('pageerror', e => problems.push('pageerror: ' + e.message));
page.on('requestfailed', r => problems.push('requestfailed: ' + r.url()));
page.on('dialog', d => d.accept());
const step = (s) => console.log('PASS -', s);

await page.goto(URL_); await page.waitForSelector('.elder-card');
assert.strictEqual(await page.locator('.elder-card').count(), 3); step('dashboard shows 3 synthetic sample elders');
assert.ok((await page.locator('.note').first().innerText()).toLowerCase().includes('synthetic')); step('sample-data notice visible');
await page.screenshot({ path: OUT + '/01-dashboard-en.png', fullPage: true });

// simulated call: Kamalam -> keypad yes, typed "illai", typed "I feel dizzy"
await page.click('[data-tab="call"]');
await page.selectOption('#simElder', { label: 'Kamalam (sample)' });
await page.click('[data-action="start"]');
await page.click('[data-action="key"][data-v="yes"]'); step('keypad answer to Q1');
await page.fill('#reply', 'illai'); await page.press('#reply', 'Enter'); step('typed Tamil-romanised "illai" for Q2');
await page.fill('#reply', 'I feel dizzy'); await page.press('#reply', 'Enter');
await page.waitForSelector('text=Call finished');
const result = await page.locator('main').innerText();
assert.ok(result.includes('Concern')); assert.ok(result.includes('To neighbour')); step('dizzy reply -> red status and neighbour message');
await page.screenshot({ path: OUT + '/02-simulated-call-result.png', fullPage: true });

// unclear reply -> retry prompt, then keypad fallback
await page.selectOption('#simElder', { label: 'Meenakshi (sample)' });
await page.click('.row [data-action="start"]');
await page.fill('#reply', 'the weather is hot'); await page.press('#reply', 'Enter');
await page.waitForSelector('text=Sorry, I did not catch that'); step('unclear reply triggers keypad fallback prompt');

// persistence across reload
await page.reload(); await page.click('[data-tab="dashboard"]'); await page.waitForSelector('.elder-card');
const kam = await page.locator('.elder-card', { hasText: 'Kamalam' }).innerText();
assert.ok(kam.includes('Concern')); step('today\'s call persisted in local storage after reload');

// no-answer path escalates
await page.click('[data-tab="call"]');
await page.selectOption('#simElder', { label: 'Rangasamy (sample)' });
await page.click('[data-action="noanswer"]');
await page.waitForSelector('text=Call finished');
assert.ok((await page.locator('main').innerText()).includes('To neighbour')); step('3rd missed call in a row notifies neighbour');

// register an elder (consent required)
await page.click('[data-tab="elders"]');
await page.fill('#f-name', 'Test Elder (synthetic)');
await page.click('#elderForm button[type=submit]');
assert.ok((await page.locator('#formErr').innerText()).length > 0); step('consent is required to register');
await page.check('#f-consent'); await page.click('#elderForm button[type=submit]');
await page.waitForSelector('text=Elder registered');
assert.strictEqual(await page.locator('.list .card').count(), 4); step('new elder registered');

// Tamil toggle + health worker list
await page.click('[data-action="lang"][data-lang="ta"]');
await page.click('[data-tab="health"]');
await page.waitForSelector('.tbl');
const rows = await page.locator('.tbl tbody tr').allInnerTexts();
assert.ok(rows[0].includes('Rangasamy') || rows[0].includes('Kamalam')); step('health-worker list sorted by priority (top: ' + rows[0].split('\t')[0] + ')');
assert.ok((await page.locator('h2').innerText()).includes('சுகாதார')); step('Tamil UI labels render');
await page.screenshot({ path: OUT + '/03-health-worker-list-ta.png', fullPage: true });
await page.click('[data-tab="dashboard"]');
await page.setViewportSize({ width: 390, height: 844 });
await page.screenshot({ path: OUT + '/04-dashboard-ta-mobile.png', fullPage: false });

console.log(problems.length ? 'CONSOLE PROBLEMS:\n' + problems.join('\n') : 'PASS - no console errors, warnings or failed requests');
await browser.close();
process.exit(problems.length ? 1 : 0);
