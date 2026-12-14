/* UI layer: renders tabs, handles clicks, drives the simulated call. Plain DOM, no dependencies. */
(function () {
  var PC = window.PaatiCall, t = PC.t;
  var state = PC.load();
  var sim = null;        // in-progress simulated call
  var flash = '';        // one-shot message
  var TABS = ['dashboard', 'call', 'elders', 'health', 'outbox', 'about'];
  var QS = ['q1', 'q2', 'q3'];

  PC.setLang(state.ui.lang);

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function today() { return PC.dayStr(new Date()); }
  function nowTime() { var d = new Date(); return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(); }
  function elderById(id) { return state.elders.filter(function (e) { return e.id === id; })[0]; }
  function save() { PC.save(state); }

  var ICON = { green: '✓', amber: '!', red: '✕', missed: '–', none: '·' };
  function badge(status) {
    return '<span class="badge s-' + status + '"><span aria-hidden="true">' + ICON[status] + '</span> ' + esc(t('st_' + status)) + '</span>';
  }

  function details(answers) {
    if (!answers) return '';
    var parts = [t('med_' + answers.q1), t('meal_' + answers.q2), t('pain_' + answers.q3)];
    if (answers.emergency) parts.push(t('flag_emergency'));
    return parts.join('; ');
  }
  function lineFor(elder, call) {
    if (!call) return t('line_none');
    if (call.status === 'missed') return t('line_missed', { name: elder.name });
    return t('line_' + call.status, { name: elder.name, details: details(call.answers) });
  }

  /* ---------- views ---------- */
  function viewDashboard() {
    if (!state.elders.length) return '<p class="empty">' + esc(t('no_elders')) + '</p>';
    var td = today(), counts = { green: 0, amber: 0, red: 0, missed: 0, none: 0 };
    var cards = state.elders.map(function (e) {
      var call = PC.callOn(state.calls, e.id, td), st = call ? call.status : 'none';
      counts[st]++;
      var w = PC.weekSummary(state.calls, e.id, td);
      var strip = w.days.map(function (d) {
        return '<li class="day s-' + d.status + '" title="' + esc(d.date + ' · ' + t('st_' + d.status)) + '"><span class="ic" aria-hidden="true">' + ICON[d.status] + '</span><span class="dl">' + esc(d.date.slice(5)) + '</span><span class="sr">' + esc(t('st_' + d.status)) + '</span></li>';
      }).join('');
      var stats = w.answered + w.missed === 0 ? '<p class="muted">' + esc(t('no_data')) + '</p>' :
        '<dl class="stats">' +
        '<div><dt>' + esc(t('w_answered')) + '</dt><dd>' + w.answered + ' ' + esc(t('of')) + ' 7</dd></div>' +
        '<div><dt>' + esc(t('w_med')) + '</dt><dd>' + w.med + ' ' + esc(t('of')) + ' ' + w.answered + '</dd></div>' +
        '<div><dt>' + esc(t('w_meal')) + '</dt><dd>' + w.meal + ' ' + esc(t('of')) + ' ' + w.answered + '</dd></div>' +
        '<div><dt>' + esc(t('w_concern')) + '</dt><dd>' + w.concern + '</dd></div>' +
        '<div><dt>' + esc(t('w_missed')) + '</dt><dd>' + w.missed + '</dd></div></dl>';
      return '<article class="card elder-card s-border-' + st + '" data-elder="' + esc(e.id) + '">' +
        '<header><h3>' + esc(e.name) + '</h3>' + badge(st) + '</header>' +
        '<p class="meta">' + esc(e.village || '') + ' · ' + esc(t('call_time')) + ' ' + esc(e.callTime) + '</p>' +
        '<p class="oneliner">' + esc(t('today')) + ': ' + esc(lineFor(e, call)) + '</p>' +
        '<h4>' + esc(t('last7')) + '</h4><ol class="strip">' + strip + '</ol>' +
        '<h4>' + esc(t('week_summary')) + '</h4>' + stats +
        '<p class="meta ladder"><strong>' + esc(t('ladder')) + ':</strong> ' + esc(t('ladder_txt', { family: e.family.name || '-', neighbour: e.neighbour.name || '-' })) + '</p>' +
        '</article>';
    }).join('');
    var sum = ['green', 'amber', 'red', 'missed', 'none'].map(function (k) { return '<li>' + badge(k) + ' <strong>' + counts[k] + '</strong></li>'; }).join('');
    return '<h2>' + esc(t('tab_dashboard')) + '</h2>' +
      (state.sample ? '<p class="note">' + esc(t('sample_note')) + '</p>' : '') +
      '<h3 class="sub">' + esc(t('counts_title')) + '</h3><ul class="counts">' + sum + '</ul>' +
      '<div class="grid">' + cards + '</div>';
  }

  function viewCall() {
    var opts = state.elders.map(function (e) { return '<option value="' + esc(e.id) + '"' + (sim && sim.elderId === e.id ? ' selected' : '') + '>' + esc(e.name) + '</option>'; }).join('');
    var head = '<h2>' + esc(t('call_title')) + '</h2><p class="note">' + esc(t('call_intro')) + '</p>';
    if (!state.elders.length) return head + '<p class="empty">' + esc(t('no_elders')) + '</p>';
    var pick = '<div class="row"><label for="simElder">' + esc(t('choose_elder')) + '</label><select id="simElder">' + opts + '</select>' +
      '<button type="button" class="btn primary" data-action="start">' + esc(t('start_call')) + '</button>' +
      '<button type="button" class="btn" data-action="noanswer">' + esc(t('no_answer')) + '</button></div>' +
      '<label class="check"><input type="checkbox" id="speak"' + (sim && sim.speak ? ' checked' : '') + '> ' + esc(t('speak')) + '</label>';
    if (!sim) return head + pick;
    var elder = elderById(sim.elderId), L = elder.lang;
    var phone = '<div class="phone" aria-live="polite"><div class="phone-bar">📞 ' + esc(elder.name) + ' · ' + esc(elder.phone) + ' · ' + esc(L === 'ta' ? t('lang_ta') : t('lang_en')) + '</div><div class="bubbles">';
    phone += '<div class="bubble bot">' + esc(t('greet', { name: elder.name }, L)) + '</div>';
    for (var i = 0; i < sim.log.length; i++) {
      var g = sim.log[i];
      if (g.kind === 'q') phone += '<div class="bubble bot"><small>' + esc(t('q_label', null, L)) + ' ' + g.n + '</small> ' + esc(t(g.qid, null, L)) + '</div>';
      else if (g.kind === 'a') phone += '<div class="bubble user">' + esc(g.text) + ' <small>→ ' + esc(t('heard') + ': ' + t('ans_' + g.value)) + (g.emergency ? ' ⚠ ' + esc(t('flag_emergency')) : '') + '</small></div>';
      else if (g.kind === 'retry') phone += '<div class="bubble bot">' + esc(t('retry', null, L)) + '</div>';
    }
    if (sim.done) {
      phone += '<div class="bubble bot">' + esc(t('bye', null, L)) + '</div></div></div>';
      var call = sim.result, msgs = sim.msgs.map(function (m) { return '<li>' + esc(renderMsg(m)) + '</li>'; }).join('');
      return head + pick + phone + '<section class="card"><h3>' + esc(t('call_over')) + '</h3><p>' + esc(t('saved_as')) + ': ' + badge(call.status) + '</p>' +
        '<p>' + esc(lineFor(elder, call)) + '</p><h4>' + esc(t('new_msgs')) + '</h4><ul class="msgs">' + msgs + '</ul>' +
        '<button type="button" class="btn" data-action="start">' + esc(t('call_again')) + '</button></section>';
    }
    phone += '</div></div>';
    var controls = '<div class="keypad"><button type="button" class="btn key" data-action="key" data-v="yes">' + esc(t('press1', null, L)) + '</button>' +
      '<button type="button" class="btn key" data-action="key" data-v="no">' + esc(t('press2', null, L)) + '</button></div>' +
      '<form id="replyForm" class="row" autocomplete="off"><label for="reply">' + esc(t('or_type')) + '</label>' +
      '<input id="reply" type="text" placeholder="' + esc(t('reply_ph')) + '"><button class="btn" type="submit">' + esc(t('send_reply')) + '</button></form>';
    return head + pick + phone + controls;
  }

  function viewElders() {
    var list = state.elders.map(function (e) {
      var n = PC.callsFor(state.calls, e.id).length;
      return '<li class="card"><div><strong>' + esc(e.name) + '</strong> · ' + esc(e.village || '') + '<br><span class="meta">' + esc(e.phone) + ' · ' + esc(e.lang === 'ta' ? t('lang_ta') : t('lang_en')) + ' · ' + esc(t('call_time')) + ' ' + esc(e.callTime) + ' · ' + n + ' ' + esc(t('calls_stored')) + '</span><br>' +
        '<span class="meta">' + esc(t('ladder_txt', { family: e.family.name || '-', neighbour: e.neighbour.name || '-' })) + '</span></div>' +
        '<button type="button" class="btn danger" data-action="remove" data-id="' + esc(e.id) + '">' + esc(t('remove')) + '</button></li>';
    }).join('');
    var form = '<form id="elderForm" class="card form" novalidate><h3>' + esc(t('add_title')) + '</h3>' +
      field('f_name', 'name', 'text', true) + field('f_phone', 'phone', 'tel') + field('village_lbl', 'village', 'text') +
      '<div class="f"><label for="f-lang">' + esc(t('f_lang')) + '</label><select id="f-lang" name="lang"><option value="ta">தமிழ் (Tamil)</option><option value="en">English</option></select></div>' +
      field('f_time', 'callTime', 'time') + field('f_meds', 'meds', 'text') + field('f_fam', 'famName', 'text') + field('f_famph', 'famPhone', 'tel') + field('f_nb', 'nbName', 'text') + field('f_nbph', 'nbPhone', 'tel') +
      '<label class="check"><input type="checkbox" name="consent" id="f-consent"> ' + esc(t('f_consent')) + '</label>' +
      '<p class="error" id="formErr" role="alert"></p><button class="btn primary" type="submit">' + esc(t('add_btn')) + '</button></form>';
    return '<h2>' + esc(t('elders_title')) + '</h2>' + (list ? '<ul class="list">' + list + '</ul>' : '<p class="empty">' + esc(t('no_elders')) + '</p>') + form;
  }
  function field(labelKey, name, type, required) {
    var label = labelKey === 'village_lbl' ? t('village') : t(labelKey);
    var val = type === 'time' ? ' value="09:00"' : '';
    return '<div class="f"><label for="f-' + name + '">' + esc(label) + '</label><input id="f-' + name + '" name="' + name + '" type="' + type + '"' + val + (required ? ' required' : '') + '></div>';
  }

  function viewHealth() {
    var rows = state.elders.map(function (e) { return { e: e, p: PC.priority(state.calls, e.id) }; })
      .sort(function (a, b) { return b.p.score - a.p.score || a.e.name.localeCompare(b.e.name); })
      .map(function (r) {
        return '<tr><td data-th="' + esc(t('th_elder')) + '">' + esc(r.e.name) + '</td><td data-th="' + esc(t('th_village')) + '">' + esc(r.e.village || '') + '</td><td data-th="' + esc(t('th_latest')) + '">' + badge(r.p.status) + '</td>' +
          '<td data-th="' + esc(t('th_reason')) + '">' + esc(t(r.p.reason, { n: r.p.n })) + '</td><td data-th="' + esc(t('th_action')) + '"><strong>' + esc(t(r.p.action)) + '</strong></td></tr>';
      }).join('');
    return '<h2>' + esc(t('health_title')) + '</h2><p class="note">' + esc(t('health_intro')) + '</p>' +
      (rows ? '<table class="tbl"><thead><tr><th>' + esc(t('th_elder')) + '</th><th>' + esc(t('th_village')) + '</th><th>' + esc(t('th_latest')) + '</th><th>' + esc(t('th_reason')) + '</th><th>' + esc(t('th_action')) + '</th></tr></thead><tbody>' + rows + '</tbody></table>' : '<p class="empty">' + esc(t('no_elders')) + '</p>');
  }

  function renderMsg(m) {
    var e = elderById(m.elderId); if (!e) return '';
    var a = m.answers || null;
    var d = details(a);
    var vars = { name: e.name, date: m.callDate, status: t('st_' + m.status), details: d.charAt(0).toUpperCase() + d.slice(1), n: m.n };
    var key = m.kind === 'daily' ? 'n_daily' : m.kind === 'red' ? 'n_red' : m.kind === 'missed1' ? 'n_missed1' : 'n_missed_streak';
    var who = m.to === 'family' ? t('to_family', { name: e.family.name || '-' }) : t('to_neighbour', { name: e.neighbour.name || '-' });
    return who + ' — ' + t(key, vars);
  }
  function viewOutbox() {
    var items = state.outbox.slice().reverse().slice(0, 60).map(function (m) {
      return '<li class="card msg-' + m.to + '"><small class="meta">' + esc(m.ts) + '</small><br>' + esc(renderMsg(m)) + '</li>';
    }).join('');
    return '<h2>' + esc(t('outbox_title')) + '</h2><p class="note">' + esc(t('outbox_intro')) + '</p>' + (items ? '<ul class="list">' + items + '</ul>' : '<p class="empty">' + esc(t('outbox_empty')) + '</p>');
  }

  function viewAbout() {
    function ul(k) { return '<ul>' + t(k).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; }
    return '<h2>' + esc(t('about_title')) + '</h2><p>' + esc(t('tagline')) + '</p>' +
      '<h3>' + esc(t('about_what')) + '</h3>' + ul('done_list') + '<h3>' + esc(t('about_planned')) + '</h3>' + ul('planned_list') + '<h3>' + esc(t('about_limits')) + '</h3>' + ul('limit_list') +
      '<div class="row"><button type="button" class="btn" data-action="export">' + esc(t('export')) + '</button><button type="button" class="btn danger" data-action="reset">' + esc(t('reset')) + '</button></div>';
  }

  var VIEWS = { dashboard: viewDashboard, call: viewCall, elders: viewElders, health: viewHealth, outbox: viewOutbox, about: viewAbout };

  function render() {
    document.documentElement.lang = state.ui.lang === 'ta' ? 'ta' : 'en';
    $('tagline').textContent = t('tagline');
    $('banner').textContent = t('banner');
    $('footer').textContent = t('footer');
    Array.prototype.forEach.call(document.querySelectorAll('.lang'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === state.ui.lang)); });
    $('tabs').innerHTML = TABS.map(function (k) {
      return '<button type="button" class="tab" role="link" data-action="tab" data-tab="' + k + '"' + (state.ui.tab === k ? ' aria-current="page"' : '') + '>' + esc(t('tab_' + k)) + '</button>';
    }).join('');
    $('app').innerHTML = (flash ? '<p class="flash" role="status">' + esc(flash) + '</p>' : '') + VIEWS[state.ui.tab]();
    flash = '';
    var r = $('reply'); if (r) r.focus();
  }

  /* ---------- simulated call ---------- */
  function speak(text, lang) {
    if (!sim || !sim.speak || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text); u.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
      window.speechSynthesis.speak(u);
    } catch (e) { /* voice not available: text is still shown */ }
  }
  function startCall() {
    var sel = $('simElder'), id = sel ? sel.value : (state.elders[0] && state.elders[0].id);
    if (!id) return;
    var sp = $('speak') ? $('speak').checked : false;
    sim = { elderId: id, qi: 0, answers: {}, log: [{ kind: 'q', n: 1, qid: 'q1' }], tries: 0, done: false, speak: sp, emergency: false };
    var e = elderById(id);
    speak(t('greet', { name: e.name }, e.lang) + ' ' + t('q1', null, e.lang), e.lang);
    render();
  }
  function finishCall(answers) {
    var e = elderById(sim.elderId);
    var call = PC.makeCall(e.id, today(), nowTime(), answers);
    sim.msgs = PC.recordCall(state, call);
    sim.result = call; sim.done = true;
    save(); speak(t('bye', null, e.lang), e.lang);
    render();
  }
  function answer(value, text, emergency) {
    var qid = QS[sim.qi];
    sim.answers[qid] = value;
    if (emergency) sim.emergency = true;
    sim.log.push({ kind: 'a', text: text, value: value, emergency: emergency });
    sim.qi++; sim.tries = 0;
    if (sim.qi >= QS.length) {
      finishCall({ q1: sim.answers.q1, q2: sim.answers.q2, q3: sim.answers.q3, emergency: sim.emergency });
      return;
    }
    sim.log.push({ kind: 'q', n: sim.qi + 1, qid: QS[sim.qi] });
    var e = elderById(sim.elderId); speak(t(QS[sim.qi], null, e.lang), e.lang);
    render();
  }
  function typedReply(text) {
    var res = PC.classify(QS[sim.qi], text);
    if (res.value === 'unclear' && sim.tries < 1 && !res.emergency) {
      sim.tries++;
      sim.log.push({ kind: 'a', text: text, value: 'unclear', emergency: false });
      sim.log.push({ kind: 'retry' });
      render(); return;
    }
    answer(res.value, text, res.emergency);
  }
  function noAnswer() {
    var sel = $('simElder'), id = sel ? sel.value : null; if (!id) return;
    sim = { elderId: id, done: true, log: [], speak: false };
    var e = elderById(id);
    var call = PC.makeCall(e.id, today(), nowTime(), null);
    sim.msgs = PC.recordCall(state, call); sim.result = call; save();
    sim.log.push({ kind: 'retry' }); sim.log.pop();
    render();
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-action]'); if (!b) return;
    var a = b.getAttribute('data-action');
    if (a === 'tab') { state.ui.tab = b.getAttribute('data-tab'); save(); render(); }
    else if (a === 'lang') { state.ui.lang = b.getAttribute('data-lang'); PC.setLang(state.ui.lang); save(); render(); }
    else if (a === 'start') startCall();
    else if (a === 'noanswer') noAnswer();
    else if (a === 'key' && sim && !sim.done) answer(b.getAttribute('data-v'), b.getAttribute('data-v') === 'yes' ? '1' : '2', false);
    else if (a === 'remove') {
      if (!window.confirm(t('confirm_remove'))) return;
      var id = b.getAttribute('data-id');
      state.elders = state.elders.filter(function (e) { return e.id !== id; });
      state.calls = state.calls.filter(function (c) { return c.elderId !== id; });
      state.outbox = state.outbox.filter(function (m) { return m.elderId !== id; });
      if (sim && sim.elderId === id) sim = null;
      save(); render();
    }
    else if (a === 'reset') {
      if (!window.confirm(t('confirm_reset'))) return;
      var keep = state.ui; state = PC.seed(); state.ui = keep; sim = null; save(); flash = t('reset_done'); render();
    }
    else if (a === 'export') {
      var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = 'paaticall-data.json'; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
    }
  });
  document.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target;
    if (f.id === 'replyForm') {
      var inp = $('reply'), v = inp.value.trim();
      if (v && sim && !sim.done) typedReply(v);
    } else if (f.id === 'elderForm') {
      var g = function (n) { return (f.elements[n].value || '').trim(); };
      var err = $('formErr');
      if (!g('name')) { err.textContent = t('err_name'); return; }
      if (!f.elements.consent.checked) { err.textContent = t('err_consent'); return; }
      state.elders.push({
        id: PC.newId('e'), name: g('name'), village: g('village'), phone: g('phone'), lang: f.elements.lang.value, callTime: g('callTime') || '09:00',
        meds: g('meds') ? g('meds').split(',').map(function (x) { return x.trim(); }).filter(Boolean) : [],
        family: { name: g('famName'), phone: g('famPhone') }, neighbour: { name: g('nbName'), phone: g('nbPhone') }, consent: true
      });
      save(); flash = t('added'); render();
    }
  });
  document.addEventListener('change', function (ev) {
    if (ev.target.id === 'speak' && sim) sim.speak = ev.target.checked;
  });

  render();
  window.PaatiCallApp = { getState: function () { return state; } };
})();
