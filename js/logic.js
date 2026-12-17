/* Pure logic: status rules, escalation ladder, weekly summary, health-worker ordering. No DOM access. */
(function (root) {
  var PC = root.PaatiCall = root.PaatiCall || {};

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  PC.dayStr = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  PC.addDays = function (str, n) {
    var p = str.split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2] + n, 12, 0, 0);
    return PC.dayStr(d);
  };

  /* answers: { q1, q2, q3, emergency } ; null/undefined means the call was not answered. */
  PC.computeStatus = function (answers) {
    if (!answers) return 'missed';
    if (answers.emergency) return 'red';
    // the AI grades health replies: a mild complaint (e.g. "kaal valikkudhu", leg pain) is amber, anything else is red
    if (answers.q3 === 'yes' && answers.q3Severity === 'mild') return 'amber';
    if (answers.q3 === 'yes') return 'red';
    if (answers.q1 !== 'yes' || answers.q2 !== 'yes' || answers.q3 !== 'no') return 'amber';
    return 'green';
  };

  PC.callsFor = function (calls, elderId) {
    return calls.filter(function (c) { return c.elderId === elderId; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  };
  PC.latestCall = function (calls, elderId) {
    var l = PC.callsFor(calls, elderId); return l.length ? l[l.length - 1] : null;
  };
  PC.callOn = function (calls, elderId, date) {
    for (var i = 0; i < calls.length; i++) if (calls[i].elderId === elderId && calls[i].date === date) return calls[i];
    return null;
  };
  PC.missedStreak = function (calls, elderId) {
    var l = PC.callsFor(calls, elderId), n = 0;
    for (var i = l.length - 1; i >= 0; i--) { if (l[i].status === 'missed') n++; else break; }
    return n;
  };

  /* Escalation ladder from the Round-1 deck: family always gets the status;
     a red answer, or two missed calls in a row, also notifies the named neighbour. Returns notification stubs. */
  PC.escalate = function (elder, call, calls) {
    var out = [];
    function n(kind, to, extra) {
      var o = { kind: kind, to: to, elderId: elder.id, callDate: call.date, status: call.status };
      if (call.answers) o.answers = call.answers;
      for (var k in extra) o[k] = extra[k];
      out.push(o);
    }
    if (call.status === 'missed') {
      var streak = PC.missedStreak(calls, elder.id);
      if (streak >= 2) { n('missed_streak', 'family', { n: streak }); n('missed_streak', 'neighbour', { n: streak }); }
      else n('missed1', 'family', {});
    } else {
      n('daily', 'family', {});
      if (call.status === 'red') n('red', 'neighbour', {});
    }
    return out;
  };

  /* Summary of the 7 days ending at endDate (inclusive). One call per day per elder. */
  PC.weekSummary = function (calls, elderId, endDate) {
    var days = [], res = { days: days, answered: 0, med: 0, meal: 0, concern: 0, missed: 0, amber: 0, green: 0 };
    for (var i = 6; i >= 0; i--) {
      var d = PC.addDays(endDate, -i), c = PC.callOn(calls, elderId, d);
      days.push({ date: d, status: c ? c.status : 'none' });
      if (!c) continue;
      if (c.status === 'missed') { res.missed++; continue; }
      res.answered++;
      if (c.answers.q1 === 'yes') res.med++;
      if (c.answers.q2 === 'yes') res.meal++;
      if (c.status === 'red') res.concern++;
      if (c.status === 'amber') res.amber++;
      if (c.status === 'green') res.green++;
    }
    return res;
  };

  /* Simple rule-based priority for the health-worker list (not clinical triage). */
  PC.priority = function (calls, elderId) {
    var last = PC.latestCall(calls, elderId);
    if (!last) return { score: 0, reason: 'r_none', action: 'a_none', status: 'none', n: 0 };
    var streak = PC.missedStreak(calls, elderId);
    if (last.status === 'red') return { score: 4, reason: 'r_red', action: 'a_visit', status: 'red', n: 0 };
    if (streak >= 2) return { score: 4, reason: 'r_streak', action: 'a_visit', status: 'missed', n: streak };
    if (last.status === 'missed') return { score: 3, reason: 'r_missed', action: 'a_call', status: 'missed', n: 1 };
    if (last.status === 'amber') return { score: 2, reason: 'r_amber', action: 'a_watch', status: 'amber', n: 0 };
    return { score: 0, reason: 'r_ok', action: 'a_none', status: 'green', n: 0 };
  };

  if (typeof module !== 'undefined') module.exports = PC;
})(typeof globalThis !== 'undefined' ? globalThis : this);
