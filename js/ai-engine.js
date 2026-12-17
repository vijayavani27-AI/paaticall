/* AI engine for the browser: loads the models on demand with transformers.js (runs fully in the browser, free, no API key).
   - Reply understanding: Xenova/multilingual-e5-small (sentence embeddings, ~118 MB, int8) + labelled examples -> js/ai-classify.js
   - Speech to text on the device: Xenova/whisper-base (multilingual, ~80 MB, int8) or Xenova/whisper-small (~250 MB, better Tamil),
     used when the browser has no Web Speech API or when the user picks Whisper.
   Models are downloaded once from the Hugging Face CDN and kept in the browser cache (Cache API) for the next visit.
   Nothing here blocks the keypad: every function is async and the call screen works without it. */
(function (root) {
  var PC = root.PaatiCall = root.PaatiCall || {};
  var TJS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
  var EMBED_MODEL = 'Xenova/multilingual-e5-small';
  var ASR_MODELS = { base: { id: 'Xenova/whisper-base', mb: 80 }, small: { id: 'Xenova/whisper-small', mb: 250 } };
  var listeners = [];
  var AI = PC.AI = {
    EMBED_MODEL: EMBED_MODEL, ASR_MODELS: ASR_MODELS, EMBED_MB: 135, asrSize: 'base',
    clf: { status: 'off', progress: 0, error: '' },   // off | loading | indexing | ready | error
    asr: { status: 'off', progress: 0, error: '' },
    classifier: null, transcriber: null,
    onChange: function (fn) { listeners.push(fn); }
  };
  function changed() { listeners.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } }); }

  var tjsPromise = null;
  function tjs() {
    if (!tjsPromise) tjsPromise = import(TJS_URL).then(function (m) {
      m.env.allowLocalModels = false;           // always fetch from the Hugging Face hub, then cache
      m.env.useBrowserCache = true;
      return m;
    });
    return tjsPromise;
  }
  /* aggregate byte progress across all files of one model */
  function progressTracker(slot) {
    var files = {};
    return function (p) {
      if (p.status === 'progress' && p.file) { files[p.file] = { loaded: p.loaded || 0, total: p.total || 0 }; }
      else if (p.status === 'done' && p.file && files[p.file]) { files[p.file].loaded = files[p.file].total; }
      var l = 0, t = 0; for (var f in files) { l += files[f].loaded; t += files[f].total; }
      if (t) { slot.progress = Math.min(0.99, l / t); slot.loadedMB = Math.round(l / 1e6); slot.totalMB = Math.round(t / 1e6); changed(); }
    };
  }

  var clfPromise = null;
  AI.loadClassifier = function () {
    if (clfPromise) return clfPromise;
    AI.clf.status = 'loading'; AI.clf.progress = 0; AI.clf.error = ''; changed();
    var t0 = Date.now();
    clfPromise = tjs().then(function (m) {
      return m.pipeline('feature-extraction', EMBED_MODEL, { dtype: 'q8', device: 'wasm', progress_callback: progressTracker(AI.clf) });
    }).then(function (fe) {
      AI.clf.status = 'indexing'; AI.clf.progress = 0; changed();
      var embed = function (texts) { return fe(texts, { pooling: 'mean', normalize: true }).then(function (out) { return out.tolist(); }); };
      var c = new PC.AIClassifier(embed, PC.AI_EXAMPLES, { prefix: 'query: ' });
      c.onProgress = function (f) { AI.clf.progress = f; changed(); };
      return c.init();
    }).then(function (c) {
      AI.classifier = c; AI.clf.status = 'ready'; AI.clf.progress = 1; AI.clf.loadMs = Date.now() - t0; changed(); return c;
    }).catch(function (e) {
      AI.clf.status = 'error'; AI.clf.error = String(e && e.message || e); clfPromise = null; changed(); throw e;
    });
    return clfPromise;
  };

  /* -> Promise<decision> (see PC.decide). Uses the AI when it is ready, otherwise keyword rules only. */
  AI.understand = function (qid, text) {
    if (!AI.classifier) return Promise.resolve(PC.decide(qid, text, null));
    var t0 = performance.now();
    return AI.classifier.classify(qid, text).then(function (ai) {
      var d = PC.decide(qid, text, ai); d.ms = Math.round(performance.now() - t0); return d;
    }).catch(function () { return PC.decide(qid, text, null); });
  };

  /* ---------- speech ---------- */
  var SR = root.SpeechRecognition || root.webkitSpeechRecognition;
  AI.hasWebSpeech = !!SR;
  AI.hasMic = !!(root.navigator && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && root.MediaRecorder);

  /* Web Speech API (Chrome / Edge / Safari). Note: in Chrome the audio is sent to the browser vendor's speech service. */
  AI.listenWebSpeech = function (lang) {
    return new Promise(function (resolve, reject) {
      var r = new SR(); r.lang = lang === 'ta' ? 'ta-IN' : 'en-IN'; r.interimResults = false; r.maxAlternatives = 1;
      var got = false;
      r.onresult = function (ev) { got = true; resolve({ text: ev.results[0][0].transcript, engine: 'webspeech', confidence: ev.results[0][0].confidence }); };
      r.onerror = function (ev) { if (!got) reject(new Error(ev.error || 'speech error')); };
      r.onend = function () { if (!got) reject(new Error('no-speech')); };
      AI.stopListening = function () { try { r.stop(); } catch (e) { /* */ } };
      r.start();
    });
  };

  var asrPromise = null;
  AI.setWhisperSize = function (size) {
    size = ASR_MODELS[size] ? size : 'base';
    if (size === AI.asrSize) return;
    AI.asrSize = size; asrPromise = null; AI.transcriber = null; AI.asr.status = 'off'; changed();
  };
  AI.loadWhisper = function () {
    if (asrPromise) return asrPromise;
    AI.asr.status = 'loading'; AI.asr.progress = 0; AI.asr.error = ''; changed();
    var id = ASR_MODELS[AI.asrSize].id; AI.asr.model = id;
    asrPromise = tjs().then(function (m) {
      return m.pipeline('automatic-speech-recognition', id, { dtype: 'q8', device: 'wasm', progress_callback: progressTracker(AI.asr) });
    }).then(function (p) { AI.transcriber = p; AI.asr.status = 'ready'; AI.asr.progress = 1; changed(); return p; })
      .catch(function (e) { AI.asr.status = 'error'; AI.asr.error = String(e && e.message || e); asrPromise = null; changed(); throw e; });
    return asrPromise;
  };
  /* audio: Float32Array, mono, 16 kHz */
  AI.transcribe = function (audio, lang) {
    return AI.loadWhisper().then(function (p) {
      var t0 = performance.now();
      return p(audio, { language: lang === 'ta' ? 'tamil' : 'english', task: 'transcribe', chunk_length_s: 30 }).then(function (out) {
        return { text: String(out.text || '').trim(), engine: 'whisper', model: AI.asr.model, ms: Math.round(performance.now() - t0) };
      });
    });
  };
  /* decode any audio blob/arraybuffer to 16 kHz mono Float32Array */
  AI.decodeAudio = function (arrayBuffer) {
    var AC = root.AudioContext || root.webkitAudioContext;
    var ctx = new AC();
    return ctx.decodeAudioData(arrayBuffer).then(function (buf) {
      ctx.close();
      var len = Math.ceil(buf.duration * 16000), off = new OfflineAudioContext(1, len, 16000);
      var src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
      return off.startRendering();
    }).then(function (b) { return b.getChannelData(0); });
  };
  /* record from the microphone until stop() or maxMs, then transcribe with Whisper */
  AI.recordAndTranscribe = function (lang, maxMs) {
    var whisperReady = AI.loadWhisper();   // start downloading while the elder speaks
    return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      return new Promise(function (resolve, reject) {
        var rec = new MediaRecorder(stream), chunks = [], timer;
        rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = function () {
          clearTimeout(timer); if (AI.onRecordingStopped) AI.onRecordingStopped(); stream.getTracks().forEach(function (t) { t.stop(); });
          new Blob(chunks, { type: rec.mimeType }).arrayBuffer().then(AI.decodeAudio).then(function (audio) {
            return whisperReady.then(function () { return AI.transcribe(audio, lang); });
          }).then(resolve, reject);
        };
        AI.stopListening = function () { if (rec.state !== 'inactive') rec.stop(); };
        rec.start(); timer = setTimeout(AI.stopListening, maxMs || 7000);
      });
    });
  };

  /* ---------- speech synthesis (prompts read aloud) ---------- */
  AI.voiceFor = function (lang) {
    if (!('speechSynthesis' in root)) return null;
    var want = lang === 'ta' ? 'ta' : 'en', vs = speechSynthesis.getVoices();
    return vs.filter(function (v) { return v.lang && v.lang.toLowerCase().indexOf(want + '-in') === 0; })[0] ||
      vs.filter(function (v) { return v.lang && v.lang.toLowerCase().indexOf(want) === 0; })[0] || null;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
