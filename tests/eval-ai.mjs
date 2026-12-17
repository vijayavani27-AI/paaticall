// Measures the reply classifier on tests/eval-set.js by really running the embedding model (transformers.js in Node, CPU).
//   cd tests && npm i @huggingface/transformers   (or set NODE_PATH)   then:   node tests/eval-ai.mjs [model] [split]
import { createRequire } from 'node:module';
import { pipeline, env } from '@huggingface/transformers';
const require = createRequire(import.meta.url);
require('../js/i18n.js'); require('../js/classify.js'); require('../js/ai-examples.js'); require('../js/ai-classify.js');
const PC = globalThis.PaatiCall;
const EVAL = require('./eval-set.js');
const MODEL = process.argv[2] || 'Xenova/multilingual-e5-small';
const SPLIT = process.argv[3] || 'test';
const T = Number(process.env.TEMP || 30), THR = Number(process.env.THR || 0.35), K = Number(process.env.K || 3), W = Number(process.env.W ?? 0.3);
const prefix = /e5/.test(MODEL) ? 'query: ' : '';
const t0 = Date.now();
const fe = await pipeline('feature-extraction', MODEL, { dtype: 'q8', session_options: { intraOpNumThreads: 1, interOpNumThreads: 1 } });
const embed = async (texts) => { const out = await fe(texts, { pooling: 'mean', normalize: true }); return out.tolist(); };
const clf = new PC.AIClassifier(embed, PC.AI_EXAMPLES, { prefix, temperature: T, threshold: THR, k: K, charWeight: W });
await clf.init();
const loadMs = Date.now() - t0;
// sanity: no eval sentence is also an example
const exTexts = new Set(); for (const q of Object.values(PC.AI_EXAMPLES)) for (const l of Object.values(q)) for (const e of l) exTexts.add((Array.isArray(e) ? e[0] : e).toLowerCase().trim());
const rows = SPLIT === 'tune' ? EVAL.dev.concat(EVAL.test) : EVAL[SPLIT];
const overlap = rows.filter(r => exTexts.has(r[1].toLowerCase().trim()));
const toValue = (q, lab) => q === 'q3' ? PC.severityToValue(lab) : lab;
const stats = { ai: 0, aiSev: 0, rules: 0, hybrid: 0, hybridSev: 0 }; const byLang = {}; const errors = [];
const t1 = Date.now();
for (const [q, text, label, lang] of rows) {
  const ai = await clf.classify(q, text);
  const h = PC.decide(q, text, ai);
  const r = PC.classify(q, text);
  const want = toValue(q, label);
  const okAI = ai.value === want, okR = r.value === want, okH = h.value === want;
  stats.ai += okAI; stats.rules += okR; stats.hybrid += okH;
  if (q === 'q3') { stats.aiSev += ai.label === label; stats.hybridSev += (h.severity === label); }
  const b = byLang[lang] = byLang[lang] || { n: 0, ai: 0, rules: 0, hybrid: 0 }; b.n++; b.ai += okAI; b.rules += okR; b.hybrid += okH;
  if (!okH || !okAI) errors.push(q + ' | ' + text + ' | want ' + label + ' | ai ' + ai.label + ' (' + ai.confidence.toFixed(2) + ') | rules ' + r.value + ' | hybrid ' + h.value + '/' + h.engine);
}
const n = rows.length, nq3 = rows.filter(r => r[0] === 'q3').length, pct = x => (100 * x / n).toFixed(1) + '%';
const res = { model: MODEL, split: SPLIT, n, nq3, overlapWithExamples: overlap.length, loadAndIndexMs: loadMs, msPerReply: Math.round((Date.now() - t1) / n), params: { T, THR, K, W },
  accuracy_value: { ai_only: pct(stats.ai), rules_only: pct(stats.rules), hybrid: pct(stats.hybrid) },
  q3_severity_accuracy: { ai_only: (100 * stats.aiSev / nq3).toFixed(1) + '%', hybrid: (100 * stats.hybridSev / nq3).toFixed(1) + '%' },
  byLang: Object.fromEntries(Object.entries(byLang).map(([k, v]) => [k, { n: v.n, ai: v.ai, rules: v.rules, hybrid: v.hybrid }])) };
console.log(JSON.stringify(res, null, 1));
if (process.env.ERR) console.log(errors.join('\n'));
