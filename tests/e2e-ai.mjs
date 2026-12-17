// End-to-end check of the REAL AI path in headless Chrome (downloads the models from Hugging Face on first run).
//   npm i playwright-core   &&   python3 -m http.server 8123 &   &&   CHROME=/usr/bin/google-chrome node tests/e2e-ai.mjs
// The microphone is faked with tests/fixtures/ta_maathirai.wav (Tamil text-to-speech audio of "மாத்திரை போட்டுட்டேன்", made with gTTS).
import { chromium } from 'playwright-core';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const URL_ = process.env.URL || 'http://localhost:8123/';
const OUT = process.env.SHOTS || path.join(HERE, '../../screenshots');
const WAV = process.env.WAV || path.join(HERE, 'fixtures/ta_maathirai.wav');
const EVAL = require('./eval-set.js');
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + WAV + '%noloop', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, locale: 'en-IN' });
await ctx.grantPermissions(['microphone']);
const page = await ctx.newPage();
const problems = [];
page.on('console', m => { if (m.type() === 'error') problems.push('console.error: ' + m.text()); });
page.on('pageerror', e => problems.push('pageerror: ' + e.message));
const step = s => console.log('PASS - ' + s);
const bubbles = () => page.locator('.bubble.user').allInnerTexts();
async function say(text) {
  const n = (await bubbles()).length;
  await page.fill('#reply', text); await page.press('#reply', 'Enter');
  await page.waitForFunction(k => document.querySelectorAll('.bubble.user').length > k, n, { timeout: 30000 });
  const b = await bubbles(); return b[b.length - 1];
}

await page.goto(URL_); await page.waitForSelector('.elder-card');
await page.click('[data-tab="call"]');
assert.ok(await page.locator('[data-action="ai-on"]').isVisible()); step('AI is opt-in: "Turn on AI understanding" button shown, keypad needs no download');
let t0 = Date.now();
await page.click('[data-action="ai-on"]');
await page.waitForSelector('.ai-status.loading', { timeout: 30000 }); step('model download progress is shown');
await page.waitForSelector('.ai-status.ready', { timeout: 600000 });
const firstLoad = Date.now() - t0;
const meta = await page.evaluate(() => ({ mb: PaatiCallApp.AI.clf.totalMB, ms: PaatiCallApp.AI.clf.loadMs }));
step('AI model ready (first load ' + (firstLoad / 1000).toFixed(1) + ' s, downloaded about ' + meta.mb + ' MB)');

// Call 1: Tanglish replies, understood by the model
await page.selectOption('#simElder', { label: 'Kamalam (sample)' });
await page.click('.row [data-action="start"]');
let b = await say('maathirai ellam pottachu ma');
assert.ok(/Heard as: yes/i.test(b) && b.includes('AI model'), b); step('Tanglish "maathirai ellam pottachu ma" -> Yes by AI model [' + b.split('\n').pop() + ']');
b = await say('innum onnum saapdala');
assert.ok(/Heard as: no/i.test(b) && b.includes('AI model'), b); step('Tanglish "innum onnum saapdala" -> No by AI model [' + b.split('\n').pop() + ']');
b = await say('kaal rendum valikkudhu');
assert.ok(b.includes('mild') && b.includes('AI model'), b); step('Tanglish "kaal rendum valikkudhu" -> mild complaint (pain) [' + b.split('\n').slice(-2).join(' | ') + ']');
await page.waitForSelector('text=Call finished');
let main = await page.locator('main').innerText();
assert.ok(main.includes('Please check')); step('mild complaint + no meal -> amber "Please check"');
await page.locator('.phone').scrollIntoViewIfNeeded();
await page.screenshot({ path: OUT + '/05-ai-call-tanglish.png', fullPage: true });

// Call 2: Tamil script, serious symptom
await page.selectOption('#simElder', { label: 'Meenakshi (sample)' });
await page.click('.row [data-action="start"]');
b = await say('ஆமா, காலைல மாத்திரை சாப்பிட்டேன்'); assert.ok(/Heard as: yes/i.test(b), b); step('Tamil "ஆமா, காலைல மாத்திரை சாப்பிட்டேன்" -> Yes [' + b.split('\n').pop() + ']');
b = await say('ரெண்டு இட்லி சாப்பிட்டேன்'); assert.ok(/Heard as: yes/i.test(b), b); step('Tamil "ரெண்டு இட்லி சாப்பிட்டேன்" -> Yes [' + b.split('\n').pop() + ']');
b = await say('தலை சுத்துது, மயக்கமா வருது'); assert.ok(b.includes('serious'), b); step('Tamil "தலை சுத்துது, மயக்கமா வருது" -> serious (' + b.split('\n').slice(-2).join(' | ') + ')');
await page.waitForSelector('text=Call finished');
main = await page.locator('main').innerText();
assert.ok(main.includes('Concern') && main.includes('To neighbour')); step('serious symptom -> red + neighbour alert');
await page.screenshot({ path: OUT + '/06-ai-call-tamil-red.png', fullPage: true });

// Call 3: spoken answer through the fake microphone -> Whisper in the browser -> AI model
await page.selectOption('#micEngine', 'whisper');
await page.selectOption('#simElder', { label: 'Rangasamy (sample)' });
await page.click('.row [data-action="start"]');
t0 = Date.now();
await page.click('[data-action="mic"]');
await page.waitForTimeout(4000);
await page.click('[data-action="mic"]');            // stop recording
await page.waitForFunction(() => document.querySelectorAll('.bubble.user').length > 0, null, { timeout: 600000 });
b = (await bubbles())[0];
assert.ok(b.includes('Whisper'), b);
step('fake-mic Tamil audio -> Whisper (in browser) -> "' + b.split('\n')[0].replace(/ → .*/, '') + '" -> ' + b.split('\n').slice(1).join(' | ') + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s incl. Whisper download)');
await page.screenshot({ path: OUT + '/07-whisper-speech-answer.png', fullPage: true });
await page.click('[data-action="key"][data-v="yes"]'); await page.click('[data-action="key"][data-v="no"]');
await page.waitForSelector('text=Call finished'); step('keypad still works in the same call');

// In-browser evaluation with the real model (same code path as the app)
const rows = { dev: EVAL.dev, test: EVAL.test, test2: EVAL.test2 };
const evalRes = await page.evaluate(async (rows) => {
  const PC = window.PaatiCall, A = PaatiCallApp.AI, out = {};
  for (const [k, list] of Object.entries(rows)) {
    let ai = 0, hy = 0, ru = 0, sev = 0, n3 = 0; const t0 = performance.now();
    for (const [q, text, label] of list) {
      const want = q === 'q3' ? PC.severityToValue(label) : label;
      const r = await A.classifier.classify(q, text), d = PC.decide(q, text, r);
      ai += r.value === want; hy += d.value === want; ru += PC.classify(q, text).value === want;
      if (q === 'q3') { n3++; sev += d.severity === label; }
    }
    out[k] = { n: list.length, ai_only: ai, hybrid: hy, rules_only: ru, q3_n: n3, q3_severity_hybrid: sev, ms_per_reply: Math.round((performance.now() - t0) / list.length) };
  }
  return out;
}, rows);
for (const [k, v] of Object.entries(evalRes)) console.log('EVAL(browser) ' + k + ': n=' + v.n + ' ai_only=' + v.ai_only + ' (' + (100 * v.ai_only / v.n).toFixed(1) + '%) hybrid=' + v.hybrid + ' (' + (100 * v.hybrid / v.n).toFixed(1) + '%) rules_only=' + v.rules_only + ' (' + (100 * v.rules_only / v.n).toFixed(1) + '%) q3_severity=' + v.q3_severity_hybrid + '/' + v.q3_n + ' ' + v.ms_per_reply + ' ms/reply');

// Dashboard family summary (English + Tamil)
await page.click('[data-tab="dashboard"]');
const sumTxt = await page.locator('.elder-card', { hasText: 'Kamalam' }).locator('.summary').innerText();
assert.ok(sumTxt.includes('pain')); step('family summary mentions the AI-detected symptom: "' + sumTxt.slice(0, 160) + '…"');
await page.locator('.elder-card', { hasText: 'Kamalam' }).screenshot({ path: OUT + '/08-family-summary-en.png' });
await page.click('[data-action="lang"][data-lang="ta"]');
await page.locator('.elder-card').first().screenshot({ path: OUT + '/09-family-summary-ta.png' });
await page.click('[data-action="lang"][data-lang="en"]');

// Reload: the model now comes from the browser cache
t0 = Date.now();
await page.reload(); await page.click('[data-tab="call"]');
await page.waitForSelector('.ai-status.ready', { timeout: 120000 });
step('after reload the AI loads again from the browser cache in ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
await page.setViewportSize({ width: 390, height: 844 });
await page.selectOption('#simElder', { label: 'Kamalam (sample)' });
await page.click('.row [data-action="start"]');
await say('saptachu kanna');
await page.screenshot({ path: OUT + '/10-ai-call-mobile.png', fullPage: false });
step('mobile layout screenshot');

console.log(problems.length ? 'CONSOLE PROBLEMS:\n' + problems.join('\n') : 'PASS - no console errors or page errors');
await browser.close();
process.exit(problems.length ? 1 : 0);
