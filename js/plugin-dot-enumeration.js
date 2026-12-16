/* =====================================================================
   plugin-dot-enumeration.js - one counting trial, timed by screen frames.

   fixation -> dots -> mask -> "How many?" (keys 1-9) -> [feedback] -> blank

   Timing is done with requestAnimationFrame, i.e. in whole screen frames.
   The time the dots were actually on screen is measured on every trial
   (display_ms). A trial is flagged (timing_flag = 1) if that differs from
   the intended duration by more than one frame.
   You do not need to edit this file.
   ===================================================================== */

var jsPsychDotEnumeration = (function (jspsych) {
  "use strict";
  const PT = jspsych.ParameterType;

  const info = {
    name: "dot-enumeration",
    version: "1.0.0",
    parameters: {
      n_items: { type: PT.INT, default: undefined },
      contrasts: { type: PT.COMPLEX, default: undefined },
      positions_deg: { type: PT.COMPLEX, default: undefined },
      mask: { type: PT.COMPLEX, default: [] },
      condition: { type: PT.STRING, default: "" },
      trial_kind: { type: PT.STRING, default: "experimental" },
      block: { type: PT.INT, default: 0 },
      feedback: { type: PT.BOOL, default: false },
      px_per_deg: { type: PT.FLOAT, default: 37.6 },
      refresh_hz: { type: PT.FLOAT, default: 60 },
      background_grey: { type: PT.INT, default: 128 },
      dot_radius_deg: { type: PT.FLOAT, default: 0.3 },
      mask_disc_radius_deg: { type: PT.FLOAT, default: 0.35 },
      fixation_ms: { type: PT.INT, default: 500 },
      dots_ms: { type: PT.INT, default: 150 },
      mask_ms: { type: PT.INT, default: 200 },
      iti_ms: { type: PT.INT, default: 500 },
      feedback_ms: { type: PT.INT, default: 1000 },
      expose_state: { type: PT.BOOL, default: false },  // automated testing only
    },
    data: {
      trial_kind: { type: PT.STRING },
      condition: { type: PT.STRING },
      n_items: { type: PT.INT },
      response: { type: PT.INT },
      correct: { type: PT.INT },
      rt_ms: { type: PT.FLOAT },
      display_ms: { type: PT.FLOAT },
      mask_ms_measured: { type: PT.FLOAT },
      refresh_hz: { type: PT.FLOAT },
      timing_flag: { type: PT.INT },
      contrasts: { type: PT.STRING },
      positions_deg: { type: PT.STRING },
      block: { type: PT.INT },
    },
  };

  class DotEnumerationPlugin {
    constructor(jsPsych) { this.jsPsych = jsPsych; }

    trial(display_element, trial) {
      const S = typeof SETTINGS !== "undefined" ? SETTINGS : {};
      const bg = trial.background_grey;
      const bgCss = `rgb(${bg},${bg},${bg})`;
      const frameMs = 1000 / (trial.refresh_hz > 0 ? trial.refresh_hz : 60);

      // ---- canvas covering the whole window
      display_element.innerHTML =
        '<canvas id="dot-canvas" style="position:fixed;left:0;top:0;' +
        'width:100vw;height:100vh;cursor:none;"></canvas>';
      const canvas = display_element.querySelector("#dot-canvas");
      const dpr = window.devicePixelRatio || 1;
      const W = window.innerWidth, H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cx = W / 2, cy = H / 2, ppd = trial.px_per_deg;

      const greyOf = c => Stim.weberToGrey(c, bg);
      const clear = () => { ctx.fillStyle = bgCss; ctx.fillRect(0, 0, W, H); };
      const disc = (xDeg, yDeg, rDeg, g) => {
        ctx.fillStyle = `rgb(${g},${g},${g})`;
        ctx.beginPath();
        // y in degrees is "up"; canvas y is "down"
        ctx.arc(cx + xDeg * ppd, cy - yDeg * ppd, rDeg * ppd, 0, 2 * Math.PI);
        ctx.fill();
      };
      const drawFixation = () => {
        clear();
        const a = Math.max(6, 0.25 * ppd);
        ctx.strokeStyle = "rgb(20,20,20)";
        ctx.lineWidth = Math.max(2, 0.05 * ppd);
        ctx.beginPath();
        ctx.moveTo(cx - a, cy); ctx.lineTo(cx + a, cy);
        ctx.moveTo(cx, cy - a); ctx.lineTo(cx, cy + a);
        ctx.stroke();
      };
      const drawDots = () => {
        clear();
        trial.positions_deg.forEach((p, i) =>
          disc(p[0], p[1], trial.dot_radius_deg, greyOf(trial.contrasts[i])));
      };
      const drawMask = () => {
        clear();
        trial.mask.forEach(m => disc(m[0], m[1], trial.mask_disc_radius_deg, greyOf(m[2])));
      };
      const drawText = (lines) => {
        clear();
        ctx.fillStyle = "rgb(255,255,255)";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        lines.forEach((ln, i) => {
          ctx.font = (i === 0 ? "bold 30px" : "20px") +
            " 'Atkinson Hyperlegible', Arial, sans-serif";
          ctx.fillText(ln, cx, cy + (i - (lines.length - 1) / 2) * 44);
        });
      };
      const setState = (s) => {
        if (trial.expose_state) {
          document.body.dataset.state = s;
          document.body.dataset.n = s === "response" ? String(trial.n_items) : "";
        }
      };

      // ---- frame-locked sequence
      let phase = "fixation", t0 = null, tDots = null, tMask = null, tPrompt = null;
      let rafId = null;
      const step = (ts) => {
        if (phase === "fixation") {
          if (t0 === null) { drawFixation(); t0 = ts; setState("fixation"); }
          else if (ts - t0 >= trial.fixation_ms - frameMs / 2) {
            drawDots(); tDots = ts; phase = "dots"; setState("dots");
          }
        } else if (phase === "dots") {
          if (ts - tDots >= trial.dots_ms - frameMs / 2) {
            drawMask(); tMask = ts; phase = "mask"; setState("mask");
          }
        } else if (phase === "mask") {
          if (ts - tMask >= trial.mask_ms - frameMs / 2) {
            drawText(["How many dots?", "Type a number from 1 to 9"]);
            tPrompt = ts; phase = "response";
            setState("response");
            startResponse();
            return;
          }
        }
        rafId = requestAnimationFrame(step);
      };

      const startResponse = () => {
        this.jsPsych.pluginAPI.getKeyboardResponse({
          callback_function: (info) => afterResponse(info),
          valid_responses: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
          rt_method: "performance",
          persist: false,
          allow_held_key: false,
        });
      };

      const afterResponse = (info) => {
        const response = parseInt(info.key, 10);
        const correct = response === trial.n_items ? 1 : 0;
        const displayMs = tMask - tDots;
        const data = {
          trial_kind: trial.trial_kind,
          condition: trial.condition,
          n_items: trial.n_items,
          response: response,
          correct: correct,
          rt_ms: Math.round(info.rt * 10) / 10,
          display_ms: Math.round(displayMs * 100) / 100,
          mask_ms_measured: Math.round((tPrompt - tMask) * 100) / 100,
          refresh_hz: Math.round(trial.refresh_hz * 10) / 10,
          timing_flag: Math.abs(displayMs - trial.dots_ms) > frameMs ? 1 : 0,
          contrasts: trial.contrasts.map(c => c.toFixed(3)).join(";"),
          positions_deg: trial.positions_deg
            .map(p => p[0].toFixed(2) + "," + p[1].toFixed(2)).join(";"),
          block: trial.block,
        };
        const finish = () => {
          clear(); setState("iti");
          this.jsPsych.pluginAPI.setTimeout(() => {
            setState("");
            display_element.innerHTML = "";
            this.jsPsych.finishTrial(data);
          }, trial.iti_ms);
        };
        if (trial.feedback) {
          setState("feedback");
          drawText(correct ? ["Correct!"]
                           : [`There were ${trial.n_items} dot${trial.n_items > 1 ? "s" : ""}.`]);
          this.jsPsych.pluginAPI.setTimeout(finish, trial.feedback_ms);
        } else {
          finish();
        }
      };

      rafId = requestAnimationFrame(step);
    }
  }
  DotEnumerationPlugin.info = info;
  return DotEnumerationPlugin;
})(jsPsychModule);
