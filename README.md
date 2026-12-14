# PaatiCall · பாட்டிகால்

A hackathon **prototype** of a voice-first daily wellbeing check-in for elders who live alone. Built for the *Adaptics – Open Innovation Hackathon* (Round 2, prototype submission) by Vijayavani K.

> **Status: prototype.** The phone call, speech recognition and SMS/WhatsApp parts are *simulated in the browser*. Everything labelled **Planned** is not built. This is not a medical device or an emergency service; in an emergency dial 108.

## The idea (from the Round 1 deck)

Many elders in Tamil Nadu live alone while their children work in other cities. A missed tablet or a fall can go unnoticed for days. PaatiCall places a short automated call at a time the elder chooses, asks 3 simple questions in Tamil (or English), turns the answers into a green / amber / red status for the family, and escalates to a named neighbour if the answer is a concern or two calls in a row are missed. Elders need no smartphone and no app, only a phone that can answer a call.

## What this prototype does (works today, offline)

- **Register an elder** with consent, call time, language (Tamil / English), medicine times, a family contact and a neighbour. Consent is required.
- **Simulate the daily call**: a phone-style screen asks three questions (medicine, meal, pain/dizziness) in the elder's language. Answer with keypad buttons (1 = yes, 2 = no) *or* type what the elder says. A small keyword classifier (English, Tamil script and romanised Tamil) maps the reply to yes / no / unclear; unclear replies fall back to the keypad. Optionally reads prompts aloud with the browser's speech synthesis, if a voice is installed.
- **Status rules**: green (all fine), amber (medicine/meal not confirmed or unclear), red (pain/dizziness or emergency words), missed (no answer).
- **Escalation ladder**: the family always gets a one-line status; a red answer, or two missed calls in a row, also notifies the neighbour. Messages appear in a *simulated* outbox. Nothing is actually sent.
- **Family dashboard**: today's status, a 7-day strip and a weekly summary computed from the calls stored in the browser.
- **Health-worker list**: elders ordered by a simple rule (not clinical triage) to suggest who may need a visit first.
- **Tamil / English UI toggle**, keyboard-friendly, status shown with icons and text (not colour alone).
- **Data stays in your browser** (`localStorage`). Export as JSON, or reset to sample data, from the *About* tab.

### Sample data
On first load the app creates three **synthetic** elders ("Kamalam (sample)", etc.) with seven days of invented history so the dashboard is not empty. Names, villages and phone numbers are made up (`+91 00000 …`). There are no real users, no pilot, and no accuracy or impact numbers: none exist yet.

## Run it

No build step and no dependencies.

```bash
git clone <this repo>
cd paaticall
python3 -m http.server 8000      # or: npx serve .
# open http://localhost:8000
```

Opening `index.html` directly from disk also works in most browsers.

### Tests

```bash
node tests/logic.test.js         # classifier, status rules, escalation ladder, weekly summary (plain Node, no packages)
```

An optional browser end-to-end script is in `tests/e2e.mjs` (needs `npm i playwright-core` and a Chrome/Chromium; it is a dev-only helper and not part of the app).

## Deploy

It is a static site (`index.html`, `css/`, `js/`), so any static host works:

- **GitHub Pages**: push to GitHub → *Settings → Pages* → deploy from branch `main`, folder `/ (root)`.
- **Netlify**: drag-and-drop the folder at app.netlify.com/drop, or connect the repo (build command: none, publish directory: `.`).
- **Vercel**: import the repo, framework preset *Other*, no build command, output directory `.`.

## Project layout

```
index.html        page shell
css/style.css     styles
js/i18n.js        Tamil / English strings
js/classify.js    keyword classifier for replies
js/logic.js       status rules, escalation ladder, weekly summary, priority list (pure functions)
js/store.js       localStorage persistence + synthetic sample data
js/app.js         UI rendering and the simulated call
tests/            Node unit tests + optional Playwright e2e script
```

## Planned (not built)

- Real outbound calls through a telephony API (for example Exotel or Twilio), with keypad fallback.
- Real Tamil speech recognition (for example Whisper or AI4Bharat IndicConformer) instead of typed text.
- Real SMS / WhatsApp delivery, call retries, accounts and a server-side database.
- A pilot with volunteer families and a bias check of the speech model across ages, genders and dialects.

## Honest limitations

- The classifier is a small keyword list, not a trained model. It is deliberately conservative: when unsure it says "unclear" and asks for a keypad answer.
- All calls, messages and speech are simulated. The prototype has not been tested with real elders, real phones or real Tamil speech.
- Data lives only in one browser's local storage; clearing site data deletes it, and nothing syncs between devices.
- The Tamil text was drafted with AI help and needs review by a native speaker.
- The priority list is a simple rule, not a clinical assessment.

## AI assistance

This prototype was written with AI coding assistance (code, tests and Tamil strings were drafted with an AI assistant and then run and checked by the author). The Round 1 idea and scope are Vijayavani K's; any mistakes remaining are the author's responsibility.

## Licence

MIT, see [LICENSE](LICENSE). © 2026 Vijayavani K.
