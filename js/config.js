/* =====================================================================
   config.js  -  THE ONLY FILE YOU SHOULD NEED TO EDIT
   ---------------------------------------------------------------------
   Part A: things set up once before going live (Google Drive saving,
           consent text, links).
   Part B: the experimental design. It is PREREGISTERED. Do not change
           Part B after the preregistration is submitted.
   ===================================================================== */

const SETTINGS = {

  /* ------------------------------------------------------------------
     PART A - SET-UP (done once by the supervisor; see google_apps_script/README.md)
     ------------------------------------------------------------------ */

  // Web-app URL of the Google Apps Script that saves the files into the
  // lab's Google Drive folder (see google_apps_script/README.md).
  // Leave "" to run in local mode: the files are then offered as
  // downloads at the end instead of being sent anywhere.
  GOOGLE_SCRIPT_URL: "",

  // Must match STUDY_KEY in google_apps_script/Code.gs.
  STUDY_KEY: "contrast-subitizing",

  // Where to send participants when they finish (e.g. the Prolific
  // completion link). Leave "" to show a thank-you message instead.
  COMPLETION_URL: "",

  // Contact shown to participants.
  CONTACT_NAME: "Dr Rakesh Sengupta",
  CONTACT_EMAIL: "rakesh.sengupta@krea.edu.in",

  // Expected duration, shown on the first page.
  DURATION_TEXT: "about 25 minutes",

  // !!! REPLACE WITH THE IRB-APPROVED TEXT BEFORE COLLECTING ANY DATA !!!
  INFO_AND_CONSENT_HTML: `
    <div class="placeholder-banner">PLACEHOLDER TEXT - replace with the
    IRB-approved information sheet and consent form before collecting data.</div>
    <h2>Information for participants</h2>
    <p>You are invited to take part in a study on how people count briefly
    shown dots. It is run by the Computational Cognition Laboratory,
    Krea University.</p>
    <p><b>What you will do:</b> dots will flash on the screen for a fraction
    of a second, and you will type how many you saw. The study takes
    %DURATION%.</p>
    <p><b>Your data:</b> we do not collect your name, e-mail address or
    IP address. Your answers are stored under a random code.</p>
    <p><b>Your rights:</b> taking part is voluntary. You can stop at any
    time by closing this window.</p>
    <p><b>Questions:</b> %CONTACT%</p>
    <h3>Consent</h3>
    <p>By clicking "I agree", you confirm that you have read this
    information and agree to take part.</p>`,

  // !!! REPLACE WITH THE IRB-APPROVED DEBRIEF !!!
  DEBRIEF_HTML: `
    <div class="placeholder-banner">PLACEHOLDER TEXT - replace with the
    IRB-approved debrief.</div>
    <h2>Thank you!</h2>
    <p>In this study, some displays had dots of equal brightness and others
    had dots that differed in brightness. We are testing whether
    differences in brightness make people miss dots when there are about
    3 to 5 of them, as a computer model of attention predicts.</p>
    <p>If you have questions, contact %CONTACT%.</p>`,

  /* ------------------------------------------------------------------
     PART B - DESIGN (PREREGISTERED: DO NOT CHANGE AFTER PREREGISTERING)
     ------------------------------------------------------------------ */
  N_ITEMS: [1, 2, 3, 4, 5, 6, 7, 8],
  CONDITIONS: ["uniform", "small", "large"],
  REPS: 12,                 // trials per condition x N  -> 288 trials
  N_VISIBILITY: 16,         // single faint dots
  N_PRACTICE: 16,
  N_BLOCKS: 4,

  // Timing (milliseconds)
  FIXATION_MS: 500,
  DOTS_MS: 150,
  MASK_MS: 200,
  ITI_MS: 500,
  FEEDBACK_MS: 1000,        // practice only

  // Display (degrees of visual angle; grey levels 0-255)
  BACKGROUND_GREY: 128,
  DOT_RADIUS_DEG: 0.3,
  FIELD_DIAMETER_DEG: 8,
  MIN_SEPARATION_DEG: 1.2,  // centre to centre
  MIN_ECCENTRICITY_DEG: 1.0,// no dot this close to the centre

  // Contrast (Weber contrast, dots lighter than the background)
  MEAN_CONTRAST: 0.5,
  CONTRAST_RANGES: {
    uniform: [0.5, 0.5],
    small:   [0.35, 0.65],
    large:   [0.2, 0.8],
  },
  VISIBILITY_CONTRAST: 0.2,

  // Mask
  MASK_DISCS: 90,
  MASK_DISC_RADIUS_DEG: 0.35,
  MASK_CONTRAST_RANGE: [0.2, 0.8],

  // Used ONLY if the screen measurement is skipped (?skipchinrest=1,
  // for testing). Roughly a 96-dpi screen viewed from 57 cm.
  FALLBACK_PX_PER_DEG: 37.6,

  TASK_VERSION: "1.0.0",
};
