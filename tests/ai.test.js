// Unit tests for the AI layer with a MOCK embedding model (no download). Run with:  node tests/ai.test.js
const assert = require('assert');
require('../js/i18n.js'); require('../js/classify.js'); require('../js/logic.js'); require('../js/summary.js');
require('../js/ai-examples.js'); require('../js/ai-classify.js');
const PC = globalThis.PaatiCall;
const EVAL = require('./eval-set.js');
let n = 0;
async function ok(name, fn) { await fn(); n++; console.log('ok -', name); }

// Mock "model": bag of character trigrams hashed into 128 dims. Deterministic, good enough to test the plumbing.
let calls = 0;
function mockEmbed(texts) {
  calls++;
  return Promise.resolve(texts.map(t => {
    const v = new Array(128).fill(0), s = '  ' + t.toLowerCase().replace(/^query: /, '') + '  ';
    for (let i = 0; i + 3 <= s.length; i++) { let h = 0; for (const ch of s.substr(i, 3)) h = (h * 31 + ch.codePointAt(0)) >>> 0; v[h % 128] += 1; }
    return v;
  }));
}
const TINY = {
  q1: { yes: ['yes I took it', 'maathirai pottachu'], no: ['no I did not', 'maathirai podala'], unclear: ['who is this', 'hello hello'] },
  q3: { none: [['no pain', 'none']], mild: [['kaal valikkudhu', 'pain']], concerning: [['thala suthudhu', 'dizziness'], ['nenju valikkudhu', 'chest_pain']], unclear: [['who is this', 'none']] }
};

(async () => {
  await ok('classifier indexes examples in small batches and labels by nearest examples', async () => {
    const c = new PC.AIClassifier(mockEmbed, TINY, { k: 1, threshold: 0 });
    let progress = 0; c.onProgress = f => { progress = f; };
    await c.init();
    assert.strictEqual(c.ready, true); assert.strictEqual(progress, 1);
    const r = await c.classify('q1', 'maathirai pottachu ma');
    assert.strictEqual(r.label, 'yes'); assert.strictEqual(r.value, 'yes'); assert.strictEqual(r.engine, 'ai');
    assert.ok(r.confidence > 0.33 && r.confidence <= 1);
    const sum = Object.values(r.probs).reduce((a, b) => a + b, 0); assert.ok(Math.abs(sum - 1) < 1e-9);
    assert.strictEqual((await c.classify('q1', 'maathirai podala da')).label, 'no');
  });
  await ok('q3 severity + symptom, mapped to yes/no values', async () => {
    const c = await new PC.AIClassifier(mockEmbed, TINY, { k: 1, threshold: 0 }).init();
    const mild = await c.classify('q3', 'kaal valikkudhu ma');
    assert.strictEqual(mild.label, 'mild'); assert.strictEqual(mild.value, 'yes'); assert.strictEqual(mild.symptom, 'pain');
    const bad = await c.classify('q3', 'nenju romba valikkudhu');
    assert.strictEqual(bad.label, 'concerning'); assert.strictEqual(bad.symptom, 'chest_pain');
    assert.strictEqual(PC.severityToValue('none'), 'no'); assert.strictEqual(PC.severityToValue('unclear'), 'unclear');
  });
  await ok('low confidence becomes unclear; empty text never calls the model', async () => {
    const c = await new PC.AIClassifier(mockEmbed, TINY, { threshold: 1.01 }).init();
    assert.strictEqual((await c.classify('q1', 'maathirai pottachu')).label, 'unclear');
    const before = calls; const r = await c.classify('q1', '   ');
    assert.strictEqual(r.label, 'unclear'); assert.strictEqual(calls, before);
  });
  await ok('decide(): AI decides when confident, rules are the fallback, emergency words always win', () => {
    const ai = (label, value, conf, symptom) => ({ label, value, confidence: conf, symptom: symptom || null, engine: 'ai' });
    let d = PC.decide('q2', 'saapten', ai('yes', 'yes', 0.9));
    assert.strictEqual(d.engine, 'ai'); assert.strictEqual(d.value, 'yes');
    d = PC.decide('q2', 'illai', null);                              // model not loaded
    assert.strictEqual(d.engine, 'rules'); assert.strictEqual(d.value, 'no');
    d = PC.decide('q2', 'illai', ai('unclear', 'unclear', 0.3));     // model unsure -> rules
    assert.strictEqual(d.engine, 'rules'); assert.strictEqual(d.value, 'no');
    d = PC.decide('q1', 'hmm weather is hot', ai('unclear', 'unclear', 0.3));
    assert.strictEqual(d.value, 'unclear');
    d = PC.decide('q3', 'I fell down', ai('none', 'no', 0.8));        // model wrong -> safety keywords override
    assert.strictEqual(d.value, 'yes'); assert.strictEqual(d.emergency, true); assert.strictEqual(d.engine, 'rules-safety');
    d = PC.decide('q3', 'nenju valikkudhu', ai('concerning', 'yes', 0.8, 'chest_pain'));
    assert.strictEqual(d.emergency, true); assert.strictEqual(d.severity, 'concerning');
    d = PC.decide('q3', 'kaal valikkudhu', ai('mild', 'yes', 0.7, 'pain'));
    assert.strictEqual(d.emergency, false); assert.strictEqual(d.severity, 'mild');
  });
  await ok('status: mild complaint is amber, serious is red, emergency is red', () => {
    assert.strictEqual(PC.computeStatus({ q1: 'yes', q2: 'yes', q3: 'yes', q3Severity: 'mild' }), 'amber');
    assert.strictEqual(PC.computeStatus({ q1: 'yes', q2: 'yes', q3: 'yes', q3Severity: 'concerning' }), 'red');
    assert.strictEqual(PC.computeStatus({ q1: 'yes', q2: 'yes', q3: 'yes', q3Severity: 'mild', emergency: true }), 'red');
  });
  await ok('family summary in English and Tamil, labels AI-detected symptoms', () => {
    const elder = { id: 'k', name: 'Kamalam (sample)' };
    const calls = [
      { elderId: 'k', date: '2026-12-15', status: 'green', answers: { q1: 'yes', q2: 'yes', q3: 'no' } },
      { elderId: 'k', date: '2026-12-16', status: 'missed', answers: null },
      { elderId: 'k', date: '2026-12-17', status: 'red', answers: { q1: 'yes', q2: 'yes', q3: 'yes', q3Severity: 'concerning', q3Symptom: 'dizziness' } }
    ];
    const en = PC.familySummary(elder, calls, '2026-12-17', 'en');
    assert.ok(en.text.includes('answered 2 of 7 calls (1 missed)')); assert.ok(en.text.includes('dizziness (12-17)')); assert.ok(en.text.includes('108'));
    assert.ok(!en.text.includes('(sample)')); assert.strictEqual(en.usesAI, true);
    const ta = PC.familySummary(elder, calls, '2026-12-17', 'ta');
    assert.ok(ta.text.includes('தலைசுற்றல்')); assert.ok(ta.text.includes('108'));
    assert.strictEqual(PC.familySummary({ id: 'z', name: 'Z' }, [], '2026-12-17', 'en').usesAI, false);
  });
  await ok('evaluation set is separate from the labelled examples', () => {
    const ex = new Set();
    for (const q of Object.values(PC.AI_EXAMPLES)) for (const l of Object.values(q)) for (const e of l) ex.add((Array.isArray(e) ? e[0] : e).toLowerCase().trim());
    const all = EVAL.dev.concat(EVAL.test, EVAL.test2);
    assert.strictEqual(all.filter(r => ex.has(r[1].toLowerCase().trim())).length, 0);
    const labels = { q1: ['yes', 'no', 'unclear'], q2: ['yes', 'no', 'unclear'], q3: ['none', 'mild', 'concerning', 'unclear'] };
    for (const r of all) assert.ok(labels[r[0]].includes(r[2]), 'bad label ' + r);
  });
  console.log('\n' + n + ' AI test groups passed');
})().catch(e => { console.error(e); process.exit(1); });
