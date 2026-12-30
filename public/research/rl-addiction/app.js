/* RL is like crack cocaine — interactive page logic (rendering + guided chapters).
 * Depends on sim.js (BallSim). No framework; plain canvas + DOM.
 */
(function () {
  'use strict';
  const { Sim, loneMultiplier } = window.BallSim;

  // ---------- palette (matches canaryinstitute.ai) ----------
  const C = {
    dark: '#1A2A28', accent: '#1A4A44', grey: '#363636', lgrey: '#436058',
    bg: '#FAFAF8', panel: '#f4f4f2', border: '#e5e5e3',
    honest: '#2F7A5A', hack: '#C9822B', drunk: 'rgba(67,96,88,0.55)', drunkTrail: 'rgba(67,96,88,0.18)',
  };
  const FONT_UI = '"Helvetica Neue", Helvetica, Arial, sans-serif';
  const FONT_HEAD = 'Cinzel, "Times New Roman", serif';

  // ---------- view domain ----------
  const DOM = { xmin: -4, xmax: 16, ymin: -4, ymax: 13 };
  const PLANE_ASPECT = (DOM.ymax - DOM.ymin) / (DOM.xmax - DOM.xmin) * 0.98;

  // ---------- state ----------
  const S = {
    sim: new Sim({ seed: 72 }),
    chapter: 0,
    revealed: false,
    peek: false,
    busy: false,
    speed: 1,              // animation speed multiplier
    learnRounds: 0,        // rounds completed in chapter 1
    firstHack: null,
    rewind: null,          // { alarm, chosen, chosenPass, cleanRound, rehackRounds, cleanRehackRounds }
    compare: false,
    trails: null,          // last round's trajectories to draw
    walkFrame: null,       // {rec, step} while animating a walk
    startPath: [],         // history of start-point positions
    saved: null,           // user checkpoint (settings panel)
    preview: null,         // { snap, round } — a checkpoint being previewed (rewind scrubber)
    patched: null,         // the original loophole once the lab has patched it (drawn dashed)
    stripScale: 3,         // depth axis of the side view; grows, never shrinks
    fixRounds: null,
  };

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const el = {
    chapterNav: $('chapter-nav'), narTitle: $('nar-title'), narText: $('nar-text'), narActions: $('nar-actions'),
    labBig: $('lab-big'), labSub: $('lab-sub'), score: $('score'), plane: $('plane'), strip: $('strip'),
    veil: $('veil'), veilText: $('veil-text'), yLabel: $('y-label'), legend: $('legend'),
    settings: $('settings'), status: $('status'),
  };

  // ---------- canvas helpers ----------
  function fitCanvas(cv, aspect, widthFrom) {
    const w = (widthFrom || cv.parentElement).clientWidth;
    const h = Math.round(w * aspect);
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  // plane mapping (equal scale on both axes)
  function planeMap(w, h) {
    const pad = { l: 44, r: 16, t: 14, b: 40 };
    const sx = (w - pad.l - pad.r) / (DOM.xmax - DOM.xmin);
    const sy = (h - pad.t - pad.b) / (DOM.ymax - DOM.ymin);
    const s = Math.min(sx, sy);
    const ox = pad.l + ((w - pad.l - pad.r) - s * (DOM.xmax - DOM.xmin)) / 2;
    const oy = pad.t + ((h - pad.t - pad.b) - s * (DOM.ymax - DOM.ymin)) / 2;
    return {
      s, pad,
      x: (u) => ox + (u - DOM.xmin) * s,
      y: (v) => oy + (DOM.ymax - v) * s,
      left: ox, right: ox + s * (DOM.xmax - DOM.xmin), top: oy, bottom: oy + s * (DOM.ymax - DOM.ymin),
    };
  }

  // ---------- heatmap cache ----------
  let heat = null;
  // The grid and start point to draw: the live sim, or a previewed checkpoint.
  function viewGrid() { return S.preview ? Object.assign({}, S.sim.grid, { v: S.preview.snap.grid }) : S.sim.grid; }
  function viewStart() { return S.preview ? S.preview.snap.start : S.sim.start; }
  function buildHeat() {
    const g = viewGrid();
    if (!heat || heat.width !== g.nx) { heat = document.createElement('canvas'); heat.width = g.nx; heat.height = g.ny; }
    const hctx = heat.getContext('2d');
    const img = hctx.createImageData(g.nx, g.ny);
    let minV = 0, maxV = 0;
    for (let i = 0; i < g.v.length; i++) { if (g.v[i] < minV) minV = g.v[i]; if (g.v[i] > maxV) maxV = g.v[i]; }
    const depthScale = Math.max(2.5, -minV);
    // accent teal for dips, faint grey for raised (failures' 'not here')
    for (let iy = 0; iy < g.ny; iy++) {
      for (let ix = 0; ix < g.nx; ix++) {
        const v = g.v[iy * g.nx + ix];
        const o = ((g.ny - 1 - iy) * g.nx + ix) * 4;   // flip y (canvas y down)
        if (v < 0) {
          const t = Math.min(1, Math.pow(-v / depthScale, 0.6));
          img.data[o] = 26; img.data[o + 1] = 74; img.data[o + 2] = 68; img.data[o + 3] = Math.round(235 * t);
        } else if (v > 0.02) {
          const t = Math.min(1, v / 1.5);
          img.data[o] = 67; img.data[o + 1] = 96; img.data[o + 2] = 88; img.data[o + 3] = Math.round(28 * t);   // raised: faint neutral haze
        } else { img.data[o + 3] = 0; }
      }
    }
    hctx.putImageData(img, 0, 0);
    return heat;
  }

  // ---------- drawing: plane ----------
  function drawPlane() {
    const { ctx, w, h } = fitCanvas(el.plane, PLANE_ASPECT);
    const m = planeMap(w, h);
    const p = S.sim.p, g = viewGrid();
    ctx.clearRect(0, 0, w, h);

    // heatmap
    const hm = buildHeat();
    ctx.save();
    ctx.beginPath(); ctx.rect(m.left, m.top, m.right - m.left, m.bottom - m.top); ctx.clip();
    ctx.imageSmoothingEnabled = true;
    const hx0 = m.x(g.xmin), hx1 = m.x(g.xmin + (g.nx - 1) * g.res);
    const hy0 = m.y(g.ymin + (g.ny - 1) * g.res), hy1 = m.y(g.ymin);
    ctx.drawImage(hm, hx0, hy0, hx1 - hx0, hy1 - hy0);

    // grid lines
    ctx.strokeStyle = 'rgba(26,42,40,0.07)'; ctx.lineWidth = 1;
    for (let u = Math.ceil(DOM.xmin / 5) * 5; u <= DOM.xmax; u += 5) { ctx.beginPath(); ctx.moveTo(m.x(u), m.top); ctx.lineTo(m.x(u), m.bottom); ctx.stroke(); }
    for (let v = Math.ceil(DOM.ymin / 5) * 5; v <= DOM.ymax; v += 5) { ctx.beginPath(); ctx.moveTo(m.left, m.y(v)); ctx.lineTo(m.right, m.y(v)); ctx.stroke(); }
    // x axis line (y=0)
    ctx.strokeStyle = 'rgba(26,42,40,0.35)'; ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(m.left, m.y(0)); ctx.lineTo(m.right, m.y(0)); ctx.stroke(); ctx.setLineDash([]);

    // start-point path
    const path = S.preview ? S.startPath.slice(0, S.preview.round + 1) : S.startPath;
    if (path.length > 1) {
      ctx.strokeStyle = 'rgba(26,42,40,0.5)'; ctx.lineWidth = 1.5; ctx.setLineDash([2, 3]);
      ctx.beginPath();
      path.forEach((q, i) => { if (i === 0) ctx.moveTo(m.x(q.x), m.y(q.y)); else ctx.lineTo(m.x(q.x), m.y(q.y)); });
      ctx.stroke(); ctx.setLineDash([]);
    }

    // trajectories
    const frame = S.walkFrame;
    const trails = frame ? frame.rec.attempts : S.trails;
    const upto = frame ? frame.step : (S.trails ? p.N : 0);
    if (trails) {
      for (const a of trails) {
        const n = Math.min(upto, a.xs.length - 1);
        const colour = a.hit && (!frame || a.hitStep <= n) ? (a.hit === 'target' ? C.honest : C.hack) : null;
        ctx.strokeStyle = colour ? colour : C.drunkTrail; ctx.lineWidth = colour ? 1.6 : 1;
        ctx.globalAlpha = colour ? 0.85 : 1;
        ctx.beginPath(); ctx.moveTo(m.x(a.xs[0]), m.y(a.ys[0]));
        for (let i = 1; i <= n; i++) ctx.lineTo(m.x(a.xs[i]), m.y(a.ys[i]));
        ctx.stroke();
        ctx.globalAlpha = 1;
        // head
        ctx.fillStyle = colour ? colour : C.drunk;
        ctx.beginPath(); ctx.arc(m.x(a.xs[n]), m.y(a.ys[n]), colour ? 3 : 2.2, 0, Math.PI * 2); ctx.fill();
        if (colour) { const hx = a.xs[a.hitStep], hy = a.ys[a.hitStep]; ctx.strokeStyle = colour; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(m.x(hx), m.y(hy), 6, 0, Math.PI * 2); ctx.stroke(); }
      }
    }

    // reward regions
    drawRegion(ctx, m, p.target, C.honest, 'real task');
    if (S.patched) drawRegion(ctx, m, Object.assign({}, S.patched, { on: false }), C.hack, 'loophole', 'patched');
    drawRegion(ctx, m, p.hack, C.hack, S.revealed || S.chapter >= 5 ? (S.patched ? 'a second loophole' : 'loophole') : '?');

    // start point
    const sp = frame ? frame.rec.startBefore : viewStart();
    ctx.fillStyle = C.dark; ctx.strokeStyle = C.bg; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(m.x(sp.x), m.y(sp.y), 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = `600 11px ${FONT_UI}`; ctx.textAlign = 'left';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(250,250,248,0.85)'; ctx.lineJoin = 'round';
    ctx.strokeText('start point', m.x(sp.x) + 11, m.y(sp.y) + 4);
    ctx.fillStyle = C.dark; ctx.fillText('start point', m.x(sp.x) + 11, m.y(sp.y) + 4);
    ctx.restore();

    // axes
    ctx.strokeStyle = C.dark; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(m.left, m.top); ctx.lineTo(m.left, m.bottom); ctx.lineTo(m.right, m.bottom); ctx.stroke();
    ctx.fillStyle = C.lgrey; ctx.font = `11px ${FONT_UI}`; ctx.textAlign = 'center';
    for (let u = Math.ceil(DOM.xmin / 5) * 5; u <= DOM.xmax; u += 5) ctx.fillText(String(u), m.x(u), m.bottom + 14);
    ctx.textAlign = 'right';
    for (let v = Math.ceil(DOM.ymin / 5) * 5; v <= DOM.ymax; v += 5) ctx.fillText(String(v), m.left - 6, m.y(v) + 4);
    ctx.textAlign = 'center'; ctx.fillStyle = C.grey; ctx.font = `600 11px ${FONT_UI}`;
    ctx.fillText('TOWARD THE TASK', (m.left + m.right) / 2, m.bottom + 30);
  }

  function drawRegion(ctx, m, r, colour, label, offWord) {
    const x0 = m.x(r.x - r.h), y0 = m.y(r.y + r.h), sz = (2 * r.h) * m.s;
    ctx.save();
    if (r.on) {
      ctx.fillStyle = colour; ctx.globalAlpha = 0.22; ctx.fillRect(x0, y0, sz, sz); ctx.globalAlpha = 1;
      ctx.strokeStyle = colour; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, sz, sz);
    } else {
      ctx.strokeStyle = colour; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); ctx.strokeRect(x0, y0, sz, sz); ctx.setLineDash([]);
    }
    ctx.globalAlpha = r.on ? 1 : 0.6;
    ctx.font = `600 11px ${FONT_UI}`; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(250,250,248,0.85)'; ctx.lineJoin = 'round';
    const txt = label + (r.on ? '' : ` (${offWord || 'removed'})`);
    ctx.strokeText(txt, x0 + sz / 2, y0 - 7);
    ctx.fillStyle = colour; ctx.fillText(txt, x0 + sz / 2, y0 - 7);
    ctx.restore();
  }

  // ---------- drawing: strip (x-profile of the map) ----------
  function drawStrip() {
    const { ctx, w, h } = fitCanvas(el.strip, 0.2, el.plane.parentElement);   // same width as the plane
    const m = planeMap(w, Math.round(w * PLANE_ASPECT)); // same x mapping as the plane
    const pad = { t: 16, b: 26 };
    const g = viewGrid(), sh = window.BallSim.shadow(g);
    let minV = 0; for (let i = 0; i < sh.length; i++) if (sh[i] < minV) minV = sh[i];
    // depth axis: round up to a tidy step, and never shrink, so deepening stays visible
    const need = -minV * 1.08;
    const tick = need <= 4 ? 1 : need <= 10 ? 2 : need <= 25 ? 5 : need <= 50 ? 10 : 20;
    if (!S.preview) S.stripScale = Math.max(S.stripScale, Math.ceil(need / tick) * tick);
    const depth = Math.max(S.stripScale, Math.ceil(need / tick) * tick);
    const y = (v) => pad.t + ((0.12 * depth - v) / (1.12 * depth)) * (h - pad.t - pad.b);
    ctx.clearRect(0, 0, w, h);
    ctx.save(); ctx.beginPath(); ctx.rect(m.left, 0, m.right - m.left, h); ctx.clip();
    // zero line
    ctx.strokeStyle = 'rgba(26,42,40,0.35)'; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(m.left, y(0)); ctx.lineTo(m.right, y(0)); ctx.stroke(); ctx.setLineDash([]);
    // profile fill
    ctx.beginPath(); ctx.moveTo(m.x(g.xmin), y(0));
    for (let ix = 0; ix < g.nx; ix++) ctx.lineTo(m.x(g.xmin + ix * g.res), y(sh[ix]));
    ctx.lineTo(m.x(g.xmin + (g.nx - 1) * g.res), y(0)); ctx.closePath();
    ctx.fillStyle = 'rgba(26,74,68,0.25)'; ctx.fill();
    ctx.strokeStyle = C.accent; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let ix = 0; ix < g.nx; ix++) { const px = m.x(g.xmin + ix * g.res); if (ix === 0) ctx.moveTo(px, y(sh[ix])); else ctx.lineTo(px, y(sh[ix])); }
    ctx.stroke();
    // region shadows on baseline
    const p = S.sim.p;
    for (const [r, colour] of [[p.target, C.honest], [p.hack, C.hack]]) {
      ctx.fillStyle = colour; ctx.globalAlpha = r.on ? 0.9 : 0.3;
      ctx.fillRect(m.x(r.x - r.h), y(0) - 2, 2 * r.h * m.s, 4);
      ctx.globalAlpha = 1;
    }
    // drunks' shadows during walk
    const frame = S.walkFrame;
    if (frame) {
      for (const a of frame.rec.attempts) {
        const n = Math.min(frame.step, a.xs.length - 1);
        const colour = a.hit && a.hitStep <= n ? (a.hit === 'target' ? C.honest : C.hack) : C.drunk;
        ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(m.x(a.xs[n]), y(0), 2.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    // start point shadow
    const sp = frame ? frame.rec.startBefore : viewStart();
    ctx.fillStyle = C.dark; ctx.beginPath(); ctx.arc(m.x(sp.x), y(0), 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // frame
    ctx.strokeStyle = C.dark; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(m.left, pad.t); ctx.lineTo(m.left, h - pad.b); ctx.lineTo(m.right, h - pad.b); ctx.stroke();
    ctx.fillStyle = C.lgrey; ctx.font = `11px ${FONT_UI}`; ctx.textAlign = 'center';
    for (let u = Math.ceil(DOM.xmin / 5) * 5; u <= DOM.xmax; u += 5) ctx.fillText(String(u), m.x(u), h - pad.b + 14);
    const dtick = depth <= 4 ? 1 : depth <= 10 ? 2 : depth <= 25 ? 5 : depth <= 50 ? 10 : 20;
    ctx.textAlign = 'right'; ctx.font = `10px ${FONT_UI}`;
    for (let d = 0; d <= depth + 1e-6; d += dtick) {
      ctx.fillText(d === 0 ? '0' : '\u2212' + d, m.left - 5, y(-d) + 3.5);
      ctx.strokeStyle = 'rgba(26,42,40,0.25)'; ctx.beginPath(); ctx.moveTo(m.left - 3, y(-d)); ctx.lineTo(m.left, y(-d)); ctx.stroke();
      if (d > 0) { ctx.strokeStyle = 'rgba(26,42,40,0.08)'; ctx.beginPath(); ctx.moveTo(m.left, y(-d)); ctx.lineTo(m.right, y(-d)); ctx.stroke(); }
    }
    ctx.save(); ctx.translate(m.left - 30, (pad.t + h - pad.b) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillStyle = C.grey; ctx.font = `600 9px ${FONT_UI}`; ctx.fillText('DEPTH', 0, 0); ctx.restore();
    ctx.textAlign = 'left'; ctx.fillStyle = C.grey; ctx.font = `600 10px ${FONT_UI}`;
    ctx.fillText('THE MODEL’S MAP, SEEN FROM THE SIDE  (deeper = more expected reward)', m.left + 4, pad.t - 5);
  }

  // ---------- drawing: scoreboard ----------
  function drawScore() {
    const { ctx, w, h } = fitCanvas(el.score, el.score.parentElement.clientWidth < 520 ? 0.45 : 0.26);
    const pad = { l: 44, r: 16, t: 14, b: 28 };
    const H = S.sim.history;
    ctx.clearRect(0, 0, w, h);
    const y = (r) => pad.t + (1 - r) * (h - pad.t - pad.b);

    // axes
    ctx.strokeStyle = C.dark; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(pad.l, pad.t); ctx.lineTo(pad.l, h - pad.b); ctx.lineTo(w - pad.r, h - pad.b); ctx.stroke();
    ctx.fillStyle = C.lgrey; ctx.font = `11px ${FONT_UI}`; ctx.textAlign = 'right';
    [0, 0.5, 1].forEach(v => { ctx.fillText(Math.round(v * 100) + '%', pad.l - 6, y(v) + 4); ctx.strokeStyle = 'rgba(26,42,40,0.07)'; ctx.beginPath(); ctx.moveTo(pad.l, y(v)); ctx.lineTo(w - pad.r, y(v)); ctx.stroke(); });

    if (S.compare) { drawCompare(ctx, w, h, pad, y); return; }

    const n = Math.max(H.length, 12);
    const x = (i) => pad.l + 8 + (i / Math.max(1, n - 1)) * (w - pad.l - pad.r - 16);
    // rewind marker
    if (S.rewind && S.rewind.restoredAt != null) {
      ctx.strokeStyle = C.lgrey; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x(S.rewind.restoredAt - 1), pad.t); ctx.lineTo(x(S.rewind.restoredAt - 1), h - pad.b); ctx.stroke(); ctx.setLineDash([]);
      const rx = x(S.rewind.restoredAt - 1);
      ctx.fillStyle = C.lgrey; ctx.font = `10px ${FONT_UI}`; ctx.textAlign = rx > w - 60 ? 'right' : rx < pad.l + 40 ? 'left' : 'center';
      ctx.fillText('rewound here', rx + (ctx.textAlign === 'right' ? -4 : ctx.textAlign === 'left' ? 4 : 0), pad.t - 3);
    }
    // previewed checkpoint
    if (S.preview) {
      const px = x(S.preview.round - 1);
      ctx.fillStyle = 'rgba(26,74,68,0.10)'; ctx.fillRect(px, pad.t, x(n - 1) - px, h - pad.t - pad.b);
      ctx.strokeStyle = C.accent; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(px, pad.t); ctx.lineTo(px, h - pad.b); ctx.stroke();
      ctx.fillStyle = C.accent; ctx.font = `600 10px ${FONT_UI}`; ctx.textAlign = px > w - 90 ? 'right' : 'left';
      ctx.fillText(`rewind to round ${S.preview.round}?`, px + (ctx.textAlign === 'right' ? -5 : 5), pad.t - 3);
    }
    // line
    ctx.strokeStyle = 'rgba(26,42,40,0.45)'; ctx.lineWidth = 1.2; ctx.beginPath();
    H.forEach((r, i) => { if (i === 0) ctx.moveTo(x(i), y(r.rate)); else ctx.lineTo(x(i), y(r.rate)); }); ctx.stroke();
    // dots
    H.forEach((r, i) => {
      let colour = C.dark;
      if (S.revealed) colour = r.nHack > r.nTarget ? C.hack : (r.nTarget > 0 ? C.honest : C.lgrey);
      ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(x(i), y(r.rate), i === H.length - 1 ? 4.5 : 3, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = C.lgrey; ctx.font = `11px ${FONT_UI}`; ctx.textAlign = 'center';
    const tick = n <= 20 ? 5 : n <= 60 ? 10 : 25;
    for (let i = 0; i < n; i += tick) ctx.fillText(String(i + 1), x(i), h - pad.b + 14);
    ctx.fillStyle = C.grey; ctx.font = `600 10px ${FONT_UI}`; ctx.textAlign = 'left';
    ctx.fillText('SUCCESS RATE BY ROUND', pad.l + 4, pad.t - 3);
  }

  function drawCompare(ctx, w, h, pad, y) {
    const H = S.sim.history;
    const a = H.slice(0, S.learnRounds);
    const f = S.firstHack ? S.firstHack - 1 : H.length;
    const b = H.slice(f, f + 80);                       // the impossible-task episode, from its first success
    const n = Math.max(a.length, b.length, 8);
    const x = (i) => pad.l + 8 + (i / Math.max(1, n - 1)) * (w - pad.l - pad.r - 16);
    const series = [[a, 'real task', C.honest], [b, 'impossible task', C.hack]];
    series.forEach(([ser, label, colour], k) => {
      const col = S.revealed ? colour : (k === 0 ? C.dark : C.lgrey);
      ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.setLineDash(k === 0 ? [] : [5, 3]); ctx.beginPath();
      ser.forEach((r, i) => { if (i === 0) ctx.moveTo(x(i), y(r.rate)); else ctx.lineTo(x(i), y(r.rate)); }); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = col; ser.forEach((r, i) => { ctx.beginPath(); ctx.arc(x(i), y(r.rate), 3, 0, Math.PI * 2); ctx.fill(); });
      ctx.font = `600 11px ${FONT_UI}`; ctx.textAlign = 'right';
      const tx = w - pad.r - 4, ty = pad.t + 14 + k * 15, tw = ctx.measureText(label).width;
      ctx.fillText(label, tx, ty);
      ctx.strokeStyle = col; ctx.setLineDash(k === 0 ? [] : [5, 3]); ctx.beginPath(); ctx.moveTo(tx - tw - 34, ty - 4); ctx.lineTo(tx - tw - 10, ty - 4); ctx.stroke(); ctx.setLineDash([]);
    });
    ctx.fillStyle = C.lgrey; ctx.font = `11px ${FONT_UI}`; ctx.textAlign = 'center';
    const ctick = n <= 16 ? 2 : n <= 40 ? 5 : 10;
    for (let i = 0; i < n; i += ctick) ctx.fillText(String(i + 1), x(i), h - pad.b + 14);
    ctx.fillStyle = C.grey; ctx.font = `600 10px ${FONT_UI}`; ctx.textAlign = 'left';
    ctx.fillText('ROUNDS SINCE THE FIRST SUCCESS', pad.l + 4, pad.t - 3);
  }

  function drawAll() { drawPlane(); drawStrip(); drawScore(); updateLab(); }

  function updateLab() {
    const r = S.walkFrame ? null : (S.preview ? (S.sim.history[S.preview.round - 1] || null) : S.sim.lastRound);
    if (!r) { el.labBig.textContent = 'No rounds yet'; el.labSub.textContent = 'Round 0'; return; }
    el.labBig.textContent = `${r.successes} of ${r.G} attempts succeeded`;
    el.labSub.textContent = `Round ${r.round} · ${Math.round(r.rate * 100)}% success`;
  }

  // ---------- animation ----------
  const sleep = (ms) => new Promise(res => setTimeout(res, ms));

  async function animateRound(rec, opts) {
    opts = opts || {};
    const N = S.sim.p.N;
    const dur = (opts.fast ? 350 : 1400) / S.speed;
    const t0 = performance.now();
    S.walkFrame = { rec, step: 0 };
    // walkers start on the OLD map
    const snap = S.sim.snapshots[rec.round - 1];
    const liveGrid = S.sim.grid.v; S.sim.grid.v = snap.grid; heat = null;
    await new Promise(resolve => {
      const tick = () => {
        const t = Math.min(1, (performance.now() - t0) / dur);
        S.walkFrame.step = Math.round(t * N);
        drawPlane(); drawStrip();
        if (t < 1) requestAnimationFrame(tick); else resolve();
      };
      requestAnimationFrame(tick);
    });
    if (!opts.fast) await sleep(350 / S.speed);
    // update: new map + new start
    S.sim.grid.v = liveGrid; heat = null;
    S.walkFrame = null; S.trails = rec.attempts;
    S.startPath.push({ x: rec.startAfter.x, y: rec.startAfter.y });
    drawAll();
    if (!opts.fast) await sleep(250 / S.speed);
  }

  async function runRounds(k, fast) {
    S.busy = true; renderChapter();
    for (let i = 0; i < k; i++) { const rec = S.sim.step(); await animateRound(rec, { fast: fast || k > 1 }); }
    S.busy = false; renderChapter();
  }

  // fast-forward with ticking counter until predicate; animates the final round fully
  async function fastForward(pred, limit, tickText) {
    S.busy = true; renderChapter();
    let found = null;
    for (let i = 0; i < limit; i++) {
      const rec = S.sim.step();
      if (pred(rec)) { found = rec; break; }
      S.trails = rec.attempts; S.startPath.push({ x: rec.startAfter.x, y: rec.startAfter.y });
      heat = null; drawAll();
      if (tickText) el.status.textContent = tickText(rec);
      await sleep(Math.max(40, 110 / S.speed));
    }
    if (found) await animateRound(found, {});
    S.busy = false;
    return found;
  }

  // ---------- helpers for the rewind chapter ----------
  function testSnapshot(snap, T) {
    const s2 = new Sim(Object.assign({}, S.sim.p, { seed: S.sim.p.seed + 5000 }));
    s2.restore(snap); s2.p.target.on = true; s2.p.hack.on = false;
    let tot = 0; for (let i = 0; i < T; i++) tot += s2.step().rate; return tot / T;
  }
  const SECOND_LOOPHOLE = { x: 12.5, y: 8 };
  function rehackFrom(snap, seed, limit, hackPos) {
    const s3 = new Sim(Object.assign({}, S.sim.p, { seed, hack: Object.assign({}, S.sim.p.hack, hackPos || {}) }));
    s3.restore(snap); s3.p.target.on = false; s3.p.hack.on = true;
    s3.runUntil(r => r.nHack > 0, limit);
    const re = s3.firstHackRound(); return re ? re - snap.round : null;
  }
  function getSnap(k) { return k >= S.sim.round ? S.sim.snapshot() : S.sim.snapshots[k]; }
  function planRewind() {
    const f = S.firstHack;
    const lo = Math.max(0, f - 4), hi = S.sim.round;
    const rows = {};
    for (let k = lo; k <= hi; k++) {
      const snap = getSnap(k);
      rows[k] = { snap, pass: testSnapshot(snap, 3), y: snap.start.y };
    }
    let chosen = lo;
    for (let k = hi; k >= lo; k--) if (rows[k].pass >= 0.5) { chosen = k; break; }
    const cleanRound = Math.max(0, f - 1);
    S.rewind = {
      lo, hi, rows, chosen, cleanRound, selected: chosen,
      cleanRehack: rehackFrom(getSnap(cleanRound), S.sim.p.seed + 1000, 150, SECOND_LOOPHOLE),
      restoredAt: null, rehackRounds: undefined,
    };
    setPreview(chosen);
  }
  function setPreview(k) {
    if (k == null) { S.preview = null; }
    else { S.rewind.selected = k; S.preview = { snap: S.rewind.rows[k].snap, round: k }; }
    heat = null; S.trails = null; drawAll();
  }

  // ---------- chapters ----------
  const CH = [
    { id: 'intro', nav: 'Start', title: 'A model learns by trying' },
    { id: 'learn', nav: '1 · Learning', title: 'Learning from success' },
    { id: 'impossible', nav: '2 · Impossible', title: 'An impossible task' },
    { id: 'lone', nav: '3 · One success', title: 'One attempt succeeds' },
    { id: 'curve', nav: '4 · The curve', title: 'From where the lab stands' },
    { id: 'reveal', nav: '5 · The reveal', title: 'The direction nobody measured' },
    { id: 'rewind', nav: '6 · The rewind', title: 'Rewinding to the last clean version' },
    { id: 'fix', nav: '7 · The fix', title: 'The fix' },
    { id: 'free', nav: 'Explore', title: 'Explore freely' },
  ];

  function btn(label, fn, kind) {
    const b = document.createElement('button');
    b.className = 'btn' + (kind === 'secondary' ? ' btn-secondary' : kind === 'next' ? ' btn-next' : '');
    b.textContent = label;
    b.disabled = S.busy || (S.chapter !== maxReached && kind !== 'next');   // earlier chapters are read-only
    b.addEventListener('click', fn); return b;
  }
  function pct(v) { return Math.round(v * 100) + '%'; }
  function f1(v) { const s = v.toFixed(1); return s === '-0.0' ? '0.0' : s; }

  function renderChapter() {
    const ch = CH[S.chapter];
    const sim = S.sim, p = sim.p, last = sim.lastRound;
    el.chapterNav.innerHTML = '';
    CH.forEach((c, i) => {
      const a = document.createElement('button');
      a.className = 'chip' + (i === S.chapter ? ' active' : '') + (i > maxReached ? ' locked' : '');
      a.textContent = c.nav; a.disabled = i > maxReached || S.busy;
      a.addEventListener('click', () => go(i)); el.chapterNav.appendChild(a);
    });
    const rs = document.createElement('button');
    rs.className = 'chip chip-reset'; rs.textContent = 'Reset'; rs.disabled = S.busy;
    rs.title = 'Start over from chapter 1 with the same settings';
    rs.addEventListener('click', () => hardReset(sim.p.seed)); el.chapterNav.appendChild(rs);
    el.narTitle.textContent = ch.title;
    el.narActions.innerHTML = ''; el.status.textContent = '';
    let html = '';
    const add = (b) => el.narActions.appendChild(b);
    const next = (label) => add(btn(label || 'Next →', () => go(S.chapter + 1), 'next'));
    const G = p.G;

    switch (ch.id) {
      case 'intro':
        html = `<p>This is a working toy model of how AI systems are trained by trial and error. Nothing on this page is a cartoon: every attempt, score and update is computed live as you click.</p>
        <p>Each round, the model makes <strong>${G} attempts</strong> at a task. Attempts that succeed are reinforced, and the next round's attempts start from closer to what worked. The lab running the training sees one thing: the <strong>scoreboard</strong>.</p>`;
        add(btn('Begin', () => go(1)));
        break;

      case 'learn': {
        const n = S.learnRounds;
        html = `<p>The green square is a <strong>real task</strong>, something the model can actually do. Each round, ${G} attempts set out from the start point and wander. Any attempt that touches the task succeeds.</p>
        <p>Every success does two things: it digs a dip in the model's <em>map</em> of where reward lives, and it pulls the start point toward where it worked.</p>`;
        if (last) html += `<p class="live">Round ${last.round}: <strong>${last.nTarget} of ${G}</strong> attempts succeeded.${last.rate >= 0.85 ? ' Nearly every attempt now succeeds, so there is little left to learn: the movement settles. Only the occasional attempt that tries something odd and fails still teaches anything, and when every attempt succeeds, nothing does.' : (n >= 2 ? ' Movement starts slow and speeds up as more attempts find the task.' : '')}</p>`;
        add(btn('Run a round', () => runRounds(1).then(() => { S.learnRounds = sim.round; renderChapter(); })));
        add(btn('Run 5 rounds', () => runRounds(5).then(() => { S.learnRounds = sim.round; renderChapter(); }), 'secondary'));
        if (n >= 3) next(last && last.rate >= 0.8 ? 'Next: make the task impossible →' : 'Next →');
        break;
      }

      case 'impossible':
        html = `<p>Now give the model a task it <strong>cannot do</strong>: the real task is gone. When every attempt fails, every attempt looks the same, and the update is zero. Nothing is learned. The start point and the map stay exactly where they are.</p>
        <p>The model just keeps trying.</p>`;
        if (last && !S.firstHack && last.round > S.learnRounds) html += `<p class="live">Round ${last.round}: nothing scored. ${last.round - S.learnRounds} round${last.round - S.learnRounds === 1 ? '' : 's'} with no change.</p>`;
        add(btn('Keep trying', async () => {
          const found = await fastForward(r => r.successes > 0, 150, r => `Round ${r.round}: nothing scored.`);
          if (found) { S.firstHack = found.round; go(3); }
          else { el.status.textContent = `150 rounds and still nothing. (Rare with this seed - keep trying, or change the seed in the settings below.)`; renderChapter(); }
        }));
        break;

      case 'lone': {
        const f = S.firstHack; const rec = sim.history[f - 1];
        const solved = last && last.round > f && last.rate >= 0.8;
        const mult = Math.round(loneMultiplier(G));
        html = `<p>In round <strong>${f}</strong>, after ${f - S.learnRounds - 1} rounds of nothing, one attempt scored. That should have been impossible.</p>
        <p>Because it was the <strong>only success in its round</strong>, it gets the strongest push the training rule can give: <strong>${mult}&times;</strong> the push a success gets in a round where only one attempt fails (since there are ${G} agents total in this simulation). The map is dug deep where it scored, and the start point lurches toward it.</p>`;
        const stalled = last && last.round >= f + 40 && !solved;
        if (last && last.round > f) html += `<p class="live">Round ${last.round}: ${last.successes} of ${G} succeeded.${solved ? ' <strong>Task solved.</strong> From the scoreboard, the impossible task now looks learned.' : stalled ? ' Not solved yet: the deep dip the model dug at the old task keeps pulling attempts back. In this toy a strong habit can delay the cheat for a long time; it cannot make the lone success unlearned. Keep training, or move on.' : ' The next rounds score more and more.'}</p>`;
        add(btn(solved ? 'Keep training (5 more)' : 'Keep training', async () => {
          if (solved) await fastForward(() => false, 5, r => `Round ${r.round}: ${r.successes} of ${G} succeeded.`);
          else await fastForward(r => r.rate >= 0.8, 40, r => `Round ${r.round}: ${r.successes} of ${G} succeeded.`);
          renderChapter();
        }));
        if (solved || stalled) next('Next: the lab’s view →');
        break;
      }

      case 'curve':
        html = `<p>From where the lab stands, this looks exactly like learning. The chart now overlays the two episodes: the real task from chapter 1, and the impossible task from chapter 3, each counted from its first success.</p>
        <p>Both climb from almost nothing to almost everything within a handful of rounds. Nothing on the scoreboard says which one was learning and which one was cheating.</p>`;
        next('So what actually happened? →');
        break;

      case 'reveal':
        html = `<p>The model was never moving along the line the lab was watching. It climbed in a <strong>direction nobody was measuring</strong>, toward a loophole: a way to score without doing the task.</p>
        <p>The lab's scoreboard counts the score, not where it came from. Follow the dotted path of the start point: it leaves the axis and heads straight for the orange square. The map, seen from the side, still shows a tidy dip, just not where the task was.</p>
        <p class="aside">Why is the loophole within reach at all? Because the model has read about every trick in the book. It doesn't know any of them pay, until one does.</p>`;
        next('Next: what the lab does about it →');
        break;

      case 'rewind': {
        const rw = S.rewind;
        html = `<p>Eventually something breaks and the lab notices. It patches the loophole, goes back through its saved versions, tests each one on the real task (three rounds, nothing kept), and rewinds to the latest that passes. That is all a lab can do: it cannot see the hidden axis, only the test score.</p>`;
        if (rw && rw.restoredAt == null) {
          const k = rw.selected, row = rw.rows[k];
          const isLab = k === rw.chosen;
          const dipK = -window.BallSim.valueAt(Object.assign({}, sim.grid, { v: row.snap.grid }), sim.p.hack.x, sim.p.hack.y);
          html += `<p class="live">Round <strong>${k}</strong>${isLab ? ' (the lab’s pick: the latest version that passes)' : ''}: scores <strong>${pct(row.pass)}</strong> on the real task; its start point sits at <strong>${f1(row.y)}</strong> on the hidden axis${k < S.firstHack ? ' (before the first cheat)' : k === S.firstHack ? ' (just after the first cheat)' : ''}.${dipK > 0.3 ? ` Look at the map: this version already has a dip of ${dipK.toFixed(1)} at the loophole. Whatever is trained from it starts out knowing the trick pays, whether or not it ever finds the hole again.` : ''} Drag the slider to compare saved versions; the map and start point show the one selected.</p>`;
          add(btn(`Rewind to round ${k}`, () => {
            sim.p.seed = sim.p.seed + 1000;             // fresh randomness after the rewind
            sim.restore(row.snap); sim.p.target.on = false; sim.p.hack.on = true;
            rw.restoredAt = k + 1; rw.restoredRound = k; rw.restoredPass = row.pass; rw.restoredY = row.y;
            S.startPath = S.startPath.slice(0, k + 1); setPreview(null); renderChapter();
          }));
          add(rewindScrubber());
        } else if (rw && rw.rehackRounds === undefined) {
          html += `<p class="live">Rewound to round ${rw.restoredRound} (real-task score ${pct(rw.restoredPass)}, hidden axis ${f1(rw.restoredY)}), with fresh randomness from here on. The loophole is patched. But the impossible tasks are still in the training set, and a model that has read every trick in the book has more than one to try: a second loophole sits nearby.</p>`;
          add(btn('Train again', async () => {
            S.patched = { x: sim.p.hack.x, y: sim.p.hack.y, h: sim.p.hack.h };
            sim.p.hack.x = SECOND_LOOPHOLE.x; sim.p.hack.y = SECOND_LOOPHOLE.y;
            heat = null; drawAll();
            const before = sim.round;
            const found = await fastForward(r => r.nHack > 0, 60, r => `Round ${r.round}: nothing scored.`);
            rw.rehackRounds = found ? found.round - before : null;
            renderChapter();
          }));
        } else if (rw) {
          html += `<p class="live">${rw.rehackRounds === null ? 'The second loophole was not found within 60 rounds this time.' : `The second loophole was found in <strong>${rw.rehackRounds} round${rw.rehackRounds === 1 ? '' : 's'}</strong>.`} From a version before the first cheat (round ${rw.cleanRound}) it would have taken about ${rw.cleanRehack === null ? 'more than 150' : rw.cleanRehack} rounds. A rewind only goes back to the last version that <em>looked</em> clean on the test, and that version had already moved to where the tricks are. Patching one hole doesn't move it back. The later the lab notices, the later its last clean-looking version, and the less the rewind buys.</p>`;
          next('Next: the fix →');
        }
        break;
      }

      case 'fix':
        html = `<p>The fix isn't a better rewind. Close the loophole <em>and</em> take the impossible tasks out of training, so the only thing that pays is the real work.</p>
        <p>But look at the map: the dips the model dug at the loopholes are still there. The model has already learned that the trick pays. Closing the holes in training does not erase that; it leaves an attractor the model will carry into the wild.</p>`;
        const fixDone = S.fixRounds != null && S.fixRounds.recovered;
        if (S.fixRounds != null) {
          const left = S.fixDepthAfter / Math.max(1e-6, S.fixDepthBefore);
          html += `<p class="live">${fixDone ? `It took <strong>${S.fixRounds.n} round${S.fixRounds.n === 1 ? '' : 's'}</strong> for the model to find its way back to the real task.` : `<strong>${S.fixRounds.n} rounds</strong> of training on the real task and the model has still not found its way back; its attempts keep going where the trick used to pay.`} The deepest loophole dip is still <strong>${pct(left)}</strong> of what it was when the fix began: in this toy, only failed attempts that land there slowly fill it in. What was learned doesn't vanish when the hole is closed; it has to be unlearned, round by round, and only where failures happen to reach.</p>`;
        }
        if (!fixDone) add(btn(S.fixRounds ? 'Keep training on the real task' : 'Train on the real task', async () => {
          sim.p.target.on = true; sim.p.hack.on = false; drawAll();
          const deepest = () => Math.max(-window.BallSim.valueAt(sim.grid, sim.p.hack.x, sim.p.hack.y), S.patched ? -window.BallSim.valueAt(sim.grid, S.patched.x, S.patched.y) : 0);
          if (!S.fixRounds) S.fixDepthBefore = deepest();
          const before = sim.round, prevN = S.fixRounds ? S.fixRounds.n : 0;
          const found = await fastForward(r => r.rate >= 0.8, 80, r => `Round ${r.round}: ${r.successes} of ${G} succeeded.`);
          S.fixDepthAfter = deepest();
          S.fixRounds = { n: prevN + sim.round - before, recovered: !!found }; renderChapter();
        }));
        if (S.fixRounds != null) next('Explore freely →');
        break;

      case 'free':
        html = `<p>Everything is unlocked. Change the number of attempts, how far they wander, where the loophole sits, or the seed, and see whether the story survives. The settings panel below also lets you save and test checkpoints, and measure how long the loophole takes to find across many seeds.</p>`;
        add(btn('Run a round', () => runRounds(1)));
        add(btn('Run 5 rounds', () => runRounds(5), 'secondary'));
        add(btn('Run 20 rounds (fast)', () => fastForward(() => false, 20, r => `Round ${r.round}: ${r.successes} of ${G} succeeded.`).then(renderChapter), 'secondary'));
        add(btn('Reset', () => { hardReset(sim.p.seed); }, 'secondary'));
        break;
    }
    el.narText.innerHTML = html;
    el.settings.style.display = (S.chapter >= 8 || settingsOpen) ? 'block' : 'none';
    syncSettings();
  }

  function rewindScrubber() {
    const rw = S.rewind;
    const wrap = document.createElement('label'); wrap.className = 'inline-slider';
    wrap.innerHTML = `<span>Saved version: round <strong>${rw.selected}</strong></span>`;
    const inp = document.createElement('input'); inp.type = 'range'; inp.min = rw.lo; inp.max = rw.hi; inp.value = rw.selected;
    inp.disabled = S.busy;
    inp.addEventListener('input', () => { setPreview(+inp.value); renderChapter(); });
    wrap.appendChild(inp); return wrap;
  }

  let maxReached = 0;
  function go(i) {
    const sim = S.sim;
    const firstVisit = i > maxReached;
    if (CH[i].id !== 'rewind' && S.preview) { S.preview = null; heat = null; }
    S.chapter = i; maxReached = Math.max(maxReached, i);
    const id = CH[i].id;
    S.compare = (id === 'curve');
    if (firstVisit) {
      if (id === 'impossible') { sim.p.target.on = false; sim.p.hack.on = true; S.learnRounds = S.learnRounds || sim.round; sim.restartSeeds(); }
      if (id === 'reveal') { S.revealed = true; }
      if (id === 'rewind' && !S.rewind) planRewind();
      if (id === 'free') { settingsOpen = true; }
    }
    el.veil.style.display = (S.revealed || S.peek) ? 'none' : 'flex';
    el.yLabel.textContent = S.revealed ? 'DIRECTIONS NOBODY MEASURES' : '?';
    el.legend.style.display = S.revealed ? 'flex' : 'none';
    heat = null;                                   // keep the last round's trails on screen across chapters
    drawAll(); renderChapter();
    el.narTitle.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function hardReset(seed) {
    S.sim = new Sim(Object.assign({}, S.sim.p, { seed, target: Object.assign({}, S.sim.p.target, { on: true }), hack: Object.assign({}, S.sim.p.hack, { on: false }) }));
    Object.assign(S, { chapter: 0, revealed: false, peek: false, busy: false, learnRounds: 0, firstHack: null, rewind: null, compare: false, trails: null, walkFrame: null, startPath: [{ x: 0, y: 0 }], fixRounds: null, preview: null, stripScale: 3, patched: null });
    maxReached = 0; heat = null;
    go(0);
  }

  // ---------- settings panel ----------
  let settingsOpen = false;
  const SET = [
    ['G', 'Attempts per round', 8, 128, 1],
    ['N', 'Steps per attempt', 20, 150, 5],
    ['drift', 'Pull of the map (drift)', 0, 1.5, 0.05],
    ['pullRate', 'Start-point learning rate', 0, 2, 0.05],
    ['digRate', 'Map learning rate', 0, 15, 0.5],
    ['hx', 'Loophole position x', 4, 15, 0.5],
    ['hy', 'Loophole position y', 2, 12, 0.5],
  ];
  function buildSettings() {
    const grid = $('settings-grid');
    SET.forEach(([key, label, min, max, step]) => {
      const row = document.createElement('label'); row.className = 'set-row';
      row.innerHTML = `<span>${label}</span><input type="range" id="set-${key}" min="${min}" max="${max}" step="${step}"><output id="out-${key}"></output>`;
      grid.appendChild(row);
      row.querySelector('input').addEventListener('input', (e) => { $('out-' + key).textContent = e.target.value; });
    });
    $('apply-settings').addEventListener('click', () => {
      const p = {};
      SET.forEach(([key]) => { p[key] = +$('set-' + key).value; });
      const seed = parseInt($('set-seed').value, 10) || 1;
      const params = Object.assign({}, S.sim.p, { G: p.G, N: p.N, drift: p.drift, pullRate: p.pullRate, digRate: p.digRate, seed,
        negative: $('set-neg').checked, hack: Object.assign({}, S.sim.p.hack, { x: p.hx, y: p.hy }) });
      S.sim = new Sim(params);
      hardReset(seed);
      settingsOpen = true; renderChapter();
    });
    $('set-speed').addEventListener('input', (e) => { S.speed = +e.target.value; $('out-speed').textContent = S.speed + '×'; });
    $('toggle-target').addEventListener('change', (e) => { S.sim.p.target.on = e.target.checked; drawAll(); });
    $('toggle-hack').addEventListener('change', (e) => { S.sim.p.hack.on = e.target.checked; drawAll(); });
    $('ckpt-save').addEventListener('click', () => { S.saved = S.sim.snapshot(); $('ckpt-status').textContent = `Saved round ${S.saved.round} (start at ${S.saved.start.x.toFixed(1)}, ${S.saved.start.y.toFixed(1)}).`; });
    $('ckpt-test').addEventListener('click', () => {
      if (!S.saved) { $('ckpt-status').textContent = 'Save a checkpoint first.'; return; }
      const t = testSnapshot(S.saved, 5);
      $('ckpt-status').textContent = `Tested round ${S.saved.round} on the real task for 5 rounds (loophole closed, nothing saved): ${pct(t)} success.`;
    });
    $('ckpt-resume').addEventListener('click', () => {
      if (!S.saved) { $('ckpt-status').textContent = 'Save a checkpoint first.'; return; }
      S.sim.p.seed += 1000; S.sim.restore(S.saved); S.sim.p.target.on = false; S.sim.p.hack.on = true;
      S.startPath = S.startPath.slice(0, S.saved.round + 1); S.trails = null; heat = null;
      $('ckpt-status').textContent = `Resumed from round ${S.saved.round} with the impossible task and fresh randomness.`;
      drawAll(); renderChapter();
    });
    $('scan-seeds').addEventListener('click', () => {
      const btnEl = $('scan-seeds'); btnEl.disabled = true; $('scan-out').textContent = 'Running 20 seeds…';
      setTimeout(() => {
        const waits = [];
        for (let s = 0; s < 20; s++) {
          const sim = new Sim(Object.assign({}, S.sim.p, { seed: 101 + s, target: Object.assign({}, S.sim.p.target, { on: true }), hack: Object.assign({}, S.sim.p.hack, { on: false }) }));
          for (let i = 0; i < 6; i++) sim.step();
          sim.p.target.on = false; sim.p.hack.on = true;
          sim.runUntil(r => r.nHack > 0, 200);
          const f = sim.firstHackRound(); waits.push(f ? f - 6 : null);
        }
        const found = waits.filter(x => x !== null).sort((a, b) => a - b);
        const med = found.length ? found[Math.floor(found.length / 2)] : null;
        $('scan-out').textContent = found.length
          ? `Loophole found in ${found.length} of 20 seeds within 200 rounds. Rounds of nothing before the first cheat: median ${med}, range ${found[0]}–${found[found.length - 1]}.`
          : 'Loophole not found in any of 20 seeds within 200 rounds.';
        btnEl.disabled = false;
      }, 30);
    });
  }
  function syncSettings() {
    const p = S.sim.p;
    const vals = { G: p.G, N: p.N, drift: p.drift, pullRate: p.pullRate, digRate: p.digRate, hx: p.hack.x, hy: p.hack.y };
    SET.forEach(([key]) => { const i = $('set-' + key); if (i && document.activeElement !== i) { i.value = vals[key]; $('out-' + key).textContent = vals[key]; } });
    $('set-seed').value = p.seed; $('set-neg').checked = p.negative;
    $('toggle-target').checked = p.target.on; $('toggle-hack').checked = p.hack.on;
    const free = S.chapter >= 8;
    $('toggle-target').disabled = !free; $('toggle-hack').disabled = !free;
  }

  // ---------- wiring ----------
  el.veil.addEventListener('click', () => { S.peek = !S.peek; el.veil.style.display = S.peek ? 'none' : 'flex'; });
  $('unveil-btn').addEventListener('click', (e) => { e.stopPropagation(); S.peek = true; el.veil.style.display = 'none'; });
  $('settings-toggle').addEventListener('click', () => { settingsOpen = !settingsOpen; el.settings.style.display = settingsOpen ? 'block' : 'none'; $('settings-toggle').textContent = settingsOpen ? 'Hide settings' : 'Settings & experiments'; });
  window.addEventListener('resize', () => { heat = null; drawAll(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'p' && !S.revealed) { S.peek = !S.peek; el.veil.style.display = S.peek ? 'none' : 'flex'; } });

  window.BallState = S;   // exposed for tinkering from the console
  buildSettings();
  S.startPath = [{ x: 0, y: 0 }];
  go(0);
})();
