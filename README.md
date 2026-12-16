# How many dots? — contrast heterogeneity and subitizing (online task)

Online dot-enumeration experiment for the Computational Cognition Laboratory,
Krea University. Built with jsPsych 8.2.3; runs as a static website on
GitHub Pages; data are saved to a Google Drive folder through a Google Apps
Script web app.

**Study link:** <https://rakesh-sengupta.github.io/contrast-subitizing-task/>

- Intern's guide (testing, piloting, collecting, analysing): **`docs/task_howto.pdf`**
- Supervisor's one-time Google Drive set-up: **`google_apps_script/README.md`**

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
| `js/config.js` | **All settings**: Google Apps Script URL, completion link, consent and debrief text (Part A); the preregistered design (Part B) | **Yes, Part A only** |
| `js/experiment.js` | Order of the session, saving the data | No |
| `js/stimuli.js` | Contrast → grey level, dot positions, masks, trial list | No |
| `js/plugin-dot-enumeration.js` | One frame-timed counting trial | No |
| `preview.html` | Checking tool: draws any display and lists its grey levels | No |
| `css/style.css`, `assets/card.svg` | Look of the pages; the card picture | No |
| `lib/jspsych/` | jsPsych and plugins (stored here, no CDN needed) | No |
| `google_apps_script/` | `Code.gs` (the Drive receiver) and its set-up steps | Once, at set-up |

## Data

Each participant produces three files, saved into the Drive folder:

| Real data | Pilot (`?pilot=1`) | Test (`short=1`, `skipchinrest=1`) | Contents |
|---|---|---|---|
| `CODE.csv` | `_pilot_CODE.csv` | `_test_CODE.csv` | One row per trial, columns exactly as in the analysis pipeline's `DATA_DICTIONARY.md` |
| `_session_CODE.csv` | `_pilot_session_CODE.csv` | `_test_session_CODE.csv` | Screen measurement, browser, refresh rate, comments |
| `_raw_CODE.json` | `_pilot_raw_CODE.json` | `_test_raw_CODE.json` | Everything jsPsych recorded |

`clean_and_summarise.py` ignores every file whose name starts with `_`, so
only real trial files enter the analysis, even if everything sits in one folder.

If `GOOGLE_SCRIPT_URL` is empty, the task runs in local mode and offers the
files as downloads at the end. If saving fails (after three tries), the
participant sees download links and the contact e-mail.

## Links for testing

    ...?short=1&skipchinrest=1      3-minute test (26 trials, no card step)  -> _test_ files
    ...?pilot=1&pid=PILOT01         full pilot session                       -> _pilot_ files
    .../preview.html                display checker

Real participants get the plain link (or the Prolific link) with none of these options.

## Tested

Run end-to-end in headless Chromium 158 (full 320-trial session and short
sessions, with and without the screen measurement): no console errors;
measured dot duration 150.0 ms ± 0.1 at 60 Hz; response times within
~10 ms of the key press; output read without changes by all three analysis
steps (`clean_and_summarise.py`, `confirmatory_stats.py`, `fit_model.py`).
Saving was tested against a local mock of the Apps Script web app (cross-
origin, with Google's redirect): files saved once each; with the receiver
failing, the download fallback appeared after three tries.

## Licence

Study code: MIT, Computational Cognition Laboratory, Krea University.
jsPsych and plugins: MIT (see `lib/jspsych/THIRD_PARTY.md`).
