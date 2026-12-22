// Draws a page of text on a canvas, flowing around moving obstacles.
// Used by the About and Writing pages. The dragon supplies the obstacles.
import { prepareBlocks, layoutFlow } from './flow.js';

export const TOP = 96; // space for the top bar

// Read a colour from the CSS variables in index.css (they change in dark mode).
const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/**
 * canvas:     the <canvas> to draw on (it should be width: 100% of the page)
 * getBlocks:  (pageWidth) => blocks for flow.js, sized for this width
 * getObstacles: (t, col, pageWidth) => circles/boxes the text must avoid at time t (seconds).
 *               Return the very same array again when nothing moved, and the layout is reused.
 * drawExtras: optional (ctx, t, col) => draw things on top of the text (e.g. the dragon)
 */
export function createTextPage({ canvas, getBlocks, getObstacles, drawExtras }) {
  const ctx = canvas.getContext('2d');
  const page = { w: 0, col: { x: 0, w: 0 }, blocks: [], height: 0, colors: {} };
  let raf = 0;
  let alive = true;

  const readColors = () => {
    page.colors = { ink: cssVar('--ink'), soft: cssVar('--soft'), paper: cssVar('--paper') };
  };

  // Pick the column and (re)measure the text. Measuring needs the fonts loaded, or widths come out wrong.
  async function setup() {
    const w = canvas.clientWidth;
    const pad = w < 600 ? 20 : 40;
    const colW = Math.min(680, w - pad * 2);
    page.w = w; // the dragon can already move while the fonts load
    page.col = { x: Math.round((w - colW) / 2), w: colW };
    const blocks = getBlocks(w);
    await Promise.all([...new Set(blocks.map((b) => b.font))].map((f) => document.fonts.load(f)));
    if (!alive) return;
    page.blocks = prepareBlocks(blocks);
    page.height = 0; // re-measured on the next frame
  }

  function frame(now) {
    const t = now / 1000;
    if (page.w) {
      const obstacles = getObstacles(t, page.col, page.w);
      const still = obstacles === page.lastObs; // the dragon is asleep
      // Same obstacles as last frame (e.g. the dragon is asleep): reuse the layout instead of redoing it.
      if (obstacles !== page.lastObs || page.blocks !== page.lastBlocks) {
        page.layout = layoutFlow(page.blocks, page.col, TOP, obstacles);
        page.lastObs = obstacles;
        page.lastBlocks = page.blocks;
      }
      const { lines, bottom } = page.layout;

      // While the dragon flies, the canvas is at least one screen tall and only ever grows, so the page
      // doesn't jump. Once it sleeps, the canvas fits the text (or the coil, if the text is very short).
      const h = Math.ceil(still ? Math.max(bottom + 60, 340) : Math.max(bottom + 60, window.innerHeight, page.height));
      if (h !== page.height) {
        page.height = h;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.style.height = `${page.height}px`;
        canvas.width = Math.round(page.w * dpr);
        canvas.height = Math.round(page.height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      ctx.clearRect(0, 0, page.w, page.height);
      ctx.textBaseline = 'alphabetic';
      for (const l of lines) {
        ctx.font = l.font;
        ctx.fillStyle = page.colors[l.color] || page.colors.ink;
        ctx.fillText(l.text, l.x, l.y + l.lineHeight * 0.72);
      }
      drawExtras?.(ctx, t, page.col, page.colors);
    }
    raf = requestAnimationFrame(frame);
  }

  // Re-measure on resize; recolour when the visitor switches light/dark mode.
  let resizeTimer = 0;
  const onResize = () => {
    if (canvas.clientWidth === page.w) return; // only the height changed (a phone's address bar)
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(setup, 100);
  };
  const scheme = window.matchMedia('(prefers-color-scheme: dark)');
  scheme.addEventListener('change', readColors);
  window.addEventListener('resize', onResize);

  readColors();
  setup();
  frame(performance.now()); // draw at once, so arriving from the pond shows no gap

  return {
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      scheme.removeEventListener('change', readColors);
    },
  };
}
