/* Family summary in English and Tamil, written from the calls stored in this browser.
   Honest label: the sentences come from a fixed template (not a language model). The only AI part is the symptom wording,
   which comes from the AI classifier's reading of the elder's own reply (stored on each call as answers.q3Symptom). */
(function (root) {
  var PC = root.PaatiCall = root.PaatiCall || {};
  var SYM = {
    en: { pain: 'pain', headache: 'headache', tiredness: 'tiredness', cold: 'cold / cough', dizziness: 'dizziness', chest_pain: 'chest pain', breathless: 'difficulty breathing', fall: 'a fall', fever: 'fever' },
    ta: { pain: 'வலி', headache: 'தலைவலி', tiredness: 'சோர்வு', cold: 'சளி / இருமல்', dizziness: 'தலைசுற்றல்', chest_pain: 'நெஞ்சுவலி', breathless: 'மூச்சுத் திணறல்', fall: 'கீழே விழுந்தது', fever: 'காய்ச்சல்' }
  };
  PC.symptomName = function (s, lang) { var m = SYM[lang === 'ta' ? 'ta' : 'en']; return m[s] || s; };

  function fill(s, v) { return s.replace(/\{(\w+)\}/g, function (_, k) { return v[k] == null ? '' : v[k]; }); }
  var TPL = {
    en: {
      none: 'No calls are stored for {name} this week yet.',
      week: 'This week {name} answered {a} of 7 calls{missedTxt}.', missed: ' ({m} missed)',
      habits: 'Medicine was taken on {med} of {a} answered days and meals on {meal} of {a}.',
      complaints: 'Health complaints heard on the calls: {list}.', noComplaints: 'No pain or dizziness was reported on the answered calls.',
      today_red: 'Today {name} reported a concern ({what}). Please call now; in an emergency dial 108.',
      today_amber: 'Today\'s answers need a quick check ({what}). A short call today would help.',
      today_green: 'Today {name} is okay.', today_missed: '{name} has not answered today\'s call.',
      streak: '{n} calls in a row were missed, so please call or ask the neighbour to visit.',
      today_none: 'Today\'s call has not happened yet.'
    },
    ta: {
      none: 'இந்த வாரம் {name} அவர்களுக்கு இன்னும் அழைப்புகள் எதுவும் சேமிக்கப்படவில்லை.',
      week: 'இந்த வாரம் {name} 7 அழைப்புகளில் {a} அழைப்புகளுக்குப் பதில் அளித்தார்{missedTxt}.', missed: ' ({m} அழைப்புகள் தவறின)',
      habits: 'பதில் அளித்த {a} நாட்களில் {med} நாட்கள் மாத்திரை எடுத்தார், {meal} நாட்கள் சாப்பிட்டார்.',
      complaints: 'அழைப்புகளில் சொன்ன உடல்நலக் குறைகள்: {list}.', noComplaints: 'பதில் அளித்த அழைப்புகளில் வலி அல்லது தலைசுற்றல் எதுவும் சொல்லவில்லை.',
      today_red: 'இன்று {name} ஒரு உடல்நலக் குறையைச் சொன்னார் ({what}). உடனே அழையுங்கள்; அவசரம் என்றால் 108-ஐ அழைக்கவும்.',
      today_amber: 'இன்றைய பதில்களைச் சரிபார்க்க வேண்டும் ({what}). இன்று ஒரு சிறிய அழைப்பு உதவும்.',
      today_green: 'இன்று {name} நலமாக இருக்கிறார்.', today_missed: '{name} இன்றைய அழைப்புக்குப் பதில் அளிக்கவில்லை.',
      streak: 'தொடர்ந்து {n} அழைப்புகள் தவறின; தயவுசெய்து அழையுங்கள் அல்லது அண்டை வீட்டாரைப் பார்க்கச் சொல்லுங்கள்.',
      today_none: 'இன்றைய அழைப்பு இன்னும் நடக்கவில்லை.'
    }
  };
  var WHAT = {
    en: { med_no: 'medicine not taken', meal_no: 'has not eaten', unclear: 'some answers were unclear', mild: 'mild {s}', concern: '{s}', concern_generic: 'pain / dizziness' },
    ta: { med_no: 'மாத்திரை எடுக்கவில்லை', meal_no: 'சாப்பிடவில்லை', unclear: 'சில பதில்கள் தெளிவில்லை', mild: 'லேசான {s}', concern: '{s}', concern_generic: 'வலி / தலைசுற்றல்' }
  };
  function what(a, lang) {
    var W = WHAT[lang], parts = [];
    if (a.q3 === 'yes') parts.push(a.q3Symptom ? fill(a.q3Severity === 'mild' ? W.mild : W.concern, { s: PC.symptomName(a.q3Symptom, lang) }) : W.concern_generic);
    if (a.q1 === 'no') parts.push(W.med_no);
    if (a.q2 === 'no') parts.push(W.meal_no);
    if (a.q1 === 'unclear' || a.q2 === 'unclear' || a.q3 === 'unclear') parts.push(W.unclear);
    return parts.join(', ');
  }

  /* -> { text, usesAI } */
  PC.familySummary = function (elder, calls, endDate, lang) {
    lang = lang === 'ta' ? 'ta' : 'en';
    var T = TPL[lang], name = String(elder.name || '').replace(/\s*\((sample|மாதிரி)\)\s*$/i, '');
    var w = PC.weekSummary(calls, elder.id, endDate);
    if (!w.answered && !w.missed) return { text: fill(T.none, { name: name }), usesAI: false };
    var out = [fill(T.week, { name: name, a: w.answered, missedTxt: w.missed ? fill(T.missed, { m: w.missed }) : '' })];
    if (w.answered) out.push(fill(T.habits, { a: w.answered, med: w.med, meal: w.meal }));
    var list = [], usesAI = false;
    w.days.forEach(function (d) {
      var c = PC.callOn(calls, elder.id, d.date);
      if (!c || !c.answers || c.answers.q3 !== 'yes') return;
      var s = c.answers.q3Symptom ? PC.symptomName(c.answers.q3Symptom, lang) : WHAT[lang].concern_generic;
      if (c.answers.q3Symptom) usesAI = true;
      list.push(s + ' (' + d.date.slice(5) + ')');
    });
    if (w.answered) out.push(list.length ? fill(T.complaints, { list: list.join(', ') }) : T.noComplaints);
    var today = PC.callOn(calls, elder.id, endDate), streak = PC.missedStreak(calls, elder.id);
    if (!today) out.push(T.today_none);
    else if (today.status === 'missed') out.push(fill(T.today_missed, { name: name }));
    else out.push(fill(T['today_' + today.status], { name: name, what: what(today.answers, lang) }));
    if (streak >= 2) out.push(fill(T.streak, { n: streak }));
    return { text: out.join(' '), usesAI: usesAI };
  };
  if (typeof module !== 'undefined') module.exports = PC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
