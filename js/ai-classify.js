/* AI reply classifier (model-agnostic core).
   A multilingual sentence-embedding model turns the elder's reply into a vector; the reply gets the label of the labelled
   example replies (js/ai-examples.js) it is most similar to (top-k mean cosine similarity per label, softmax -> confidence).
   The embedding model itself is loaded by js/ai-engine.js (transformers.js in the browser) or by tests/eval-ai.mjs (Node).
   This file has no DOM or network code, so it can be unit-tested with a mock embedder. */
(function (root) {
  var PC = root.PaatiCall = root.PaatiCall || {};

  var DEFAULTS = { k: 3, temperature: 30, threshold: 0.35, prefix: '', charWeight: 0.3 };

  /* character n-grams (2-4) of the reply: helps with Tanglish spelling variants (saapten / saaptuten) and
     Tamil suffixes such as -ல / -வில்லை that carry the negation */
  function grams(text) {
    var s = ' ' + String(text || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim() + ' ', m = {}, n2 = 0;
    for (var n = 2; n <= 4; n++) for (var i = 0; i + n <= s.length; i++) { var g = s.substr(i, n); m[g] = (m[g] || 0) + 1; }
    for (var key in m) n2 += m[key] * m[key];
    return { m: m, len: Math.sqrt(n2) || 1 };
  }
  function gramSim(a, b) { var s = 0; for (var key in a.m) if (b.m[key]) s += a.m[key] * b.m[key]; return s / (a.len * b.len); }
  PC._grams = grams; PC._gramSim = gramSim;

  function dot(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  function norm(v) { var s = Math.sqrt(dot(v, v)) || 1; return v.map(function (x) { return x / s; }); }

  /* q3 severity -> the yes/no/unclear value the rest of the app understands ("yes" = there is a health concern) */
  PC.severityToValue = function (sev) { return sev === 'none' ? 'no' : sev === 'mild' || sev === 'concerning' ? 'yes' : 'unclear'; };

  /* embed(texts) -> Promise<number[][]> ; examples = PC.AI_EXAMPLES */
  PC.AIClassifier = function (embed, examples, opts) {
    this.embed = embed; this.examples = examples || PC.AI_EXAMPLES; this.ready = false; this.bank = {};
    this.opts = {}; for (var k in DEFAULTS) this.opts[k] = opts && opts[k] != null ? opts[k] : DEFAULTS[k];
  };
  PC.AIClassifier.prototype.init = function () {
    var self = this, items = [];
    Object.keys(self.examples).forEach(function (qid) {
      Object.keys(self.examples[qid]).forEach(function (label) {
        self.examples[qid][label].forEach(function (ex) {
          var text = Array.isArray(ex) ? ex[0] : ex, symptom = Array.isArray(ex) ? ex[1] : null;
          items.push({ qid: qid, label: label, text: text, symptom: symptom });
        });
      });
    });
    var texts = items.map(function (it) { return self.opts.prefix + it.text; }), vecs = [], B = 8;
    /* small batches: keeps memory low on phones and lets the UI report progress */
    function step(i) {
      if (i >= texts.length) return Promise.resolve(vecs);
      return self.embed(texts.slice(i, i + B)).then(function (v) { vecs = vecs.concat(v); if (self.onProgress) self.onProgress(Math.min(1, (i + B) / texts.length)); return step(i + B); });
    }
    return step(0).then(function (vecs) {
      items.forEach(function (it, i) { it.vec = norm(Array.from(vecs[i])); it.g = grams(it.text); (self.bank[it.qid] = self.bank[it.qid] || []).push(it); });
      self.ready = true; return self;
    });
  };
  /* -> { label, value, confidence, probs, symptom, nearest, engine: 'ai' } */
  PC.AIClassifier.prototype.classify = function (qid, text) {
    var self = this, o = self.opts;
    if (!String(text || '').trim()) return Promise.resolve({ label: 'unclear', value: 'unclear', confidence: 1, probs: {}, symptom: null, nearest: null, engine: 'ai' });
    return self.embed([o.prefix + String(text).trim()]).then(function (vecs) { return self.score(qid, norm(Array.from(vecs[0])), String(text)); });
  };
  PC.AIClassifier.prototype.score = function (qid, v, text) {
    var o = this.opts, bank = this.bank[qid] || [], byLabel = {}, g = grams(text || '');
    var scored = bank.map(function (it) { return { it: it, s: dot(v, it.vec) + (o.charWeight ? o.charWeight * gramSim(g, it.g) : 0) }; }).sort(function (a, b) { return b.s - a.s; });
    scored.forEach(function (x) { (byLabel[x.it.label] = byLabel[x.it.label] || []).push(x.s); });
    var labels = Object.keys(byLabel), raw = {}, max = -Infinity;
    labels.forEach(function (l) { var top = byLabel[l].slice(0, o.k); raw[l] = top.reduce(function (a, b) { return a + b; }, 0) / top.length; if (raw[l] > max) max = raw[l]; });
    var z = 0, probs = {};
    labels.forEach(function (l) { probs[l] = Math.exp((raw[l] - max) * o.temperature); z += probs[l]; });
    var best = null; labels.forEach(function (l) { probs[l] = probs[l] / z; if (!best || probs[l] > probs[best]) best = l; });
    var conf = probs[best], label = conf >= o.threshold ? best : 'unclear';
    var symptom = null;
    if (qid === 'q3' && (label === 'mild' || label === 'concerning')) {
      for (var i = 0; i < scored.length; i++) if (scored[i].it.label === label && scored[i].it.symptom && scored[i].it.symptom !== 'none') { symptom = scored[i].it.symptom; break; }
    }
    return {
      label: label, top: best, value: qid === 'q3' ? PC.severityToValue(label) : label, confidence: conf, probs: probs, symptom: symptom,
      nearest: scored.length ? { text: scored[0].it.text, label: scored[0].it.label, sim: scored[0].s } : null, engine: 'ai'
    };
  };

  /* Combine the AI result with the keyword rules (js/classify.js).
     - the AI decides when it is confident;
     - otherwise the keyword rules decide (offline fallback);
     - emergency keywords (fall, chest pain, breathing) always raise the flag, whatever the AI says (safety net).
     ai may be null (model not loaded / failed) -> rules only. Returns { value, emergency, engine, confidence, severity, symptom, ai, rules } */
  PC.decide = function (qid, text, ai) {
    var rules = PC.classify(qid, text), out;
    var urgent = PC.AI_URGENT || [];
    if (ai && ai.label !== 'unclear') {
      out = { value: ai.value, engine: 'ai', confidence: ai.confidence, severity: qid === 'q3' ? ai.label : null, symptom: ai.symptom };
      out.emergency = !!rules.emergency || (qid === 'q3' && ai.label === 'concerning' && urgent.indexOf(ai.symptom) !== -1);
      if (rules.emergency && qid === 'q3' && ai.label !== 'concerning') { out.value = 'yes'; out.severity = 'concerning'; out.engine = 'rules-safety'; }
    } else if (rules.value !== 'unclear' || rules.emergency) {
      out = { value: rules.value, engine: 'rules', confidence: null, emergency: !!rules.emergency, symptom: ai ? ai.symptom : null };
      if (qid === 'q3') out.severity = rules.value === 'no' ? 'none' : rules.value === 'yes' ? 'concerning' : 'unclear';
    } else {
      out = { value: 'unclear', engine: ai ? 'ai' : 'rules', confidence: ai ? ai.confidence : null, emergency: false, severity: qid === 'q3' ? 'unclear' : null, symptom: null };
    }
    out.ai = ai || null; out.rules = rules;
    return out;
  };
  if (typeof module !== 'undefined') module.exports = PC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
