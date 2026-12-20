import { useEffect } from 'react';
import { useLocation } from 'react-router';

// A full-screen colour layer used for page transitions:
// fade it in (cover), change page underneath it, then it fades out on its own.
// It lives in App.jsx, outside the pages, so it stays on screen while pages swap.

const FADE_MS = 450; // keep in step with the transition time in index.css
let veilEl = null;

// Cover the screen with a colour, then call done() once fully covered.
export function coverScreen(color, done) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!veilEl || reduce) return done();
  veilEl.style.background = color;
  veilEl.classList.add('on');
  setTimeout(done, FADE_MS);
}

export default function Veil() {
  const { pathname } = useLocation();

  // Each time the page changes, wait one frame (so the new page has drawn) then fade the cover away.
  useEffect(() => {
    const id = requestAnimationFrame(() => veilEl?.classList.remove('on'));
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  return <div className="veil" ref={(el) => (veilEl = el)} aria-hidden="true" />;
}
