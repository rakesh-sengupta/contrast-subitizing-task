# How many dots? — contrast heterogeneity and subitizing (online task)

Online dot-enumeration experiment for the Computational Cognition Laboratory,
Krea University. Built with jsPsych 8.2.3; runs as a static website on
GitHub Pages. Full step-by-step instructions: **`docs/task_howto.pdf`**.

## What a participant does

Consent → two eligibility questions → browser check (laptop/desktop only,
refresh rate) → full screen → screen measurement (card + blind spot) →
instructions → 16 practice trials with feedback → 288 experimental trials
+ 16 visibility checks in 4 blocks with breaks → optional comments → data
saved → debrief. About 25 minutes.

Trial: fixation 500 ms → dots 150 ms → mask 200 ms → "How many?" (keys 1–9)
→ blank 500 ms. Timing is locked to screen frames and the real dot duration
is measured on every trial.

## Files

| File | What it is | Edit it? |
|---|---|---|
| `index.html` | The page participants open | No |
| `js/config.js` | **All settings**: DataPipe ID, completion link, consent and debrief text (Part A); the preregistered design (Part B) | **Yes, Part A only** |
| `js/experiment.js` | Order of the session, saving the data | No |
| `js/stimuli.js` | Contrast → grey level, dot positions, masks, trial list | No |
| `js/plugin-dot-enumeration.js` | One frame-timed counting trial | No |
| `preview.html` | Checking tool: draws any display and lists its grey levels | No |
| `css/style.css`, `assets/card.svg` | Look of the pages; the card picture | No |
| `lib/jspsych/` | jsPsych and plugins (stored here, no CDN needed) | No |

## Data

Each participant produces three files (named by participant code):

- `<code>.csv` — one row per trial, columns exactly as in the analysis
  pipeline's `DATA_DICTIONARY.md`. **This is the file the analysis uses.**
- `_session_<code>.csv` — one row of session information (screen
  measurement, browser, refresh rate, comments).
- `_raw_<code>.json` — everything jsPsych recorded (for troubleshooting).

Files starting with `_` are ignored by `clean_and_summarise.py`, so all
three can sit in the same `data/raw` folder.

With `DATAPIPE_ID` set in `config.js`, files go to OSF via DataPipe.
With it empty (pilot mode), they are offered as downloads at the end.

## Links for testing

    .../index.html?short=1&skipchinrest=1    26-trial test, no card step
    .../index.html?pid=PILOT01               full session with a chosen code
    .../preview.html                         display checker

Never send a `short=1` or `skipchinrest=1` link to real participants.

## Tested

Run end-to-end in headless Chromium 158 (full 320-trial session and short
sessions, with and without the screen measurement): no console errors;
measured dot duration 150.0 ms ± 0.1 at 60 Hz; response times within
~10 ms of the key press; output read without changes by all three analysis
steps (`clean_and_summarise.py`, `confirmatory_stats.py`, `fit_model.py`).

## Licence

Study code: MIT, Computational Cognition Laboratory, Krea University.
jsPsych and plugins: MIT (see `lib/jspsych/THIRD_PARTY.md`).
