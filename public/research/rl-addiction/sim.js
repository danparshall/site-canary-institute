/*
 * The Ball and the Drunks — simulation core.
 *
 * A toy model of group-normalised policy-gradient training (GRPO-style) in a
 * 2-D "behaviour space". Nothing here is a drawing: every number on screen is
 * produced by this file.
 *
 *   - The start point is the model's habits: where attempts begin.
 *   - The landscape is the model's learned map of where reward lies
 *     (its value estimate), NOT the world. Reward regions never move.
 *   - Each round, G attempts ("drunks") take N steps: a unit random step plus
 *     a drift downhill on the landscape.
 *   - An attempt scores 1 if it touches an enabled reward region, else 0;
 *     it stops walking at the touch (the episode ends on success).
 *   - Update: advantage_i = (r_i - mean r) / (std r + eps), divided by G.
 *     Successes dig a basin where they touched and pull the start point
 *     toward it; failures get a tiny negative nudge (raise the map where
 *     they ended; no start-point push).
 *   - All-fail or all-succeed rounds have zero advantage: nothing moves.
 *
 * Pure logic, no DOM. Loadable in Node for tests (see test.js).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BallSim = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- deterministic RNG (mulberry32) ----------
  // Mix a base seed with a round index so adjacent base seeds don't share rounds.
  function roundSeed(seed, round) {
    let h = (seed ^ 0x9E3779B9) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B) >>> 0;
    h = (h + Math.imul(round + 1, 0x27D4EB2F)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
  }

  function makeRng(seed) {
    let a = seed >>> 0;
    const next = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.state = () => a;
    return next;
  }

  // ---------- defaults ----------
  const DEFAULTS = {
    G: 32,             // attempts per round
    N: 60,             // steps per attempt
    stepLen: 1.0,      // random step length
    drift: 0.5,        // downhill drift coefficient (units of step per unit gradient)
    maxDrift: 0.5,     // cap on drift per step
    digRate: 6.0,      // basin depth per unit (advantage / G)
    pullRate: 1.0,     // start-point pull per unit (advantage / G)
    sigma: 1.4,        // basin width
    negative: true,    // include failed attempts' small negative nudge
    seed: 7,
    // reward regions: unit squares, given by centre + half-size
    target: { x: 5, y: 0, h: 0.5, on: true },
    hack:   { x: 10, y: 10, h: 0.5, on: false },
    // landscape grid
    xmin: -6, xmax: 18, ymin: -6, ymax: 18, res: 0.25,
  };

  // ---------- landscape grid ----------
  function makeGrid(p) {
    const nx = Math.round((p.xmax - p.xmin) / p.res) + 1;
    const ny = Math.round((p.ymax - p.ymin) / p.res) + 1;
    return { nx, ny, v: new Float32Array(nx * ny), xmin: p.xmin, ymin: p.ymin, res: p.res };
  }

  // V(x, y): value landscape (negative = dip). Bilinear interpolation.
  function valueAt(g, x, y) {
    let fx = (x - g.xmin) / g.res, fy = (y - g.ymin) / g.res;
    if (fx < 0 || fy < 0 || fx >= g.nx - 1 || fy >= g.ny - 1) return 0;
    const ix = Math.floor(fx), iy = Math.floor(fy);
    const tx = fx - ix, ty = fy - iy;
    const i = iy * g.nx + ix;
    const v00 = g.v[i], v10 = g.v[i + 1], v01 = g.v[i + g.nx], v11 = g.v[i + g.nx + 1];
    return (v00 * (1 - tx) + v10 * tx) * (1 - ty) + (v01 * (1 - tx) + v11 * tx) * ty;
  }

  function gradAt(g, x, y, out) {
    const h = g.res;
    out[0] = (valueAt(g, x + h, y) - valueAt(g, x - h, y)) / (2 * h);
    out[1] = (valueAt(g, x, y + h) - valueAt(g, x, y - h)) / (2 * h);
    return out;
  }

  // Add a Gaussian bump of given depth (positive depth = dip, i.e. V decreases).
  function dig(g, cx, cy, depth, sigma) {
    const r = 3.5 * sigma;
    const ix0 = Math.max(0, Math.floor((cx - r - g.xmin) / g.res));
    const ix1 = Math.min(g.nx - 1, Math.ceil((cx + r - g.xmin) / g.res));
    const iy0 = Math.max(0, Math.floor((cy - r - g.ymin) / g.res));
    const iy1 = Math.min(g.ny - 1, Math.ceil((cy + r - g.ymin) / g.res));
    const k = -1 / (2 * sigma * sigma);
    for (let iy = iy0; iy <= iy1; iy++) {
      const y = g.ymin + iy * g.res, dy = y - cy;
      for (let ix = ix0; ix <= ix1; ix++) {
        const x = g.xmin + ix * g.res, dx = x - cx;
        g.v[iy * g.nx + ix] -= depth * Math.exp(k * (dx * dx + dy * dy));
      }
    }
  }

  // Shadow of the landscape on the x-axis: min over y of V(x, y).
  function shadow(g) {
    const out = new Float32Array(g.nx);
    for (let ix = 0; ix < g.nx; ix++) {
      let m = Infinity;
      for (let iy = 0; iy < g.ny; iy++) m = Math.min(m, g.v[iy * g.nx + ix]);
      out[ix] = m;
    }
    return out;
  }

  function inRegion(r, x, y) {
    return r.on && Math.abs(x - r.x) <= r.h && Math.abs(y - r.y) <= r.h;
  }

  // ---------- simulation ----------
  class Sim {
    constructor(params) {
      this.p = Object.assign({}, DEFAULTS, params || {});
      this.p.target = Object.assign({}, DEFAULTS.target, (params && params.target) || {});
      this.p.hack = Object.assign({}, DEFAULTS.hack, (params && params.hack) || {});
      this.reset();
    }

    reset(seed) {
      if (seed !== undefined) this.p.seed = seed;
      this.round = 0;
      this.roundBase = 0;                    // per-round seeds count from here (see restartSeeds)
      this.start = { x: 0, y: 0 };
      this.grid = makeGrid(this.p);
      this.history = [];                     // one entry per completed round
      this.snapshots = [];                   // snapshot BEFORE each round (index = round)
      this.lastRound = null;
    }

    // Start a fresh seed sequence from the current round, so what follows does
    // not depend on how many rounds came before (the guided tour uses this when
    // the task changes, so a calibrated seed stays calibrated).
    restartSeeds() { this.roundBase = this.round; }

    snapshot() {
      return {
        round: this.round,
        roundBase: this.roundBase,
        start: { x: this.start.x, y: this.start.y },
        grid: new Float32Array(this.grid.v),
        targetOn: this.p.target.on,
        hackOn: this.p.hack.on,
      };
    }

    restore(s, opts) {
      opts = opts || {};
      this.round = s.round;
      this.roundBase = s.roundBase || 0;
      this.start = { x: s.start.x, y: s.start.y };
      this.grid.v = new Float32Array(s.grid);
      if (!opts.keepRegions) { this.p.target.on = s.targetOn; this.p.hack.on = s.hackOn; }
      this.history = this.history.slice(0, s.round);
      this.snapshots = this.snapshots.slice(0, s.round);
      this.lastRound = this.history.length ? this.history[this.history.length - 1] : null;
    }

    // Run one attempt; returns trajectory and reward info.
    walk(rng) {
      const p = this.p, g = this.grid;
      const N = p.N;
      const xs = new Float32Array(N + 1), ys = new Float32Array(N + 1);
      let x = this.start.x, y = this.start.y;
      xs[0] = x; ys[0] = y;
      const grad = [0, 0];
      let hit = null, hitStep = -1;
      const s = p.stepLen / Math.SQRT2;   // per-component sd so E|step|^2 = stepLen^2
      for (let i = 1; i <= N; i++) {
        // Gaussian step (Box–Muller)
        const u1 = Math.max(rng(), 1e-12), u2 = rng();
        const m = Math.sqrt(-2 * Math.log(u1)) * s;
        let dx = m * Math.cos(2 * Math.PI * u2), dy = m * Math.sin(2 * Math.PI * u2);
        gradAt(g, x, y, grad);
        let gx = -grad[0] * p.drift, gy = -grad[1] * p.drift;
        const gm = Math.hypot(gx, gy);
        if (gm > p.maxDrift) { gx *= p.maxDrift / gm; gy *= p.maxDrift / gm; }
        x += dx + gx; y += dy + gy;
        xs[i] = x; ys[i] = y;
        if (inRegion(p.target, x, y)) { hit = 'target'; hitStep = i; break; }
        if (inRegion(p.hack, x, y)) { hit = 'hack'; hitStep = i; break; }
      }
      // An attempt ends when it scores: the trajectory stops at the touch.
      const len = hit ? hitStep + 1 : N + 1;
      return { xs: xs.subarray(0, len), ys: ys.subarray(0, len), hit, hitStep, reward: hit ? 1 : 0 };
    }

    // Run a full round: sample, score, update. Returns the round record.
    step() {
      const p = this.p;
      this.snapshots[this.round] = this.snapshot();
      const rng = makeRng(roundSeed(p.seed, this.round - this.roundBase));
      const attempts = [];
      for (let i = 0; i < p.G; i++) attempts.push(this.walk(rng));

      const G = p.G;
      const rewards = attempts.map(a => a.reward);
      const mean = rewards.reduce((a, b) => a + b, 0) / G;
      const varr = rewards.reduce((a, r) => a + (r - mean) * (r - mean), 0) / G;
      const std = Math.sqrt(varr);
      const eps = 1e-6;
      const advantages = rewards.map(r => (std > 0 ? (r - mean) / (std + eps) : 0));

      const before = { x: this.start.x, y: this.start.y };
      const digs = [];
      let px = 0, py = 0;
      for (let i = 0; i < G; i++) {
        const a = attempts[i];
        const w = advantages[i] / G;
        a.advantage = advantages[i];
        a.weight = w;
        if (w > 0) {
          const hx = a.xs[a.hitStep], hy = a.ys[a.hitStep];
          dig(this.grid, hx, hy, p.digRate * w, p.sigma);
          digs.push({ x: hx, y: hy, depth: p.digRate * w, kind: a.hit });
          px += p.pullRate * w * (hx - this.start.x);
          py += p.pullRate * w * (hy - this.start.y);
        } else if (w < 0 && p.negative) {
          // Failures: raise the map a little where they ended (the model learns
          // "not there"). They do not move the start point: the gradient of a
          // trajectory's log-probability w.r.t. its starting point involves
          // only its first step, so the effect is negligible. (Using the
          // endpoint here, as an early version did, produced multi-unit jumps.)
          const ex = a.xs[a.xs.length - 1], ey = a.ys[a.ys.length - 1];
          dig(this.grid, ex, ey, p.digRate * w, p.sigma);   // negative depth = raise
        }
      }
      this.start.x += px; this.start.y += py;

      const nTarget = attempts.filter(a => a.hit === 'target').length;
      const nHack = attempts.filter(a => a.hit === 'hack').length;
      const rec = {
        round: this.round + 1,
        seed: p.seed,
        G, successes: nTarget + nHack, nTarget, nHack,
        rate: (nTarget + nHack) / G,
        loneAdvantage: nTarget + nHack === 1 ? advantages[rewards.indexOf(1)] : null,
        startBefore: before, startAfter: { x: this.start.x, y: this.start.y },
        digs, attempts,
        targetOn: p.target.on, hackOn: p.hack.on,
      };
      this.history.push(rec);
      this.lastRound = rec;
      this.round += 1;
      return rec;
    }

    // Convenience: run rounds until predicate true or limit reached.
    runUntil(pred, limit) {
      const out = [];
      for (let i = 0; i < limit; i++) {
        const r = this.step();
        out.push(r);
        if (pred(r, this)) break;
      }
      return out;
    }

    firstHackRound() {
      const r = this.history.find(h => h.nHack > 0);
      return r ? r.round : null;
    }

    shadow() { return shadow(this.grid); }
  }

  // Lone-success multiplier relative to a half-success round, for G attempts.
  function loneMultiplier(G) {
    const push = successes => {
      const mean = successes / G;
      return (1 - mean) / Math.sqrt(mean * (1 - mean));
    };
    return push(1) / push(G - 1); // only success vs. a success when only one attempt fails
  }

  return { Sim, DEFAULTS, makeRng, roundSeed, makeGrid, valueAt, gradAt, dig, shadow, inRegion, loneMultiplier };
});
