/* =====================================================================
   experiment.js - the ORDER of everything in the session.
   You do not need to edit this file; settings live in config.js.

   URL options (add after the address, e.g. .../?short=1&skipchinrest=1):
     PROLIFIC_PID=... or pid=...  participant code (otherwise random)
     pilot=1          full session, files saved as _pilot_... (kept apart)
     short=1          quick test version (26 trials), files saved as _test_...
     skipchinrest=1   skip the card/blind-spot measurement (files: _test_...)
   Real-data files have no prefix; files starting with "_" are ignored by
   the analysis (clean_and_summarise.py).
   ===================================================================== */

(function () {
  "use strict";
  const S = SETTINGS;
  const params = new URLSearchParams(window.location.search);
  const MODE = params.get("short") === "1" ? "short" : "full";
  const SKIP_CHINREST = params.get("skipchinrest") === "1";
  const AUTOTEST = params.get("autotest") === "1";
  const PILOT = params.get("pilot") === "1";
  const IS_TEST = MODE === "short" || SKIP_CHINREST || AUTOTEST;
  const TAG = IS_TEST ? "test" : (PILOT ? "pilot" : "");   // "" = real data

  // ---------- participant code and random seed
  const cleanId = (s) => (s || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
  const randomCode = (n) => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const v = crypto.getRandomValues(new Uint32Array(n));
    return Array.from(v, x => chars[x % chars.length]).join("");
  };
  const PID = cleanId(params.get("PROLIFIC_PID") || params.get("pid")) || ("P" + randomCode(8));
  const SEED = crypto.getRandomValues(new Uint32Array(1))[0];

  // ---------- values filled in during the session
  let PX_PER_DEG = S.FALLBACK_PX_PER_DEG;
  let REFRESH_HZ = 60;
  let BROWSER = "", OS = "";
  const session = {
    participant_id: PID,
    task_version: S.TASK_VERSION,
    mode: MODE,
    file_tag: TAG || "real",
    seed: SEED,
    start_time: new Date().toISOString(),
    end_time: "",
    study_id: cleanId(params.get("STUDY_ID")),
    session_id: cleanId(params.get("SESSION_ID")),
    chinrest_skipped: SKIP_CHINREST ? 1 : 0,
    px_per_deg: "",
    viewing_distance_cm: "",
    field_fits_screen: "",
    browser: "", browser_version: "", os: "", refresh_hz: "",
    window_width: "", window_height: "",
    screen_width: window.screen.width, screen_height: window.screen.height,
    device_pixel_ratio: window.devicePixelRatio || 1,
    adult_confirmed: "", vision_confirmed: "",
    comments: "",
    autotest: AUTOTEST ? 1 : 0,
  };

  const fill = (html) => html
    .replace(/%DURATION%/g, S.DURATION_TEXT)
    .replace(/%CONTACT%/g, `${S.CONTACT_NAME} (<a href="mailto:${S.CONTACT_EMAIL}">${S.CONTACT_EMAIL}</a>)`);

  // ---------- CSV helpers
  const TRIAL_COLUMNS = ["participant_id", "trial_index", "block", "trial_type",
    "condition", "n_items", "response", "correct", "rt_ms", "display_ms",
    "refresh_hz", "timing_flag", "contrasts", "positions_deg", "browser", "os"];
  const csvCell = (v) => {
    const s = v === undefined || v === null ? "" : String(v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const toCsv = (rows, cols) =>
    [cols.join(",")].concat(rows.map(r => cols.map(c => csvCell(r[c])).join(","))).join("\n") + "\n";

  const trialsCsv = () => {
    const rows = jsPsych.data.get().filter({ task: "enumeration" }).values()
      .map((r, i) => ({
        participant_id: PID, trial_index: i, block: r.block,
        trial_type: r.trial_kind, condition: r.condition, n_items: r.n_items,
        response: r.response, correct: r.correct, rt_ms: r.rt_ms,
        display_ms: r.display_ms, refresh_hz: r.refresh_hz,
        timing_flag: r.timing_flag, contrasts: r.contrasts,
        positions_deg: r.positions_deg, browser: BROWSER, os: OS,
      }));
    return toCsv(rows, TRIAL_COLUMNS);
  };
  const sessionCsv = () => toCsv([session], Object.keys(session));
  const rawJson = () => jsPsych.data.get().json();

  // Real data:  CODE.csv, _session_CODE.csv, _raw_CODE.json
  // Pilot/test: _pilot_CODE.csv, _pilot_session_CODE.csv, ... (_test_ likewise)
  const pre = TAG ? `_${TAG}_` : "";
  const FILES = () => [
    { name: `${pre}${PID}.csv`, text: trialsCsv(), type: "text/csv", essential: true },
    { name: `${pre || "_"}session_${PID}.csv`, text: sessionCsv(), type: "text/csv", essential: true },
    { name: `${pre || "_"}raw_${PID}.json`, text: rawJson(), type: "application/json", essential: false },
  ];

  // ---------- sending a file to the Google Drive receiver (Apps Script)
  const postFile = async (f) => {
    const body = JSON.stringify({ study: S.STUDY_KEY, filename: f.name, content: f.text });
    for (let attempt = 1; attempt <= 3; attempt++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 30000);
      try {
        // text/plain keeps this a "simple" request (no CORS pre-flight)
        const res = await fetch(S.GOOGLE_SCRIPT_URL, {
          method: "POST", body, signal: ctrl.signal, redirect: "follow",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
        });
        clearTimeout(timer);
        const reply = await res.json();
        if (reply && reply.ok) return true;
        console.warn("Receiver refused " + f.name + ": " + (reply && reply.message));
      } catch (err) {
        clearTimeout(timer);
        console.warn("Upload attempt " + attempt + " for " + f.name + " failed: " + err);
      }
      await new Promise(r => setTimeout(r, 1500 * attempt));
    }
    return false;
  };
  let SAVE_OK = null;

  // ---------- jsPsych
  const jsPsych = initJsPsych({
    show_progress_bar: true,
    auto_update_progress_bar: true,
    message_progress_bar: "Progress",
  });
  window.jsPsych = jsPsych;   // handy for checking in the browser console
  jsPsych.data.addProperties({ participant_id: PID });

  const T = [];   // the timeline

  // 1. Information and consent
  T.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `<div class="page">${fill(S.INFO_AND_CONSENT_HTML)}</div>`,
    choices: ["I agree", "I do not agree"],
    data: { page: "consent" },
    on_finish: (d) => {
      if (d.response !== 0) {
        jsPsych.abortExperiment(`<div class="page"><p>You chose not to take part.
          Thank you for your time. You can now close this window.</p></div>`);
      }
    },
  });

  // 2. Eligibility
  T.push({
    type: jsPsychSurveyHtmlForm,
    preamble: `<div class="page"><h2>Two quick questions</h2></div>`,
    html: `<div class="page form">
      <p><b>Are you 18 years old or older?</b><br>
        <label><input type="radio" name="adult" value="yes" required> Yes</label>
        <label><input type="radio" name="adult" value="no"> No</label></p>
      <p><b>Do you have normal vision, or vision corrected to normal with
        glasses or contact lenses?</b><br>
        <label><input type="radio" name="vision" value="yes" required> Yes</label>
        <label><input type="radio" name="vision" value="no"> No</label></p>
      </div>`,
    button_label: "Continue",
    data: { page: "eligibility" },
    on_finish: (d) => {
      session.adult_confirmed = d.response.adult;
      session.vision_confirmed = d.response.vision;
      if (d.response.adult !== "yes" || d.response.vision !== "yes") {
        jsPsych.abortExperiment(`<div class="page"><p>Thank you. Unfortunately
          this study is only for adults with normal or corrected-to-normal
          vision. You can now close this window.</p></div>`);
      }
    },
  });

  // 3. Browser check (desktop/laptop only, window size, refresh rate)
  T.push({
    type: jsPsychBrowserCheck,
    skip_features: ["webcam", "microphone", "webaudio"],
    vsync_frame_count: 120,
    minimum_width: 800,
    minimum_height: 500,
    window_resize_message: `<p>Your browser window is too small for this study.
      Please make it larger (or maximise it).</p>
      <p>Minimum size: <span id="browser-check-min-width"></span> &times;
      <span id="browser-check-min-height"></span> pixels. Current size:
      <span id="browser-check-actual-width"></span> &times;
      <span id="browser-check-actual-height"></span> pixels.</p>`,
    inclusion_function: (d) => !d.mobile,
    exclusion_message: () => `<div class="page"><p>This study needs a laptop
      or desktop computer with a keyboard. It cannot be done on a phone or
      tablet. Thank you for your interest.</p></div>`,
    data: { page: "browser_check" },
    on_finish: (d) => {
      const hz = Number(d.vsync_rate);
      REFRESH_HZ = Number.isFinite(hz) && hz > 20 && hz < 400 ? hz : 60;
      BROWSER = d.browser || "";
      OS = d.os || "";
      Object.assign(session, {
        browser: BROWSER, browser_version: d.browser_version || "", os: OS,
        refresh_hz: Math.round(REFRESH_HZ * 10) / 10,
        window_width: d.width, window_height: d.height,
      });
    },
  });

  // 4. Full screen
  T.push({
    type: jsPsychFullscreen,
    fullscreen_mode: true,
    message: `<div class="page"><p>The study runs in full-screen mode.
      Please keep it full screen until the end, and switch off other
      programs that might pop up messages.</p></div>`,
    button_label: "Switch to full screen",
    data: { page: "fullscreen" },
  });

  // 5. Screen measurement (card + blind spot)
  if (!SKIP_CHINREST) {
    T.push({
      type: jsPsychHtmlButtonResponse,
      stimulus: `<div class="page"><h2>Measuring your screen</h2>
        <p>Next, we measure your screen and how far you sit from it, so the
        dots are the same size for everyone. This takes about 2 minutes.</p>
        <p>You will need a <b>bank card, ID card or library card</b>
        (any card of the standard credit-card size).</p>
        <p>Please sit as you will for the rest of the study, and stay in
        that position.</p></div>`,
      choices: ["I have a card ready"],
      data: { page: "chinrest_intro" },
    });
    T.push({
      type: jsPsychVirtualChinrest,
      blindspot_reps: 5,
      resize_units: "none",
      item_path: "assets/card.svg",
      data: { page: "chinrest" },
      on_finish: (d) => {
        if (Number.isFinite(d.px2deg) && d.px2deg > 0) PX_PER_DEG = d.px2deg;
        session.px_per_deg = Math.round(PX_PER_DEG * 100) / 100;
        session.viewing_distance_cm = Math.round(d.view_dist_mm) / 10;
      },
    });
  } else {
    session.px_per_deg = PX_PER_DEG;
  }

  // 6. Does the dot field fit on the screen?
  T.push({
    timeline: [{
      type: jsPsychHtmlButtonResponse,
      stimulus: `<div class="page"><p>The display may be slightly too large for
        your screen. Please make sure the browser is in full-screen mode and
        sit at a comfortable distance. If you can, use a larger screen.</p></div>`,
      choices: ["Continue"],
      data: { page: "field_warning" },
    }],
    conditional_function: () => {
      const fieldPx = (S.FIELD_DIAMETER_DEG + 0.5) * PX_PER_DEG;
      const fits = fieldPx <= 0.95 * Math.min(window.innerWidth, window.innerHeight);
      session.field_fits_screen = fits ? 1 : 0;
      return !fits;
    },
  });

  // 7. Instructions
  const trialSketch = `
    <svg class="sketch" viewBox="0 0 560 120" role="img"
         aria-label="Cross, then dots, then a jumble, then the question">
      ${["Cross", "Dots (very brief)", "Jumble", "How many?"].map((t, i) => `
        <g transform="translate(${i * 140},0)">
          <rect x="5" y="20" width="120" height="80" fill="#808080" stroke="#333"/>
          <text x="65" y="14" text-anchor="middle" font-size="13">${t}</text>
        </g>`).join("")}
      <path d="M58 60h14M65 53v14" stroke="#111" stroke-width="2"/>
      <circle cx="175" cy="45" r="6" fill="#a7a7a7"/><circle cx="215" cy="75" r="6" fill="#bcbcbc"/>
      <circle cx="245" cy="50" r="6" fill="#999"/>
      ${[[300,35],[322,60],[345,42],[368,78],[390,50],[410,32],[312,88],[335,82],
         [358,28],[380,92],[402,70],[418,90],[306,58],[350,63],[396,30],[326,40],
         [372,55],[414,55],[340,94],[388,72]].map(([x, y], k) =>
        `<circle cx="${(290 + (x - 300) * 0.9).toFixed(1)}" cy="${(31 + (y - 28) * 0.9).toFixed(1)}" r="8" fill="rgb(${145 + (k * 7) % 25},${145 + (k * 7) % 25},${145 + (k * 7) % 25})"/>`).join("")}
      <text x="485" y="65" text-anchor="middle" font-size="12" fill="#fff">How many?</text>
    </svg>`;
  T.push({
    type: jsPsychInstructions,
    pages: [
      `<div class="page"><h2>What you will do</h2>
        <p>On each trial:</p>
        <ol>
          <li>A small <b>cross</b> appears in the middle. Look at it.</li>
          <li>Some <b>dots</b> flash very briefly (1 to 8 dots).</li>
          <li>A <b>jumble</b> of circles covers them.</li>
          <li>Type <b>how many dots</b> you saw, using the number keys 1 to 9.</li>
        </ol>${trialSketch}</div>`,
      `<div class="page"><h2>Tips</h2>
        <ul>
          <li>The dots are on screen for a very short time. That is on purpose.
              Nobody can count them one by one.</li>
          <li><b>Accuracy matters more than speed.</b> Take your time to answer.</li>
          <li>If you are not sure, give your <b>best guess</b>.</li>
          <li>Count every dot, whatever it looks like.</li>
          <li>Keep your eyes on the cross at the start of each trial.</li>
        </ul></div>`,
      `<div class="page"><h2>Practice first</h2>
        <p>You will start with a few <b>practice trials</b>. After each one,
        you will see whether you were right.</p>
        <p>Then the main part begins: about 300 trials in 4 blocks, with a
        break after each block. There is no feedback in the main part.</p>
        <p>Put your fingers near the number keys, then click <b>Next</b>.</p></div>`,
    ],
    show_clickable_nav: true,
    button_label_previous: "Back",
    button_label_next: "Next",
    data: { page: "instructions" },
  });

  // ---------- build the trial list
  const built = Stim.buildTrials(SEED, S, MODE);
  const dotTrial = (t) => ({
    type: jsPsychDotEnumeration,
    n_items: t.n_items,
    contrasts: t.contrasts,
    positions_deg: t.positions_deg,
    mask: t.mask,
    condition: t.condition,
    trial_kind: t.trial_kind,
    block: t.block,
    feedback: t.feedback,
    px_per_deg: () => PX_PER_DEG,
    refresh_hz: () => REFRESH_HZ,
    background_grey: S.BACKGROUND_GREY,
    dot_radius_deg: S.DOT_RADIUS_DEG,
    mask_disc_radius_deg: S.MASK_DISC_RADIUS_DEG,
    fixation_ms: S.FIXATION_MS,
    dots_ms: S.DOTS_MS,
    mask_ms: S.MASK_MS,
    iti_ms: S.ITI_MS,
    feedback_ms: S.FEEDBACK_MS,
    expose_state: AUTOTEST,
    data: { task: "enumeration" },
  });

  // 8. Practice
  built.practice.forEach(t => T.push(dotTrial(t)));
  T.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `<div class="page"><h2>Practice finished</h2>
      <p>Now the main part starts. From here on there is <b>no feedback</b>.</p>
      <p>Remember: accuracy matters more than speed, and a best guess is
      fine.</p></div>`,
    choices: ["Start the main part"],
    data: { page: "practice_end" },
  });

  // 9. Main blocks with breaks
  for (let b = 1; b <= built.nBlocks; b++) {
    built.main.filter(t => t.block === b).forEach(t => T.push(dotTrial(t)));
    if (b < built.nBlocks) {
      T.push({
        type: jsPsychHtmlButtonResponse,
        stimulus: `<div class="page"><h2>Block ${b} of ${built.nBlocks} done</h2>
          <p>Take a short break. Rest your eyes and stretch if you like.</p>
          <p>When you are ready, click <b>Continue</b>.</p></div>`,
        choices: ["Continue"],
        data: { page: "break", after_block: b },
      });
    }
  }

  // 10. Comments
  T.push({
    type: jsPsychSurveyHtmlForm,
    preamble: `<div class="page"><h2>Almost done</h2></div>`,
    html: `<div class="page form">
      <p>Did anything go wrong, or was anything unclear? (optional)</p>
      <textarea name="comments" rows="4" cols="60"></textarea></div>`,
    button_label: "Continue",
    data: { page: "comments" },
    on_finish: (d) => {
      session.comments = (d.response.comments || "").slice(0, 1000);
      session.end_time = new Date().toISOString();
    },
  });

  // 11. Save the data
  const downloadPage = (headline) => ({
    type: jsPsychHtmlButtonResponse,
    stimulus: () => {
      const links = FILES().map(f => {
        const url = URL.createObjectURL(new Blob([f.text], { type: f.type }));
        return `<li><a class="dl" href="${url}" download="${f.name}">Download ${f.name}</a></li>`;
      }).join("");
      return `<div class="page">${headline}<ul class="downloads">${links}</ul></div>`;
    },
    choices: ["Continue"],
    data: { page: "download" },
  });

  if (S.GOOGLE_SCRIPT_URL) {
    T.push({
      type: jsPsychHtmlButtonResponse,
      stimulus: `<div class="page"><h2>Saving your answers&hellip;</h2>
        <p>Please wait and do not close this window. This takes a few seconds.</p></div>`,
      choices: [],
      data: { page: "saving" },
      on_load: () => {
        const files = FILES();
        Promise.all(files.map(f => postFile(f).then(ok => ({ f, ok }))))
          .then(results => {
            SAVE_OK = results.filter(r => r.f.essential).every(r => r.ok);
            jsPsych.finishTrial({
              page: "saving", save_ok: SAVE_OK,
              save_results: results.map(r => r.f.name + ":" + (r.ok ? "ok" : "FAILED")).join(" "),
            });
          });
      },
    });
    T.push({
      timeline: [downloadPage(`<h2>Saving did not work</h2>
        <p>Sorry, your answers could not be sent automatically. Please download
        the files below and e-mail them to
        <a href="mailto:${S.CONTACT_EMAIL}">${S.CONTACT_EMAIL}</a>.</p>`)],
      conditional_function: () => SAVE_OK === false,
    });
  } else {
    T.push(downloadPage(`<h2>Local mode: data not sent anywhere</h2>
      <p>No <code>GOOGLE_SCRIPT_URL</code> is set in <code>config.js</code>, so
      nothing was uploaded. Download the files below to check them.</p>`));
  }

  // 12. Leave full screen, debrief, finish
  T.push({ type: jsPsychFullscreen, fullscreen_mode: false, delay_after: 0 });
  T.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `<div class="page">${fill(S.DEBRIEF_HTML)}
      <p>Your participant code is <b>${PID}</b>.</p></div>`,
    choices: [S.COMPLETION_URL ? "Finish and return" : "Finish"],
    data: { page: "debrief" },
    on_finish: () => {
      if (S.COMPLETION_URL) window.location.href = S.COMPLETION_URL;
    },
  });
  T.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `<div class="page"><h2>All done</h2>
      <p>Thank you! You can now close this window.</p></div>`,
    choices: [],
    trial_duration: null,
    data: { page: "end" },
  });

  if (PILOT && !IS_TEST) {
    T.unshift({
      type: jsPsychHtmlButtonResponse,
      stimulus: `<div class="page"><div class="placeholder-banner">PILOT SESSION:
        the data are saved separately and are not part of the study.</div></div>`,
      choices: ["OK"],
    });
  }
  if (MODE === "short") {
    T.unshift({
      type: jsPsychHtmlButtonResponse,
      stimulus: `<div class="page"><div class="placeholder-banner">TEST VERSION
        (short=1): only 26 trials. Never use this link for real participants.</div></div>`,
      choices: ["OK"],
    });
  }

  jsPsych.run(T);
})();
