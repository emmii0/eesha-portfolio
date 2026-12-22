// The pond "director": sets everything up, runs the animation loop, and handles the mouse.
// React (pages/Pond.jsx) creates it once and calls destroy() when you leave the page.
import { clamp, rand } from './util.js';
import { makeKoi, sizeKoi, updateKoi, drawKoi, drawKoiShadow, koiHit } from './koi.js';
import { makeFloor, drawCaustics, makeDotSprite, makeBokeh, drawBokeh, makeMoonSprite, drawMoon, drawRipples } from './water.js';
import { LINK_SPOTS, DECOR, placePads, makePadSprite, makeLotusSprite, makePetalSprite, makePetals, drawSprite } from './lilies.js';

const SHADOW_SCALE = 0.2; // shadows are drawn small and stretched, which blurs them softly

export function createPond({ canvas, titleEl, menuEl, pillEls, padEls, koiList, linkList, onKoiClick }) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ctx = canvas.getContext('2d');
  const shadow = document.createElement('canvas');
  const sctx = shadow.getContext('2d');
  const dot = makeDotSprite();
  const petalSprite = makePetalSprite();

  const s = {
    w: 0, h: 0, t: 0, koi: [], ripples: [], petals: [], bokeh: [],
    floor: null, moon: null, px: -1, py: -1, hover: null, nextDrop: 2,
    pads: [
      ...linkList.map((link, i) => ({ link, el: padEls[i], flower: true, scale: 1, rel: LINK_SPOTS[i % LINK_SPOTS.length], seed: i + 1 })),
      ...DECOR.map((d, i) => ({ ...d, seed: 50 + i })),
    ],
  };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = (s.w = canvas.clientWidth), h = (s.h = canvas.clientHeight);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    shadow.width = Math.ceil(w * SHADOW_SCALE);
    shadow.height = Math.ceil(h * SHADOW_SCALE);
    sctx.setTransform(SHADOW_SCALE, 0, 0, SHADOW_SCALE, 0, 0);

    s.floor = makeFloor(w, h);
    s.moon = makeMoonSprite(clamp(Math.min(w, h) * 0.035, 14, 30));

    const R = clamp(Math.min(w, h) * 0.075, 34, 80);
    placePads(s.pads, w, h, R, (s.title = titleEl.getBoundingClientRect()), menuEl.offsetHeight);
    for (const p of s.pads) {
      p.sprite = makePadSprite(p.r, p.seed);
      p.lotus = p.flower ? makeLotusSprite(p.r * 0.62, p.seed) : null;
      if (p.el) Object.assign(p.el.style, { left: `${p.x - p.r}px`, top: `${p.y - p.r}px`, width: `${p.r * 2}px`, height: `${p.r * 2}px` });
    }

    if (!s.koi.length) {
      s.koi = koiList.map((cfg) => makeKoi(cfg, w, h));
      s.koi.filter((k) => k.goesTo).forEach((k, i) => (k.pill = pillEls[i]));
      s.petals = makePetals(w, h, 10);
      s.bokeh = makeBokeh(w, h, 26);
    }
    for (const k of s.koi) {
      sizeKoi(k, w, h, reduce ? 0.4 : 1);
      if (k.pill) k.pillW = k.pill.offsetWidth;
    }
    s.menuH = menuEl.offsetHeight;
  }

  function frame(now) {
    const t = now / 1000;
    const dt = Math.min(0.05, t - (s.t || t)); // cap the step so a hidden tab doesn't make fish jump
    s.t = t;
    const { w, h } = s;

    // --- Update ---
    s.hover = null;
    if (s.px >= 0 && !s.leap) s.hover = s.koi.find((k) => k.goesTo && koiHit(k, s.px, s.py)) || null;
    canvas.style.cursor = s.hover ? 'pointer' : '';
    for (const k of s.koi) {
      k.hover = k === s.hover;
      updateKoi(k, dt, w, h);
    }
    if (!reduce && (s.nextDrop -= dt) < 0) {
      s.nextDrop = rand(1, 3);
      s.ripples.push({ x: rand(0, w), y: rand(0, h), t0: t, max: rand(18, 34), life: 2.2 }); // raindrop
    }
    s.ripples = s.ripples.filter((r) => t - r.t0 < r.life);
    for (const p of s.petals) {
      p.x += (p.vx + Math.sin(t * 0.3 + p.ph) * 3) * dt * (reduce ? 0.4 : 1);
      p.y += p.vy * dt;
      p.a += p.va * dt;
      if (p.x > w + 20) { p.x = -20; p.y = rand(0, h); }
    }

    // --- Draw, from the bottom of the pond up to the surface ---
    ctx.drawImage(s.floor, 0, 0, w, h);
    drawCaustics(ctx, w, h, t);

    sctx.clearRect(0, 0, w, h);
    sctx.fillStyle = '#000';
    for (const k of s.koi) drawKoiShadow(sctx, k, t);
    ctx.globalAlpha = 0.3;
    ctx.drawImage(shadow, 12, 20, w, h); // offset = the fish are swimming above the floor
    ctx.globalAlpha = 1;

    for (const k of s.koi) if (s.leap?.k !== k) drawKoi(ctx, k, t);
    drawMoon(ctx, s.moon, w * 0.74, h * 0.13, t);
    drawBokeh(ctx, s.bokeh, dot, w, h, t, dt);

    for (const p of s.pads) {
      const bob = Math.sin(t * 0.7 + p.seed) * 1.2;
      drawSprite(ctx, p.sprite, p.x, p.y + bob, Math.sin(t * 0.25 + p.seed) * 0.05);
      if (p.lotus) drawSprite(ctx, p.lotus, p.x + p.r * 0.1, p.y - p.r * 0.05 + bob, Math.sin(t * 0.5 + p.seed) * 0.05, p.hover ? 1.08 : 1);
    }
    for (const p of s.petals) drawSprite(ctx, petalSprite, p.x, p.y, p.a, p.s);

    // The leaping koi is drawn last, above the pads: it grows (coming up out of the water) and fades a little.
    if (s.leap) {
      const { k, t0 } = s.leap;
      const p = Math.min(1, (t - t0) / 0.75);
      const e = p * p * (3 - 2 * p); // "smoothstep": starts and ends gently
      const sc = 1 + e * 1.6;
      ctx.save();
      ctx.globalAlpha = 1 - e * 0.5;
      ctx.translate(k.x, k.y);
      ctx.scale(sc, sc);
      ctx.translate(-k.x, -k.y);
      drawKoi(ctx, k, t);
      ctx.restore();
    }
    drawRipples(ctx, s.ripples, t);

    // --- Move the label pills so they follow their fish (eased, so they glide instead of jitter) ---
    for (const k of s.koi) {
      if (!k.pill) continue;
      const mid = k.D[5];
      const tx = clamp(mid.x - k.pillW / 2, 8, w - k.pillW - 8);
      let ty = clamp(mid.y - k.len * 0.28 - 40, 8, h - s.menuH - 44);
      // Keep labels off your name: slide along the top or bottom edge of the title instead.
      const T = s.title;
      if (tx < T.right && tx + k.pillW > T.left && ty < T.bottom + 8 && ty > T.top - 38) {
        ty = ty + 15 < (T.top + T.bottom) / 2 ? T.top - 38 : T.bottom + 8;
      }
      if (k.lx == null) { k.lx = tx; k.ly = ty; }
      k.lx += (tx - k.lx) * Math.min(1, dt * 3);
      k.ly += (ty - k.ly) * Math.min(1, dt * 3);
      k.pill.style.transform = `translate3d(${k.lx}px, ${k.ly}px, 0)`;
      k.pill.classList.toggle('is-on', k.hover || k.pillHover);
      k.pill.style.opacity = s.leap?.k === k ? '0' : '';
    }

    raf = requestAnimationFrame(frame);
  }

  // --- Mouse and touch ---
  const onMove = (e) => {
    const r = canvas.getBoundingClientRect();
    s.px = e.clientX - r.left;
    s.py = e.clientY - r.top;
  };
  const onLeave = () => { s.px = -1; };
  const onClick = (e) => {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    s.ripples.push({ x, y, t0: s.t, max: 60, life: 1.6 });
    const k = s.koi.find((f) => f.goesTo && koiHit(f, x, y));
    if (k) leap(k);
  };

  // A labelled koi was chosen: it dashes forward and leaps, then onKoiClick starts the page change.
  let leapTimer = 0;
  function leap(k) {
    if (s.leap) return; // already leaving
    if (reduce) return onKoiClick(k); // reduced motion: no leap, just go
    s.leap = { k, t0: s.t };
    k.boost = true;
    canvas.parentElement.classList.add('is-leaving'); // CSS fades the title, labels and menu away
    for (let i = 0; i < 3; i++) s.ripples.push({ x: k.x, y: k.y, t0: s.t + i * 0.12, max: 90 + i * 40, life: 1.4 });
    leapTimer = setTimeout(() => onKoiClick(k), 250); // the fade starts while the koi is still rising
  }
  // Plain left-clicks only: Ctrl/Cmd-click should still open the page in a new tab as normal.
  const isPlainClick = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
  const padHover = (p, on) => () => { p.hover = on; };

  resize();
  let alive = true;
  document.fonts.ready.then(() => alive && resize()); // the title and labels change size once the fonts arrive
  // Hovering a fish's label pill also slows that fish down.
  const pillListeners = s.koi.filter((k) => k.pill).map((k) => {
    const enter = () => { k.pillHover = true; };
    const leave = () => { k.pillHover = false; };
    const click = (e) => {
      if (!isPlainClick(e)) return;
      e.preventDefault(); // we navigate ourselves, after the leap
      leap(k);
    };
    k.pill.addEventListener('pointerenter', enter);
    k.pill.addEventListener('pointerleave', leave);
    k.pill.addEventListener('click', click);
    return () => {
      k.pill.removeEventListener('pointerenter', enter);
      k.pill.removeEventListener('pointerleave', leave);
      k.pill.removeEventListener('click', click);
    };
  });
  const padListeners = s.pads.filter((p) => p.el).map((p) => {
    const enter = padHover(p, true), leave = padHover(p, false);
    p.el.addEventListener('pointerenter', enter);
    p.el.addEventListener('pointerleave', leave);
    return () => { p.el.removeEventListener('pointerenter', enter); p.el.removeEventListener('pointerleave', leave); };
  });

  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('click', onClick);
  window.addEventListener('resize', resize);
  let raf = requestAnimationFrame(frame);

  return {
    // Used by the bottom menu: make the koi that goes to this page leap.
    leapTo(path) {
      const k = s.koi.find((f) => f.goesTo === path);
      if (k) leap(k);
      else onKoiClick({ goesTo: path });
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      clearTimeout(leapTimer);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
      window.removeEventListener('resize', resize);
      [...pillListeners, ...padListeners].forEach((off) => off());
    },
  };
}
