// The ink dragon on the About page: flies one big loop, spirals into a coil at the
// top-right of the text column, and falls asleep. Text flows around it (see text/flow.js).
// Style follows the reference recording: solid ink body, white hatch-mark scales, spiky back,
// white eye, red tongue, plus the Eastern details from the plan (horns, red mane and whiskers,
// small clawed legs, gold belly stripe, red tail tuft). No wings.
import { buildPath, pointAt } from './path.js';
import { TOP } from '../text/textPage.js';
import { createCat } from './cat.js';

const TAU = Math.PI * 2;
const N = 56; // body segments
const RED = '#c33a2b';
const GOLD = '#b98f3b';
const FIRE = ['#c33a2b', '#e0592a', '#f08a2e', '#f6b13c'];
const FIRE_AT = [0.28, 0.56]; // fire bursts at these points of the flight (0 = start, 1 = end)

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const smooth01 = (a, b, x) => {
  const u = clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

// Draws a smooth curve through [x, y] points.
function smoothLine(c, pts, move) {
  if (move) c.moveTo(pts[0][0], pts[0][1]);
  else c.lineTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    c.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
  }
  const last = pts[pts.length - 1];
  c.lineTo(last[0], last[1]);
}

/**
 * fly:     true = do the flight now; false = start already asleep
 * onSleep: called once when it falls asleep (to hide the Skip button)
 */
export function createDragon({ fly, onSleep }) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const D = {
    state: fly && !reduce ? 'fly' : 'sleep',
    key: '', k: 1, sp: 12, R: 100, C: { x: 0, y: 0 }, W: [],
    path: null, dur: 9, t0: null, u: 0, hd: 0, lastT: 0,
    P: [], F: [], Nn: [], // body points, forward directions, sideways (normal) directions
    sparks: [], fired: 0, fireUntil: 0, zs: [], nextZ: 0, sleepObs: null,
    eyeOpen: false, // true while the cat paws at it
    spot: null, // where the cat stops beside the coil
  };
  const cat = reduce ? null : createCat(); // no cat with "reduce motion" on
  const FLICK = 15; // the last 15 tail segments flick when the cat wakes it

  // How far tail segment i swings sideways in a flick (0 for the rest of the body).
  const flickAmp = (i) => Math.max(0, i - (N - FLICK)) * 0.8 * D.k;

  // Spike height on the back at segment i: tall near the head, small towards the tail.
  const spikeH = (i) => D.k * (i < 14 ? 12 - i * 0.3 : 7 * (1 - (i / N) * 0.6));

  // Plan the flight for this page size: a big loop across the screen, then a spiral into the coil.
  function build(col, w) {
    const h = window.innerHeight;
    const k = (D.k = clamp(w / 1300, 0.55, 1.05)); // smaller dragon on small screens
    D.sp = 12 * k;
    D.R = 100 * k;
    D.W = Array.from({ length: N }, (_, i) => {
      const u = i / (N - 1);
      return k * (u < 0.06 ? 12 + (u / 0.06) * 5 : 17 * (1 - Math.pow(u, 1.4) * 0.85)); // half-width: neck, body, thin tail
    });
    const R = D.R;
    // The coil sits at the top-right of the text column (kept on screen on phones).
    D.C = { x: clamp(col.x + col.w - R * 0.55, R + 14, w - R - 14), y: TOP + R + 10 };
    const C = D.C, a0 = Math.PI * 0.8, turns = 2.25;
    const pts = [
      [w * 0.58, h + 260], // starts below the screen: the koi that leapt
      [w * 0.55, h * 0.9],
      [w * 0.36, h * 0.62],
      [w * 0.2, h * 0.36],
      [w * 0.36, h * 0.16 + 40],
      [w * 0.66, h * 0.24],
      [w * 0.8, h * 0.55],
      [w * 0.58, h * 0.8],
      [w * 0.3, h * 0.66],
      [C.x + Math.cos(a0) * R * 1.9, C.y + Math.sin(a0) * R * 1.9 + 30],
    ];
    // Spiral inwards: 2.25 turns, radius shrinking to 28%. The head ends in the middle of the coil.
    for (let j = 0; j <= 90; j++) {
      const f = j / 90, ang = a0 + f * turns * TAU, rad = R * (1 - f * 0.72);
      pts.push([C.x + Math.cos(ang) * rad, C.y + Math.sin(ang) * rad]);
    }
    D.path = buildPath(pts);
    D.dur = clamp(D.path.L / (430 * k), 8, 10); // seconds for the whole flight
    // The cat stops just right of the coil (kept on screen), walking in from beyond the right edge.
    D.spot = { stop: Math.min(C.x + R * 0.92 + 22 * k, w - 26 * k), start: w + 60 * k, y: C.y + R * 0.62, k };
    D.sleepObs = null;
  }

  function sleepNow() {
    if (D.state === 'sleep') return;
    D.state = 'sleep';
    try {
      sessionStorage.setItem('dragonFlown', '1'); // fly only once per visit
    } catch {
      /* private browsing can block storage; then it just flies again next time */
    }
    onSleep?.();
  }

  function update(t) {
    const dt = clamp(t - (D.lastT || t), 0, 0.05);
    D.lastT = t;
    const k = D.k;

    if (D.state === 'fly') {
      if (D.t0 == null) D.t0 = t;
      D.u = clamp((t - D.t0) / D.dur, 0, 1);
      // Bursts in fast (the leap), glides, then slows right down as it coils.
      D.hd = D.path.L * (1 - Math.pow(1 - D.u, 1.5));
      if (D.fired < FIRE_AT.length && D.u >= FIRE_AT[D.fired]) {
        D.fired++;
        D.fireUntil = t + 0.55;
      }
      if (D.u >= 1) sleepNow();
    } else {
      D.hd = D.path.L;
    }

    // Body points along the path behind the head, plus a swimming wave that fades out as it coils.
    const S = [];
    for (let i = 0; i < N; i++) S.push(pointAt(D.path, D.hd - i * D.sp));
    const amp = D.state === 'fly' ? 9 * k * (1 - smooth01(0.45, 0.7, D.u)) : 0;
    const P = [];
    for (let i = 0; i < N; i++) {
      const a = S[Math.max(0, i - 1)], b = S[Math.min(N - 1, i + 1)];
      const m = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      const fx = (a[0] - b[0]) / m, fy = (a[1] - b[1]) / m;
      const off = amp * Math.sin(t * 4.5 - i * 0.3) * (0.25 + (0.75 * i) / N);
      P.push([S[i][0] - fy * off, S[i][1] + fx * off]);
    }
    D.P = P;
    D.F = [];
    D.Nn = [];
    for (let i = 0; i < N; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)];
      const m = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      const fx = (a[0] - b[0]) / m, fy = (a[1] - b[1]) / m;
      D.F.push([fx, fy]);
      D.Nn.push([-fy, fx]); // +n = belly side, -n = back (spikes)
    }

    // Fire sparks from the mouth during a burst; they slow down, drift up and fade.
    if (D.state === 'fly' && t < D.fireUntil) {
      const [fx, fy] = D.F[0], [nx, ny] = D.Nn[0];
      const mx = P[0][0] + fx * 30 * k, my = P[0][1] + fy * 30 * k;
      for (let j = 0; j < 90 * dt + Math.random(); j++) {
        const sp = rand(180, 340) * k, side = rand(-70, 70) * k, life = rand(0.6, 1.1);
        D.sparks.push({ x: mx, y: my, vx: fx * sp + nx * side, vy: fy * sp + ny * side, life, max: life, s: rand(3, 7) * k, col: FIRE[Math.floor(Math.random() * FIRE.length)], a: rand(0, TAU), va: rand(-4, 4) });
      }
    }
    for (const s of D.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 1 - 1.6 * dt;
      s.vy = s.vy * (1 - 1.6 * dt) - 25 * k * dt;
      s.a += s.va * dt;
      s.life -= dt;
    }
    D.sparks = D.sparks.filter((s) => s.life > 0);

    // Sleeping: little "z"s float up from the head.
    if (D.state === 'sleep' && !reduce && t > D.nextZ) {
      D.nextZ = t + 1.8;
      D.zs.push({ x: P[0][0] + 8 * k, y: P[0][1] - 18 * k, t0: t });
    }
    D.zs = D.zs.filter((z) => t - z.t0 < 2.6);

    if (cat && D.state === 'sleep') {
      cat.update(t, dt, D.spot);
      D.eyeOpen = cat.disturbing(t);
    }
  }

  // Circles the text must keep out of. Once asleep they are worked out once and never change,
  // so the text stays perfectly still (br = extra room for the breathing).
  function makeObstacles(br) {
    const { P, F, Nn, W, k } = D, m = 7 * k + 4, obs = [];
    for (let i = 0; i < N; i++) obs.push({ x: P[i][0], y: P[i][1], r: W[i] * br + (i < N - 6 ? spikeH(i) * 0.6 : 0) + m + (cat ? flickAmp(i) : 0) });
    obs.push({ x: P[0][0] + F[0][0] * 16 * k, y: P[0][1] + F[0][1] * 16 * k, r: 26 * k + m }); // head, horns, mane
    for (const i of [9, 31]) obs.push({ x: P[i][0] + Nn[i][0] * (W[i] + 9 * k), y: P[i][1] + Nn[i][1] * (W[i] + 9 * k), r: 11 * k + m }); // legs
    // The cat's spot is kept clear from the start, so its visits never push the text.
    if (cat) { const s = D.spot; obs.push({ x0: s.stop - 44 * k, y0: s.y - 30 * k, x1: s.start, y1: s.y + 18 * k }); }
    return obs;
  }

  function obstacles(t, col, w) {
    // Width only: phones change the height when the address bar hides, which must not re-plan the flight.
    const key = `${w}|${col.x}|${col.w}`;
    if (key !== D.key) {
      D.key = key;
      build(col, w);
    }
    update(t);
    if (D.state === 'sleep') return (D.sleepObs ??= makeObstacles(1.05));
    return makeObstacles(1);
  }

  // ---------- drawing ----------

  function spike(c, i, br, ink) {
    const { P, F, Nn, W } = D, [fx, fy] = F[i], [nx, ny] = Nn[i], w = W[i] * br, h = spikeH(i);
    const mx = P[i][0] - nx * w * 0.85, my = P[i][1] - ny * w * 0.85;
    c.fillStyle = i < 14 ? RED : ink;
    c.beginPath();
    c.moveTo(mx - fx * w * 0.45, my - fy * w * 0.45);
    c.lineTo(mx - nx * h - fx * w * 0.8, my - ny * h - fy * w * 0.8); // tip leans back
    c.lineTo(mx + fx * w * 0.45, my + fy * w * 0.45);
    c.fill();
  }

  // A small clawed leg on the belly side. In flight the legs paddle; asleep they tuck in.
  function leg(c, i, t, ink, phase) {
    const { P, F, Nn, W, k } = D, [fx, fy] = F[i], [nx, ny] = Nn[i];
    const hip = [P[i][0] + nx * W[i] * 0.6, P[i][1] + ny * W[i] * 0.6];
    const swing = D.state === 'sleep' ? 0.35 : 0.9 + Math.sin(t * 6 + phase) * 0.45;
    const th = Math.atan2(-fy, -fx) - swing; // from "backwards", turned towards the belly
    const knee = [hip[0] + Math.cos(th) * 11 * k, hip[1] + Math.sin(th) * 11 * k];
    const th2 = th - 0.9;
    const foot = [knee[0] + Math.cos(th2) * 9 * k, knee[1] + Math.sin(th2) * 9 * k];
    c.strokeStyle = ink;
    c.lineWidth = 4.5 * k;
    c.beginPath();
    c.moveTo(hip[0], hip[1]);
    c.lineTo(knee[0], knee[1]);
    c.lineTo(foot[0], foot[1]);
    c.stroke();
    c.lineWidth = 1.6 * k;
    for (const q of [-0.45, 0, 0.45]) {
      c.beginPath();
      c.moveTo(foot[0], foot[1]);
      c.lineTo(foot[0] + Math.cos(th2 + q) * 4.5 * k, foot[1] + Math.sin(th2 + q) * 4.5 * k);
      c.stroke();
    }
  }

  // One piece of the body (segments a..b). Drawn tail-first, so pieces nearer the head lie on top,
  // and each has thin paper-coloured edges: where the coil overlaps itself you can still read it.
  function chunk(c, a, b, own, br, t, ink, paper) {
    const { P, Nn, W, k } = D;
    for (let i = own; i <= b; i++) if (i >= 3 && i < N - 6 && i % 2 === 0) spike(c, i, br, ink);
    for (const [i, ph] of [[9, 0], [11, 2], [31, 1], [33, 3]]) if (i >= own && i <= b) leg(c, i, t, ink, ph);

    const L = [], R = [];
    for (let i = a; i <= b; i++) {
      const w = W[i] * br;
      L.push([P[i][0] + Nn[i][0] * w, P[i][1] + Nn[i][1] * w]);
      R.push([P[i][0] - Nn[i][0] * w, P[i][1] - Nn[i][1] * w]);
    }
    c.fillStyle = ink;
    c.beginPath();
    smoothLine(c, L, true);
    smoothLine(c, [...R].reverse(), false);
    c.closePath();
    c.fill();

    c.strokeStyle = paper;
    c.globalAlpha = 0.55;
    c.lineWidth = 1.2 * k;
    c.beginPath();
    smoothLine(c, L, true);
    c.stroke();
    c.beginPath();
    smoothLine(c, R, true);
    c.stroke();

    // Gold stripe along the belly.
    c.globalAlpha = 0.8;
    c.strokeStyle = GOLD;
    c.lineWidth = Math.max(1, W[Math.min(b, N - 6)] * 0.3);
    c.beginPath();
    for (let i = Math.max(a, 2); i <= Math.min(b, N - 6); i++) {
      const x = P[i][0] + Nn[i][0] * W[i] * br * 0.5, y = P[i][1] + Nn[i][1] * W[i] * br * 0.5;
      if (i === Math.max(a, 2)) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();

    // White hatch-mark scales: a chevron on every segment, a small cross on every fourth.
    c.strokeStyle = paper;
    c.globalAlpha = 0.6;
    c.lineWidth = 1.1 * k;
    for (let i = Math.max(own, 3); i <= Math.min(b, N - 4); i++) {
      const [fx, fy] = D.F[i], [nx, ny] = Nn[i], w = W[i] * br, x = P[i][0] - nx * w * 0.15, y = P[i][1] - ny * w * 0.15;
      c.beginPath();
      c.moveTo(x - nx * w * 0.5 + fx * w * 0.1, y - ny * w * 0.5 + fy * w * 0.1);
      c.lineTo(x - fx * w * 0.3, y - fy * w * 0.3);
      c.lineTo(x + nx * w * 0.35 + fx * w * 0.1, y + ny * w * 0.35 + fy * w * 0.1);
      if (i % 4 === 1) {
        const s = w * 0.22, cx = x - nx * w * 0.35 - fx * w * 0.5, cy = y - ny * w * 0.35 - fy * w * 0.5;
        c.moveTo(cx - s, cy - s);
        c.lineTo(cx + s, cy + s);
        c.moveTo(cx + s, cy - s);
        c.lineTo(cx - s, cy + s);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  // Red flame tuft at the tip of the tail.
  function tailTuft(c, t) {
    const i = N - 1, { P, F, Nn, k } = D, [fx, fy] = F[i], [nx, ny] = Nn[i];
    const speed = D.state === 'sleep' ? 1.5 : 6;
    c.fillStyle = RED;
    for (const j of [-1, 0, 1]) {
      const wob = Math.sin(t * speed + j) * 3 * k;
      c.beginPath();
      c.moveTo(P[i][0] + nx * 3 * k, P[i][1] + ny * 3 * k);
      c.quadraticCurveTo(P[i][0] - fx * 10 * k + nx * j * 6 * k, P[i][1] - fy * 10 * k + ny * j * 6 * k, P[i][0] - fx * 22 * k + nx * (j * 9 * k + wob), P[i][1] - fy * 22 * k + ny * (j * 9 * k + wob));
      c.lineTo(P[i][0] - nx * 3 * k, P[i][1] - ny * 3 * k);
      c.fill();
    }
  }

  // The head, drawn in its own little coordinate system: +x points forward, -y is the back (horns).
  function head(c, t, ink, paper) {
    const { P, F, k } = D, [fx, fy] = F[0];
    const sleep = D.state === 'sleep';
    const fire = !sleep && t < D.fireUntil;
    const open = sleep ? 0 : fire ? 7 : 2.5 + Math.sin(t * 3) * 1.5; // jaw opening
    c.save();
    c.translate(P[0][0], P[0][1]);
    c.rotate(Math.atan2(fy, fx));
    c.scale(k, k);

    // Mane: red flames streaming back.
    c.fillStyle = RED;
    for (let j = 0; j < 6; j++) {
      const yy = -10 + j * 4.5, wob = sleep ? Math.sin(t * 1.2 + j) : Math.sin(t * 5 + j) * 2.5, len = 26 + (j % 2) * 8;
      c.beginPath();
      c.moveTo(-2, yy - 3);
      c.quadraticCurveTo(-14, yy * 1.3 - 4 + wob, -len, yy * 1.5 + wob);
      c.quadraticCurveTo(-14, yy * 1.3 + 4 + wob, -4, yy + 3);
      c.fill();
    }
    // Antler horns sweeping back.
    c.strokeStyle = ink;
    c.lineWidth = 3.2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-4, -9);
    c.quadraticCurveTo(-16, -22, -32, -24);
    c.moveTo(-15, -17);
    c.lineTo(-19, -28);
    c.moveTo(0, -8);
    c.quadraticCurveTo(-14, -15, -28, -15);
    c.stroke();
    // Skull, snout and lower jaw.
    c.fillStyle = ink;
    c.beginPath();
    c.ellipse(0, 0, 16, 11, 0, 0, TAU);
    c.fill();
    c.beginPath();
    c.ellipse(17, -1, 15, 7.5, 0.05, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(2, 5);
    c.lineTo(29, 6 + open);
    c.lineTo(27, 10 + open);
    c.lineTo(4, 11);
    c.closePath();
    c.fill();
    // Red forked tongue when the mouth is open.
    if (open > 3) {
      c.strokeStyle = RED;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(8, 6.5);
      c.lineTo(31, 6.5 + open * 0.55);
      c.lineTo(35, 4 + open * 0.55);
      c.moveTo(31, 6.5 + open * 0.55);
      c.lineTo(35, 9 + open * 0.55);
      c.stroke();
    }
    // Hatch marks on the skull, nostril, red brow.
    c.strokeStyle = paper;
    c.globalAlpha = 0.6;
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(-10, -4);
    c.lineTo(-6, 0);
    c.lineTo(-10, 4);
    c.moveTo(12, -5);
    c.lineTo(16, -2);
    c.stroke();
    c.globalAlpha = 1;
    c.fillStyle = paper;
    c.beginPath();
    c.arc(29, -3, 1.4, 0, TAU);
    c.fill();
    c.strokeStyle = RED;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(5, -4, 6, Math.PI * 1.1, Math.PI * 1.9);
    c.stroke();
    // Eye: a white almond with an ink pupil, or a closed curve when asleep.
    if (!sleep || D.eyeOpen) {
      c.fillStyle = paper;
      c.beginPath();
      c.ellipse(5, -3, 4.2, 3, 0, 0, TAU);
      c.fill();
      c.fillStyle = ink;
      c.beginPath();
      c.ellipse(5.8, -3, 1, 2.4, 0, 0, TAU);
      c.fill();
    } else {
      c.strokeStyle = paper;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(5, -4.5, 3.2, 0.25, Math.PI - 0.25);
      c.stroke();
    }
    // Long red whiskers, waving.
    c.strokeStyle = RED;
    c.lineWidth = 1.4;
    const wave = sleep ? 1.2 : 3.5;
    for (const s of [-1, 1]) {
      c.beginPath();
      for (let q = 0; q <= 36; q++) {
        const d = q * 2, x = 27 - d, y = s * (3 + d * 0.28) + Math.sin(t * wave - d * 0.09 + s) * d * 0.12;
        if (q) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
    }
    c.restore();
  }

  function draw(c, t, colors) {
    if (!D.P.length) return;
    if (reduce) t = 0; // hold the mane, whiskers and tail still
    const ink = colors.ink, paper = colors.paper;
    const br = D.state === 'sleep' && !reduce ? 1 + 0.035 * Math.sin(t * 1.7) : 1; // slow breathing
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';

    // Tail flick while the cat paws: shift the tail sideways for drawing only (the text doesn't move).
    const restP = D.P;
    if (D.eyeOpen) {
      D.P = restP.map((p, i) => {
        const a = Math.sin(t * 16 + i * 0.6) * flickAmp(i);
        return [p[0] + D.Nn[i][0] * a, p[1] + D.Nn[i][1] * a];
      });
    }
    tailTuft(c, t);
    // Pieces of 7 segments, overlapping by 1 so no seams show.
    for (let b = N - 1; b > 0; b -= 7) chunk(c, Math.max(0, b - 8), b, Math.max(0, b - 6), br, t, ink, paper);
    head(c, t, ink, paper);
    D.P = restP;

    // A red "!" just above the coil, over the head, when the cat wakes it.
    if (D.eyeOpen) {
      c.fillStyle = RED;
      c.font = `${Math.round(40 * D.k)}px "Instrument Serif", Georgia, serif`;
      c.textAlign = 'center';
      c.fillText('!', D.P[0][0], D.C.y - D.R - 4 * D.k);
    }
    if (cat && D.state === 'sleep') cat.draw(c, t, D.spot);

    for (const s of D.sparks) {
      c.globalAlpha = s.life / s.max;
      c.fillStyle = s.col;
      c.save();
      c.translate(s.x, s.y);
      c.rotate(s.a);
      c.beginPath();
      c.moveTo(0, -s.s);
      c.lineTo(s.s * 0.6, 0);
      c.lineTo(0, s.s);
      c.lineTo(-s.s * 0.6, 0);
      c.fill();
      c.restore();
    }
    c.globalAlpha = 1;

    for (const z of D.zs) {
      const a = (t - z.t0) / 2.6;
      c.globalAlpha = Math.sin(Math.PI * a) * 0.7;
      c.fillStyle = ink;
      c.font = `italic ${Math.round((11 + a * 9) * D.k)}px "Instrument Serif", Georgia, serif`;
      c.fillText('z', z.x + Math.sin(a * 4) * 4 * D.k, z.y - a * 36 * D.k);
    }
    c.globalAlpha = 1;
    c.restore();
  }

  return {
    obstacles,
    draw,
    skip: sleepNow,
    get flying() {
      return D.state === 'fly';
    },
  };
}
