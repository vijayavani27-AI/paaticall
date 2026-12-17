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
    var pain = t('pain_' + answers.q3);
    if (answers.q3 === 'yes' && answers.q3Severity === 'mild') pain = t('pain_mild');
    if (answers.q3 === 'yes' && answers.q3Symptom) pain = t(answers.q3Severity === 'mild' ? 'pain_mild_sym' : 'pain_sym', { s: PC.symptomName(answers.q3Symptom, PC.getLang()) });
    var parts = [t('med_' + answers.q1), t('meal_' + answers.q2), pain];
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
        summaryBlock(e, td) +
        '<p class="meta ladder"><strong>' + esc(t('ladder')) + ':</strong> ' + esc(t('ladder_txt', { family: e.family.name || '-', neighbour: e.neighbour.name || '-' })) + '</p>' +
        '</article>';
    }).join('');
    var sum = ['green', 'amber', 'red', 'missed', 'none'].map(function (k) { return '<li>' + badge(k) + ' <strong>' + counts[k] + '</strong></li>'; }).join('');
    return '<h2>' + esc(t('tab_dashboard')) + '</h2>' +
      (state.sample ? '<p class="note">' + esc(t('sample_note')) + '</p>' : '') +
      '<h3 class="sub">' + esc(t('counts_title')) + '</h3><ul class="counts">' + sum + '</ul>' +
      '<div class="grid">' + cards + '</div>';
  }

  function summaryBlock(e, td) {
    var sm = PC.familySummary(e, state.calls, td, state.ui.lang);
    return '<h4>' + esc(t('summary_title')) + '</h4><p class="summary">' + esc(sm.text) + '</p>' +
      '<p class="meta src">' + esc(t('summary_label')) + (sm.usesAI ? ' ' + esc(t('summary_ai_note')) : '') + '</p>';
  }

  /* ---------- AI panel (model status, never blocks the keypad) ---------- */
  function pct(x) { return Math.round((x || 0) * 100); }
  function aiPanelHTML() {
    var A = PC.AI, c = A.clf, h = '<h3>🧠 ' + esc(t('ai_title')) + '</h3>';
    if (c.status === 'off') h += '<p>' + esc(t('ai_off', { model: A.EMBED_MODEL, mb: A.EMBED_MB })) + '</p><button type="button" class="btn primary" data-action="ai-on">' + esc(t('ai_on_btn')) + '</button>';
    else if (c.status === 'loading' || c.status === 'indexing') {
      var label = c.status === 'loading' ? t('ai_loading', { pct: pct(c.progress) }) + (c.totalMB ? ' (' + c.loadedMB + ' / ' + c.totalMB + ' MB)' : '') : t('ai_indexing', { pct: pct(c.progress) });
      h += '<p class="ai-status loading">' + esc(label) + '</p><progress max="100" value="' + pct(c.progress) + '"></progress>';
    }
    else if (c.status === 'ready') h += '<p class="ai-status ready">✓ ' + esc(t('ai_ready', { model: A.EMBED_MODEL, s: ((c.loadMs || 0) / 1000).toFixed(1) })) + '</p>';
    else h += '<p class="ai-status error">' + esc(t('ai_error', { err: c.error.slice(0, 120) })) + '</p><button type="button" class="btn" data-action="ai-on">' + esc(t('ai_retry')) + '</button>';
    var asr = A.asr.status === 'loading' ? '<p class="meta">' + esc(t('asr_loading', { pct: pct(A.asr.progress), model: A.asr.model || '' })) + '</p><progress max="100" value="' + pct(A.asr.progress) + '"></progress>' : '';
    var opt = function (v, k, dis) { return '<option value="' + v + '"' + (state.ui.mic === v ? ' selected' : '') + (dis ? ' disabled' : '') + '>' + esc(t(k)) + '</option>'; };
    h += '<div class="row"><label for="micEngine">' + esc(t('mic_engine')) + '</label><select id="micEngine">' + opt('auto', 'mic_auto') + opt('web', 'mic_web', !A.hasWebSpeech) + opt('whisper', 'mic_whisper') + opt('whisper-small', 'mic_whisper_small') + '</select></div>' + asr;
    return h + '<p class="meta">' + esc(t('ai_keypad_note')) + '</p>';
  }
  function paintAI() { var p = $('aiPanel'); if (p) p.innerHTML = aiPanelHTML(); }
  PC.AI.onChange(paintAI);
  function setMicStatus(msg) { var m = $('micStatus'); if (m) m.textContent = msg || ''; }
  function engineNote(m) {
    if (!m || !m.engine || m.engine === 'keypad') return '';
    var s = (m.via ? t('eng_' + m.via) + ' → ' : '') + t('eng_' + m.engine);
    if (m.engine === 'ai' && m.conf != null) s += ' · ' + t('conf') + ' ' + pct(m.conf) + '%';
    if (m.note) s += ' · ' + t(m.note);
    return s;
  }

  function viewCall() {
    var opts = state.elders.map(function (e) { return '<option value="' + esc(e.id) + '"' + (sim && sim.elderId === e.id ? ' selected' : '') + '>' + esc(e.name) + '</option>'; }).join('');
    var head = '<h2>' + esc(t('call_title')) + '</h2><p class="note">' + esc(t('call_intro')) + '</p>';
    if (!state.elders.length) return head + '<p class="empty">' + esc(t('no_elders')) + '</p>';
    var pick = '<div class="row"><label for="simElder">' + esc(t('choose_elder')) + '</label><select id="simElder">' + opts + '</select>' +
      '<button type="button" class="btn primary" data-action="start">' + esc(t('start_call')) + '</button>' +
      '<button type="button" class="btn" data-action="noanswer">' + esc(t('no_answer')) + '</button></div>' +
      '<label class="check"><input type="checkbox" id="speak"' + (sim && sim.speak ? ' checked' : '') + '> ' + esc(t('speak')) + '</label>';
    pick = '<div id="aiPanel" class="card ai-panel" aria-live="polite">' + aiPanelHTML() + '</div>' + pick;
    if (!sim) return head + pick;
    var elder = elderById(sim.elderId), L = elder.lang;
    var phone = '<div class="phone" aria-live="polite"><div class="phone-bar">📞 ' + esc(elder.name) + ' · ' + esc(elder.phone) + ' · ' + esc(L === 'ta' ? t('lang_ta') : t('lang_en')) + '</div><div class="bubbles">';
    phone += '<div class="bubble bot">' + esc(t('greet', { name: elder.name }, L)) + '</div>';
    for (var i = 0; i < sim.log.length; i++) {
      var g = sim.log[i];
      if (g.kind === 'q') phone += '<div class="bubble bot"><small>' + esc(t('q_label', null, L)) + ' ' + g.n + '</small> ' + esc(t(g.qid, null, L)) + '</div>';
      else if (g.kind === 'a') {
        var m = g.m || {}, sev = m.sev && m.sev !== 'none' && m.sev !== 'unclear' && g.value === 'yes' ? ' · ' + t('sev_' + m.sev) + (m.sym ? ' (' + PC.symptomName(m.sym, PC.getLang()) + ')' : '') : '';
        var en = engineNote(m);
        phone += '<div class="bubble user">' + esc(g.text) + ' <small>→ ' + esc(t('heard') + ': ' + t('ans_' + g.value) + sev) + (g.emergency ? ' ⚠ ' + esc(t('flag_emergency')) : '') + '</small>' +
          (en ? '<small class="engine engine-' + esc(m.engine) + '">' + esc(en) + '</small>' : '') + '</div>';
      }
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
      '<button type="button" class="btn key" data-action="key" data-v="no">' + esc(t('press2', null, L)) + '</button>' +
      '<button type="button" class="btn mic" data-action="mic">' + esc(sim.listening ? t('mic_stop') : t('mic_btn')) + '</button></div>' +
      '<p id="micStatus" class="meta" aria-live="polite">' + esc(sim.status || '') + '</p>' +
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
      var v = PC.AI.voiceFor(lang); if (v) u.voice = v;
      u.rate = 0.9;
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
  function answer(value, text, emergency, m) {
    var qid = QS[sim.qi];
    m = m || { engine: 'keypad' };
    sim.answers[qid] = value; sim.status = '';
    if (emergency) sim.emergency = true;
    (sim.meta = sim.meta || {})[qid] = m;
    sim.log.push({ kind: 'a', text: text, value: value, emergency: emergency, m: m });
    sim.qi++; sim.tries = 0;
    if (sim.qi >= QS.length) {
      var fin = { q1: sim.answers.q1, q2: sim.answers.q2, q3: sim.answers.q3, emergency: sim.emergency };
      var m3 = sim.meta.q3 || {};
      if (fin.q3 === 'yes' && m3.sev && m3.sev !== 'unclear') fin.q3Severity = m3.sev;
      if (fin.q3 === 'yes' && m3.sym) fin.q3Symptom = m3.sym;
      fin.engines = { q1: (sim.meta.q1 || {}).engine, q2: (sim.meta.q2 || {}).engine, q3: m3.engine };
      finishCall(fin);
      return;
    }
    sim.log.push({ kind: 'q', n: sim.qi + 1, qid: QS[sim.qi] });
    var e = elderById(sim.elderId); speak(t(QS[sim.qi], null, e.lang), e.lang);
    render();
  }
  function metaOf(d, via) {
    return { engine: d.engine, conf: d.confidence, sev: d.severity, sym: d.symptom, via: via || null, note: !PC.AI.classifier && state.ui.ai && d.engine === 'rules' ? 'ai_wait_rules' : null };
  }
  function typedReply(text, via) {
    var s = sim, qi = s.qi, qid = QS[qi];
    if (s.busy) return;
    s.busy = true; setMicStatus(t('thinking'));
    PC.AI.understand(qid, text).then(function (d) {
      s.busy = false;
      if (sim !== s || s.done || s.qi !== qi) return;      // keypad was used meanwhile
      var m = metaOf(d, via);
      if (d.value === 'unclear' && s.tries < 1 && !d.emergency) {
        s.tries++; s.status = '';
        s.log.push({ kind: 'a', text: text, value: 'unclear', emergency: false, m: m });
        s.log.push({ kind: 'retry' });
        var e = elderById(s.elderId); speak(t('retry', null, e.lang), e.lang);
        render(); return;
      }
      answer(d.value, text, d.emergency, m);
    });
  }
  /* microphone: Web Speech API, or Whisper in the browser */
  function micAnswer() {
    var s = sim, e = elderById(s.elderId), A = PC.AI;
    if (s.listening) { if (A.stopListening) A.stopListening(); return; }
    var mode = state.ui.mic || 'auto';
    var useWeb = A.hasWebSpeech && mode !== 'whisper' && mode !== 'whisper-small';
    A.setWhisperSize(mode === 'whisper-small' ? 'small' : 'base');
    if (!useWeb && !A.hasMic) { s.status = t('mic_none'); render(); return; }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    s.listening = true; s.status = t('mic_listening'); render();
    var p = useWeb ? A.listenWebSpeech(e.lang) : A.recordAndTranscribe(e.lang, 7000);
    A.onRecordingStopped = function () { if (sim === s) { s.status = t('mic_transcribing'); setMicStatus(s.status); } };
    p.then(function (r) {
      s.listening = false;
      if (sim !== s || s.done) return;
      if (!r.text) throw new Error('no-speech');
      s.status = ''; typedReply(r.text, r.engine);
    }).catch(function (err) {
      s.listening = false;
      if (sim !== s) return;
      s.status = t('mic_err', { err: String(err && err.message || err).slice(0, 60) }); render();
    });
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
    else if (a === 'key' && sim && !sim.done) answer(b.getAttribute('data-v'), b.getAttribute('data-v') === 'yes' ? '1' : '2', false, { engine: 'keypad' });
    else if (a === 'mic' && sim && !sim.done) micAnswer();
    else if (a === 'ai-on') { state.ui.ai = true; save(); PC.AI.loadClassifier().catch(function () { /* shown in panel */ }); }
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
    if (ev.target.id === 'micEngine') { state.ui.mic = ev.target.value; save(); }
  });

  render();
  // AI was turned on before: load it again in the background (comes from the browser cache after the first time)
  if (state.ui.ai) PC.AI.loadClassifier().catch(function () { /* shown in panel */ });
  window.PaatiCallApp = { getState: function () { return state; }, AI: PC.AI };
})();
