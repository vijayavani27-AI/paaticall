# PaatiCall · பாட்டிகால்

A hackathon **prototype** of a voice-first daily wellbeing check-in for elders who live alone. Built for the *Adaptics – Open Innovation Hackathon* (Round 2, prototype submission) by Vijayavani K.

**Live demo:** https://vijayavani27-ai.github.io/paaticall/

> **Status: prototype.** The speech recognition and the reply understanding now use **real AI models that run in your browser** (free, no API key, no server). The phone call itself, SMS / WhatsApp and the people are still **simulated / synthetic**. Everything labelled **Planned** is not built. This is not a medical device or an emergency service; in an emergency dial 108.

## The idea (from the Round 1 deck)

Many elders in Tamil Nadu live alone while their children work in other cities. A missed tablet or a fall can go unnoticed for days. PaatiCall places a short automated call at a time the elder chooses, asks 3 simple questions in Tamil (or English), turns the answers into a green / amber / red status for the family, and escalates to a named neighbour if the answer is a concern or two calls in a row are missed. Elders need no smartphone and no app, only a phone that can answer a call.

## What is real AI now

| Part | Model / API | Where it runs | Download |
|---|---|---|---|
| Understanding free replies ("maathirai pottachu", "kaal valikkudhu", "சாப்பிடல", "I feel dizzy") | [Xenova/multilingual-e5-small](https://huggingface.co/Xenova/multilingual-e5-small) sentence embeddings (int8 ONNX) + ~300 labelled example replies, nearest-example voting with a confidence value; character n-grams help with Tanglish spellings | In the browser via [transformers.js](https://github.com/huggingface/transformers.js) 4.3.2 (WebAssembly) | about 135 MB once (118 MB model + 17 MB tokenizer), then from the browser cache |
| Speech to text (preferred) | Browser **Web Speech API**, ta-IN / en-IN | Chrome / Edge / Safari. In Chrome the audio goes to the browser vendor's speech service | none |
| Speech to text (on-device fallback) | [Xenova/whisper-base](https://huggingface.co/Xenova/whisper-base) (about 80 MB) or [Xenova/whisper-small](https://huggingface.co/Xenova/whisper-small) (about 250 MB, better Tamil), multilingual, int8 | In the browser via transformers.js, audio never leaves the device | loaded only when picked / needed |
| Prompts read aloud | Browser speechSynthesis (uses a ta-IN voice when the device has one) | Device | none |

How a reply is decided (`js/ai-classify.js`):

1. The AI model labels the reply: medicine / meal → yes, no or unclear; health → none, mild or serious, plus the symptom (pain, headache, tiredness, cold, dizziness, chest pain, breathing difficulty, fall, fever).
2. If the model is not confident, the old **keyword rules** decide (they are also the fallback while the model is downloading or offline).
3. Emergency words (fall, chest pain, can't breathe …) **always** raise the emergency flag, even if the model disagrees (safety net).
4. Each answer bubble shows which engine decided (AI model / keyword rules / safety keywords, and Web Speech or Whisper) and the model's confidence.

A mild complaint now gives **amber** ("please check"); a serious one gives **red** and alerts the neighbour.

The **keypad (1 = yes, 2 = no) always works instantly** with no download. AI is opt-in with one button ("Turn on AI understanding"), shows download progress, and loads again from the browser cache on later visits.

### What is not AI (on purpose)

- The **family summary** (English + Tamil) on the dashboard is written by a **template** from the stored calls. Only the symptom words in it come from the AI model's reading of the elder's reply. The page says this under every summary. We tried small in-browser language models (Gemma 3 270M, Qwen2.5 0.5B) for this; they invented facts or produced broken Tamil, so an AI-written summary is **Planned**.
- Status rules, the escalation ladder and the health-worker priority list are simple rules, not AI and not clinical triage.

## Measured accuracy (small, synthetic, hand-written evaluation set)

`tests/eval-set.js` holds replies we wrote ourselves in English, Tamil script, Tanglish and mixed speech. None of them appear in the model's labelled examples (a unit test checks this). It is **not** real elders' speech, so treat these numbers as a sanity check, not a product claim.

- `dev` (37 replies) was used to choose the model and settings.
- `test` (102 replies) was run once, then also used for tuning, so it is no longer a clean held-out set.
- `test2` (63 replies) was written after that, before any further changes, and scored once at the end. **This is the number to quote.**

Measured on 17 Dec 2026 by actually running the model in headless Chrome (same code path as the app, `tests/e2e-ai.mjs`):

| Set | Replies | AI model alone | AI + rules (what the app uses) | Keyword rules alone (old version) |
|---|---|---|---|---|
| test2 (held out) | 63 | 59 (93.7%) | 58 (92.1%) | 37 (58.7%) |
| test | 102 | 95 (93.1%) | 95 (93.1%) | 72 (70.6%) |

Health-question severity (none / mild / serious / unclear) on test2: 19 of 21 correct. Node.js (`tests/eval-ai.mjs`, native ONNX runtime) gives 93.7% (AI + rules) on test2; the small difference from the browser comes from WebAssembly vs native arithmetic.

Known mistakes on test2 include "I am feeling faint" labelled as no complaint (a serious miss), "உடம்பு நல்லா இருக்கு" (body is fine) labelled as a mild complaint, and "சரியா கேக்கல" (couldn't hear properly) read as yes by the keyword rules because it contains "சரி".

Speech: we checked the Whisper path end to end with a fake microphone playing a Tamil text-to-speech clip of "மாத்திரை போட்டுட்டேன்" (gTTS-generated, in `tests/fixtures/`). Whisper base heard "மாத்திரைப் போட்டுவின்" and the AI still labelled it yes. In a Node check on 4 such clips, Whisper base got 2 of 3 Tamil clips roughly right with spelling slips ("கால் வலிக்குது" became "கால் வலைக்குது") and got 1 wrong ("நெஞ்சு வலிக்குது" became "நின்று வழிக்குது"); Whisper small got all 3 close. That is why Whisper small is offered as an option. Synthetic TTS audio is much cleaner than a real elder on a phone line; no real speech has been tested.

## Run it

No build step and no runtime dependencies (transformers.js and the models are fetched from public CDNs only when AI is turned on).

```bash
git clone https://github.com/vijayavani27-ai/paaticall
cd paaticall
python3 -m http.server 8000      # or: npx serve .
# open http://localhost:8000
```

### Tests

```bash
node tests/logic.test.js          # keyword rules, status rules, escalation ladder, weekly summary (no packages)
node tests/ai.test.js             # AI layer with a MOCK embedding model: voting, confidence, rules fallback, safety net, summary, eval-set separation
# dev-only helpers (npm i playwright-core @huggingface/transformers):
node tests/e2e.mjs                # original 13 browser checks (no AI download)
node tests/e2e-ai.mjs             # real models in headless Chrome: Tanglish / Tamil replies, fake-mic Whisper, in-browser accuracy, cache reload
node tests/eval-ai.mjs Xenova/multilingual-e5-small test2   # accuracy in Node
```

## Project layout

```
index.html          page shell
css/style.css       styles
js/i18n.js          Tamil / English strings
js/classify.js      keyword rules (offline fallback + emergency safety net)
js/ai-examples.js   labelled example replies used by the AI model
js/ai-classify.js   AI reply classifier (model-agnostic) + decision logic
js/ai-engine.js     loads transformers.js models on demand; Web Speech API, Whisper, speech synthesis
js/summary.js       family summary template (English + Tamil)
js/logic.js         status rules, escalation ladder, weekly summary, priority list
js/store.js         localStorage persistence + synthetic sample data
js/app.js           UI rendering and the simulated call
tests/              unit tests, evaluation set + scripts, Playwright e2e scripts, TTS audio fixtures
```

## Planned (not built)

- Real outbound calls through a telephony API (for example Exotel or Twilio), with keypad fallback.
- An AI-written family summary from a language model that writes reliable Tamil.
- Compare Whisper with AI4Bharat IndicConformer on real (consented) elderly Tamil speech; retrain the reply model on consented real replies; a bias check across ages, genders and dialects.
- Real SMS / WhatsApp delivery, call retries, accounts and a server-side database.
- A pilot with volunteer families.

## Honest limitations

- The AI was evaluated only on a small set of replies we wrote ourselves (synthetic). It can be wrong, especially with negation, rare spellings and replies unlike its examples; it once missed "I am feeling faint". Unclear replies go back to the keypad, and emergency keywords always escalate.
- Whisper base is small and often mishears Tamil; Whisper small is better but needs a 250 MB download and is slower on phones. Chrome's Web Speech API sends audio to the browser vendor's servers.
- The first AI use downloads about 135 MB (plus 80 or 250 MB for Whisper). After that it loads from the browser cache.
- All calls and messages are simulated. Sample people, numbers and history are synthetic (`+91 00000 …`). There is no pilot and there are no real-user or impact numbers.
- Data lives only in one browser's local storage; clearing site data deletes it.
- The Tamil UI text and Tamil example replies were drafted with AI help and need review by a native speaker.

## AI assistance

This prototype was built with AI coding assistance: code, tests, the labelled examples, the evaluation set and the Tamil strings were drafted with an AI assistant, then run and checked by the author. The Round 1 idea and scope are Vijayavani K's; any mistakes remaining are the author's responsibility.

## Licence

MIT, see [LICENSE](LICENSE). © 2026 Vijayavani K. The AI models and transformers.js are third-party open-source projects under their own licences (see their model cards / repos).
