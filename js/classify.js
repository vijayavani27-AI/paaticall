/* Tiny keyword classifier: turns a typed/spoken reply (English, Tamil script, romanised Tamil) into yes / no / unclear.
   It is deliberately simple and conservative: when it is unsure it returns "unclear" so the call falls back to the keypad. */
(function (root) {
  var PC = root.PaatiCall = root.PaatiCall || {};

  // whole-word matches (latin) ; substring matches (Tamil script / romanised suffixes)
  var NEG_WORDS = ['no', 'not', 'nope', 'never', 'didnt', "didn't", 'dont', "don't", 'nahi', 'illai', 'illa', 'ille', 'illaiyae'];
  var NEG_SUBS = ['இல்லை', 'இல்ல', 'வில்லை', 'வில்ல', 'villai', 'podala', 'saapdala', 'saapidala', 'pottukala'];
  var YES_WORDS = ['yes', 'yeah', 'yep', 'ya', 'ok', 'okay', 'sure', 'took', 'taken', 'ate', 'eaten', 'had', 'done', 'aam', 'aama', 'aamam', 'amam', 'aachu', 'aachchu', 'potten', 'pottaen', 'saapten', 'saptaen', 'saapitten', 'sapten'];
  var YES_SUBS = ['ஆம்', 'ஆமா', 'ஆமாம்', 'சரி', 'போட்டேன்', 'சாப்பிட்டேன்', 'எடுத்தேன்', 'ஆச்சு', 'ஆச்சி'];
  var PAIN_WORDS = ['pain', 'hurt', 'hurts', 'ache', 'aching', 'dizzy', 'dizziness', 'giddy', 'fever', 'weak', 'weakness', 'vali', 'mayakkam', 'sutthuthu', 'suthuthu', 'jwaram'];
  var PAIN_SUBS = ['வலி', 'மயக்கம்', 'தலைசுற்', 'தலை சுற்', 'சுத்து', 'சோர்வு', 'காய்ச்சல்'];
  var EMERG_WORDS = ['fell', 'fall', 'fallen', 'bleeding', 'unconscious', 'help', 'breathless', 'vizhunthen', 'vizhunthuten', 'nenju', 'moochu'];
  var EMERG_SUBS = ['விழுந்த', 'நெஞ்சு', 'மூச்சு', 'உதவி', 'chest pain', "can't breathe", 'cant breathe', 'short of breath'];

  function tokens(text) {
    return String(text || '').toLowerCase().replace(/[’‘]/g, "'").split(/[\s,.;:!?()"]+/).filter(Boolean);
  }
  function hasWord(toks, list) { return toks.some(function (t) { return list.indexOf(t) !== -1; }); }
  function hasSub(low, list) { return list.some(function (s) { return low.indexOf(s) !== -1; }); }

  function isNegTok(t) { return NEG_WORDS.indexOf(t) !== -1 || NEG_SUBS.some(function (x) { return t.indexOf(x) !== -1; }); }
  function isPainTok(t) { return PAIN_WORDS.indexOf(t) !== -1 || PAIN_SUBS.some(function (x) { return t.indexOf(x) !== -1; }); }
  function negatesAllPain(toks) {
    var found = false;
    for (var i = 0; i < toks.length; i++) {
      if (!isPainTok(toks[i])) continue;
      found = true;
      var near = false;
      for (var j = Math.max(0, i - 2); j <= Math.min(toks.length - 1, i + 2); j++) if (j !== i && isNegTok(toks[j])) near = true;
      if (!near) return false;
    }
    return found;
  }

  /* classify(questionId, text) -> { value: 'yes'|'no'|'unclear', emergency: boolean }
     q1 = medicine, q2 = meal (yes = good), q3 = pain/dizziness (yes = concern). */
  PC.classify = function (qid, text) {
    var low = String(text || '').toLowerCase();
    var toks = tokens(text);
    if (!toks.length) return { value: 'unclear', emergency: false };
    var neg = hasWord(toks, NEG_WORDS) || hasSub(low, NEG_SUBS);
    var yes = hasWord(toks, YES_WORDS) || hasSub(low, YES_SUBS);
    var emerg = hasWord(toks, EMERG_WORDS) || hasSub(low, EMERG_SUBS);
    var pain = hasWord(toks, PAIN_WORDS) || hasSub(low, PAIN_SUBS);
    if (qid === 'q3') {
      var concern = emerg || pain;
      if (concern && neg) {
        // "no pain" / "வலி இல்லை": every pain word must sit right next to a negation, and no emergency words
        if (!emerg && negatesAllPain(toks)) return { value: 'no', emergency: false };
        return { value: 'unclear', emergency: false };   // e.g. "no pain but I fell" -> let the keypad decide
      }
      if (concern) return { value: 'yes', emergency: emerg };
      if (neg) return { value: 'no', emergency: false };
      if (yes) return { value: 'yes', emergency: false };
      return { value: 'unclear', emergency: false };
    }
    // q1 / q2: an emergency word is still surfaced
    if (emerg && !neg) return { value: 'unclear', emergency: true };
    if (neg && yes) return { value: 'unclear', emergency: false };
    if (neg) return { value: 'no', emergency: false };
    if (yes) return { value: 'yes', emergency: false };
    return { value: 'unclear', emergency: false };
  };
  if (typeof module !== 'undefined') module.exports = PC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
