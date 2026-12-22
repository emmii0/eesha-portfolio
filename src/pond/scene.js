// The pond "director": sets everything up, runs the animation loop, and handles the mouse.
// React (pages/Pond.jsx) creates it once and calls destroy() when you leave the page.
import { clamp, rand } from './util.js';
import { makeKoi, sizeKoi, updateKoi, drawKoi, drawKoiShadow, koiHit } from './koi.js';
import { makeFloor, drawCaustics, makeDotSprite, makeBokeh, drawBokeh, drawRipples } from './water.js';
import { LINK_SPOTS, DECOR, placePads, makePadSprite, makeLotusSprite, makePetalSprite, makePetal, updatePetal, drawPetal, drawSprite } from './lilies.js';

const CHOSEN_S = 0.75; // seconds for the pond to fade away around the koi you clicked
const SHADOW_SCALE = 0.2; // shadows are drawn small and stretched, which blurs them softly

const WATER = '#0a2422'; // same as --water in index.css
const REST = { dx: 0, dy: 0, vx: 0, vy: 0, rot: 0 }; // a pad's offset from its place, and its speed

export function createPond({ canvas, titleEl, menuEl, pillEls, padEls, koiList, linkList, onKoiClick }) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ctx = canvas.getContext('2d');
  const shadow = document.createElement('canvas');
  const sctx = shadow.getContext('2d');
  const dot = makeDotSprite();
  const petalSprite = makePetalSprite();

  const s = {
    w: 0, h: 0, t: 0, koi: [], ripples: [], petals: [], bokeh: [],
    floor: null, px: -1, py: -1, hover: null, nextDrop: 2, nextPetal: 0.5, wake: null, chosen: null,
    pads: [
      ...linkList.map((link, i) => ({ link, el: padEls[i], flower: true, scale: 1, rel: LINK_SPOTS[i % LINK_SPOTS.length], seed: i + 1, ...REST })),
      ...DECOR.map((d, i) => ({ ...d, seed: 50 + i, ...REST })),
    ],
  };

  // Pads drift in slow little circles, and the moving cursor pushes nearby ones gently aside.
  const calm = reduce ? 0 : 1; // no drifting with "reduce motion" on
  function movePad(p, dt, t) {
    if (!calm) return;
    let fx = 0, fy = 0;
    if (s.px >= 0) {
      const dx = p.x + p.dx - s.px, dy = p.y + p.dy - s.py, d = Math.hypot(dx, dy) || 1, reach = p.r * 2.2;
      // Pads that are links stay put once you are on them, so they are easy to click.
      if (d < reach && !(p.el && d < p.r * 1.2)) {
        const push = 60 * (1 - d / reach);
        fx = (dx / d) * push;
        fy = (dy / d) * push;
      }
    }
    const homeX = Math.sin(t * 0.31 + p.seed) * p.r * 0.11, homeY = Math.cos(t * 0.24 + p.seed * 1.7) * p.r * 0.09;
    p.vx += (fx + (homeX - p.dx) * 3 - p.vx * 2) * dt; // a soft spring back to its drifting spot
    p.vy += (fy + (homeY - p.dy) * 3 - p.vy * 2) * dt;
    p.dx += p.vx * dt;
    p.dy += p.vy * dt;
    p.rot = Math.sin(t * 0.22 + p.seed) * 0.12 + p.dx * 0.006;
    if (p.el) p.el.style.transform = `translate(${p.dx}px, ${p.dy}px)`; // keep the real link over the drawing
  }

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
      s.petals = Array.from({ length: 8 }, () => makePetal(w, h, true));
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
    if (s.px >= 0 && !s.chosen) s.hover = s.koi.find((k) => k.goesTo && koiHit(k, s.px, s.py)) || null;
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
    if (!reduce) {
      // A new petal every second or two; on a phone's small screen, less often.
      if ((s.nextPetal -= dt) < 0) {
        s.nextPetal = rand(0.8, 1.8) * (w < 600 ? 2 : 1);
        s.petals.push(makePetal(w, h, false));
      }
      for (const p of s.petals) if (updatePetal(p, dt, t)) s.ripples.push({ x: p.x, y: p.y, t0: t, max: 16, life: 1.6, soft: 0.6 });
      s.petals = s.petals.filter((p) => p.age < p.life);
    }
    for (const p of s.pads) movePad(p, dt, t);

    // --- Draw, from the bottom of the pond up to the surface ---
    ctx.drawImage(s.floor, 0, 0, w, h);
    drawCaustics(ctx, w, h, t);

    sctx.clearRect(0, 0, w, h);
    sctx.fillStyle = '#000';
    for (const k of s.koi) drawKoiShadow(sctx, k, t);
    ctx.globalAlpha = 0.3;
    ctx.drawImage(shadow, 12, 20, w, h); // offset = the fish are swimming above the floor
    ctx.globalAlpha = 1;

    for (const k of s.koi) drawKoi(ctx, k, t);
    drawBokeh(ctx, s.bokeh, dot, w, h, t, dt);

    for (const p of s.pads) {
      const x = p.x + p.dx, y = p.y + p.dy;
      drawSprite(ctx, p.sprite, x, y, p.rot);
      // The flower sits higher than the leaf, so it sways a little further and a little later.
      const sway = calm * p.r * 0.035;
      if (p.lotus) {
        const open = 1 + calm * 0.025 * Math.sin(t * 0.9 + p.seed);
        drawSprite(ctx, p.lotus, x + p.r * 0.1 + p.vx * 0.12 + Math.sin(t * 0.8 + p.seed) * sway, y - p.r * 0.05 + p.vy * 0.12 + Math.cos(t * 0.65 + p.seed) * sway, p.rot * 1.6 + calm * 0.07 * Math.sin(t * 0.5 + p.seed), p.hover ? 1.08 : open);
      }
    }
    for (const p of s.petals) drawPetal(ctx, petalSprite, p, t);

    drawRipples(ctx, s.ripples, t);

    // A koi was chosen: the whole pond sinks into dark water, leaving only that fish, softly lit.
    if (s.chosen) {
      const p = Math.min(1, (t - s.chosen.t0) / CHOSEN_S);
      ctx.globalAlpha = p * p * (3 - 2 * p); // "smoothstep": starts and ends gently
      ctx.fillStyle = WATER;
      ctx.fillRect(0, 0, w, h);
      const k = s.chosen.k, mid = k.D[7], r = k.len * 1.5;
      ctx.globalAlpha = 0.22 * Math.sin(Math.PI * p);
      ctx.drawImage(dot, mid.x - r, mid.y - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
      drawKoi(ctx, k, t);
    }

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
      // Two fish close together: the later label moves above or below the earlier one.
      for (const o of s.koi) {
        if (o === k) break;
        if (o.pill && Math.abs(o.lx + o.pillW / 2 - tx - k.pillW / 2) < (o.pillW + k.pillW) / 2 + 6 && Math.abs(o.ly - ty) < 36) ty = o.ly + (ty < o.ly ? -38 : 38);
      }
      if (k.lx == null) { k.lx = tx; k.ly = ty; }
      k.lx += (tx - k.lx) * Math.min(1, dt * 3);
      k.ly += (ty - k.ly) * Math.min(1, dt * 3);
      k.pill.style.transform = `translate3d(${k.lx}px, ${k.ly}px, 0)`;
      k.pill.classList.toggle('is-on', k.hover || k.pillHover);
    }

    raf = requestAnimationFrame(frame);
  }

  // --- Mouse and touch ---
  const onMove = (e) => {
    const r = canvas.getBoundingClientRect();
    s.px = e.clientX - r.left;
    s.py = e.clientY - r.top;
    // The mouse leaves a wake: a small ring every so often along its way, bigger when it moves faster.
    // Touch screens keep just the tap ripple.
    if (reduce || s.chosen || e.pointerType !== 'mouse') return;
    const last = s.wake;
    if (!last) { s.wake = { x: s.px, y: s.py, t: s.t }; return; }
    const d = Math.hypot(s.px - last.x, s.py - last.y);
    if (d < 34) return;
    const speed = d / Math.max(0.016, s.t - last.t);
    s.ripples.push({ x: s.px, y: s.py, t0: s.t, max: clamp(16 + speed * 0.025, 18, 46), life: 1.3, soft: 0.55 });
    s.wake = { x: s.px, y: s.py, t: s.t };
  };
  const onLeave = () => { s.px = -1; s.wake = null; };
  const onClick = (e) => {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    s.ripples.push({ x, y, t0: s.t, max: 60, life: 1.6 });
    const k = s.koi.find((f) => f.goesTo && koiHit(f, x, y));
    if (k) choose(k);
  };

  // A labelled koi was chosen: everything else fades, then onKoiClick changes the page.
  let chosenTimer = 0;
  function choose(k) {
    if (s.chosen) return; // already leaving
    if (reduce) return onKoiClick(k); // reduced motion: just go
    s.chosen = { k, t0: s.t };
    canvas.parentElement.classList.add('is-leaving'); // CSS fades the title, labels and menu away
    s.ripples.push({ x: k.x, y: k.y, t0: s.t, max: 110, life: 1.2 });
    chosenTimer = setTimeout(() => onKoiClick(k), CHOSEN_S * 1000);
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
      e.preventDefault(); // we navigate ourselves, after the fade
      choose(k);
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
    // Used by the bottom menu: choose the koi that goes to this page.
    choosePath(path) {
      const k = s.koi.find((f) => f.goesTo === path);
      if (k) choose(k);
      else onKoiClick({ goesTo: path });
    },
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      clearTimeout(chosenTimer);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
      window.removeEventListener('resize', resize);
      [...pillListeners, ...padListeners].forEach((off) => off());
    },
  };
}
