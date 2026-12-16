/* =====================================================================
   stimuli.js - everything about WHAT is shown (not when).
   Contrast -> grey level, dot positions, masks, and the trial list.
   You do not need to edit this file.
   ===================================================================== */

const Stim = (function () {
  "use strict";

  /* ---------- seeded random numbers (so every list can be rebuilt) ---- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* ---------- contrast -> grey level (standard sRGB formula) --------- */
  function srgbToLinear(v) {
    v = v / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }
  function linearToSrgb(y) {
    const v = y <= 0.0031308 ? 12.92 * y : 1.055 * Math.pow(y, 1 / 2.4) - 0.055;
    return v * 255;
  }
  /** Grey level (0-255) of a dot with Weber contrast c on a background
   *  of grey level bg. */
  function weberToGrey(c, bg) {
    const g = Math.round(linearToSrgb(srgbToLinear(bg) * (1 + c)));
    return Math.max(0, Math.min(255, g));
  }

  function linspace(lo, hi, n) {
    if (n === 1) return [(lo + hi) / 2];
    const out = [];
    for (let i = 0; i < n; i++) out.push(lo + (hi - lo) * i / (n - 1));
    return out;
  }

  /** The contrasts for one display, in random order. */
  function contrastsFor(n, condition, S, rng) {
    if (condition === "visibility") return [S.VISIBILITY_CONTRAST];
    if (n === 1) return [S.MEAN_CONTRAST];
    const [lo, hi] = S.CONTRAST_RANGES[condition];
    return shuffle(linspace(lo, hi, n), rng);
  }

  /** n dot positions in degrees, inside the field, apart from each other
   *  and away from the centre. */
  function dotPositions(n, rng, S) {
    const R = S.FIELD_DIAMETER_DEG / 2 - S.DOT_RADIUS_DEG;
    for (let attempt = 0; attempt < 500; attempt++) {
      const pts = [];
      let tries = 0;
      while (pts.length < n && tries < 2000) {
        tries++;
        const r = R * Math.sqrt(rng());
        const a = 2 * Math.PI * rng();
        const p = [r * Math.cos(a), r * Math.sin(a)];
        if (Math.hypot(p[0], p[1]) < S.MIN_ECCENTRICITY_DEG) continue;
        if (pts.every(q => Math.hypot(p[0] - q[0], p[1] - q[1]) >= S.MIN_SEPARATION_DEG)) {
          pts.push(p);
        }
      }
      if (pts.length === n) return pts;
    }
    throw new Error("Could not place " + n + " dots; check the display settings.");
  }

  /** Random overlapping discs that cover the dot field (the mask). */
  function maskDiscs(rng, S) {
    const R = S.FIELD_DIAMETER_DEG / 2;
    const [lo, hi] = S.MASK_CONTRAST_RANGE;
    const out = [];
    for (let i = 0; i < S.MASK_DISCS; i++) {
      const r = R * Math.sqrt(rng());
      const a = 2 * Math.PI * rng();
      out.push([r * Math.cos(a), r * Math.sin(a), lo + (hi - lo) * rng()]);
    }
    return out;
  }

  /** Builds every trial of the session.
   *  mode "full": the preregistered design.
   *  mode "short": a quick version for testing (NOT for real data). */
  function buildTrials(seed, S, mode) {
    const rng = mulberry32(seed);
    const reps = mode === "short" ? 1 : S.REPS;
    const nVis = mode === "short" ? 2 : S.N_VISIBILITY;
    const nPrac = mode === "short" ? 4 : S.N_PRACTICE;
    const nBlocks = mode === "short" ? 2 : S.N_BLOCKS;

    const make = (kind, condition, n, block, feedback) => ({
      trial_kind: kind, condition, n_items: n, block, feedback,
      contrasts: contrastsFor(n, condition, S, rng),
      positions_deg: dotPositions(n, rng, S),
      mask: maskDiscs(rng, S),
    });

    // practice: every N twice (or fewer in short mode), random condition
    let pracN = [];
    while (pracN.length < nPrac) pracN = pracN.concat(S.N_ITEMS);
    pracN = shuffle(pracN.slice(0, nPrac), rng);
    const practice = pracN.map(n =>
      make("practice", S.CONDITIONS[Math.floor(rng() * S.CONDITIONS.length)], n, 0, true));

    // main: conditions x N x reps, plus visibility checks, shuffled
    let main = [];
    for (const c of S.CONDITIONS)
      for (const n of S.N_ITEMS)
        for (let r = 0; r < reps; r++) main.push(["experimental", c, n]);
    for (let v = 0; v < nVis; v++) main.push(["visibility", "visibility", 1]);
    main = shuffle(main, rng);
    const mainTrials = main.map(([k, c, n], i) =>
      make(k, c, n, 1 + Math.floor(i * nBlocks / main.length), false));

    return { practice, main: mainTrials, nBlocks };
  }

  return { mulberry32, shuffle, weberToGrey, linspace, contrastsFor,
           dotPositions, maskDiscs, buildTrials };
})();
