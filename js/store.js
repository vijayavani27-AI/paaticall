/* Local-storage persistence + synthetic sample data. Everything stays in this browser. */
(function (root) {
  var PC = root.PaatiCall = root.PaatiCall || {};
  var KEY = 'paaticall.v1';
  var uid = 0;
  function nid(p) { uid++; return p + Date.now().toString(36) + uid; }
  PC.newId = nid;

  // Synthetic people. Names, villages and numbers are invented; phone numbers are deliberately fake.
  var SAMPLE = [
    { name: 'Kamalam (sample)', village: 'Sample Village A', phone: '+91 00000 00001', lang: 'ta', callTime: '08:30', meds: ['08:00', '20:00'],
      family: { name: 'Sample Son', phone: '+91 00000 10001' }, neighbour: { name: 'Sample Neighbour A', phone: '+91 00000 20001' },
      history: ['G', 'G', 'G', 'A1', 'G', 'G', 'G'] },
    { name: 'Rangasamy (sample)', village: 'Sample Village A', phone: '+91 00000 00002', lang: 'ta', callTime: '09:00', meds: ['09:00'],
      family: { name: 'Sample Daughter', phone: '+91 00000 10002' }, neighbour: { name: 'Sample Neighbour B', phone: '+91 00000 20002' },
      history: ['G', 'G', 'A1', 'G', 'A2', 'M', 'M'] },
    { name: 'Meenakshi (sample)', village: 'Sample Village B', phone: '+91 00000 00003', lang: 'en', callTime: '18:00', meds: ['07:30', '19:00'],
      family: { name: 'Sample Son', phone: '+91 00000 10003' }, neighbour: { name: 'Sample Neighbour C', phone: '+91 00000 20003' },
      history: ['G', 'A1', 'G', 'G', 'R', 'G', 'A2'] }
  ];
  var CODE = {
    G: { q1: 'yes', q2: 'yes', q3: 'no' }, A1: { q1: 'no', q2: 'yes', q3: 'no' }, A2: { q1: 'yes', q2: 'no', q3: 'no' },
    R: { q1: 'yes', q2: 'yes', q3: 'yes' }, M: null
  };

  PC.makeCall = function (elderId, date, time, answers) {
    return { id: nid('c'), elderId: elderId, date: date, time: time, answers: answers || null, status: PC.computeStatus(answers || null) };
  };

  /* Add (or replace, for a retry on the same day) a call, then run the escalation ladder. */
  PC.recordCall = function (state, call) {
    var elder = state.elders.filter(function (e) { return e.id === call.elderId; })[0];
    state.calls = state.calls.filter(function (c) { return !(c.elderId === call.elderId && c.date === call.date); });
    state.calls.push(call);
    var stubs = PC.escalate(elder, call, state.calls), made = [];
    stubs.forEach(function (s) {
      s.id = nid('n'); s.ts = call.date + ' ' + call.time;
      state.outbox.push(s); made.push(s);
    });
    return made;
  };

  PC.seed = function () {
    var today = PC.dayStr(new Date());
    var st = { version: 1, ui: { lang: 'en', tab: 'dashboard' }, elders: [], calls: [], outbox: [], sample: true };
    SAMPLE.forEach(function (s) {
      var e = { id: nid('e'), name: s.name, village: s.village, phone: s.phone, lang: s.lang, callTime: s.callTime, meds: s.meds, family: s.family, neighbour: s.neighbour, consent: true, sample: true };
      st.elders.push(e);
      s.history.forEach(function (code, i) {
        var date = PC.addDays(today, -(7 - i));
        PC.recordCall(st, PC.makeCall(e.id, date, s.callTime, CODE[code] ? JSON.parse(JSON.stringify(CODE[code])) : null));
      });
    });
    return st;
  };

  PC.load = function () {
    try {
      var raw = root.localStorage.getItem(KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.version === 1 && Array.isArray(s.elders) && Array.isArray(s.calls) && Array.isArray(s.outbox)) return s;
      }
    } catch (e) { /* fall through to fresh sample data */ }
    var fresh = PC.seed(); PC.save(fresh); return fresh;
  };
  PC.save = function (state) {
    try { root.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked: app still works for this session */ }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
