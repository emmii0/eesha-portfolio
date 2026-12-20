import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { about } from '../content/about.js';
import { createTextPage } from '../text/textPage.js';
import { createDragon } from '../dragon/dragon.js';
import './Paper.css';

// The flight plays once per visit, and never with "reduce motion" on.
function shouldFly() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return sessionStorage.getItem('dragonFlown') !== '1';
  } catch {
    return true;
  }
}

// Text blocks for the canvas, sized for the page width.
// Fonts: Instrument Serif for the big title (as on the pond), Shippori Mincho for reading.
function aboutBlocks(w) {
  const body = w < 520 ? 16 : 18;
  const title = Math.round(Math.min(72, Math.max(44, w * 0.07)));
  const serif = '"Shippori Mincho", Georgia, serif';
  return [
    { text: about.title, font: `400 ${title}px "Instrument Serif", Georgia, serif`, lineHeight: Math.round(title * 1.05), color: 'ink', before: 0, after: 18 },
    { text: about.lede, font: `600 ${body + 3}px ${serif}`, lineHeight: Math.round((body + 3) * 1.55), color: 'ink', before: 0, after: 18 },
    ...about.paragraphs.map((p) => ({ text: p, font: `400 ${body}px ${serif}`, lineHeight: Math.round(body * 1.7), color: 'ink', before: 0, after: 14 })),
  ];
}

export default function About() {
  const canvasRef = useRef(null);
  const dragonRef = useRef(null);
  const [flying, setFlying] = useState(shouldFly);

  useEffect(() => {
    // The dragon decides where it is each frame; the text page flows the text around it.
    const dragon = (dragonRef.current = createDragon({ fly: flying, onSleep: () => setFlying(false) }));
    const page = createTextPage({
      canvas: canvasRef.current,
      getBlocks: aboutBlocks,
      getObstacles: dragon.obstacles,
      drawExtras: (ctx, t, col, colors) => dragon.draw(ctx, t, colors),
    });
    return page.destroy;
    // Only on first appearance: later changes to `flying` come from the dragon itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="paper">
      <nav className="topbar" aria-label="Site">
        <Link to="/">← Pond</Link>
        <span aria-current="page">About</span>
        {flying && (
          <button type="button" className="skip" onClick={() => dragonRef.current?.skip()} aria-label="Skip the dragon's flight">
            Skip ›
          </button>
        )}
      </nav>

      {/* The canvas shows the text visually; screen readers and search engines read the copy below instead. */}
      <canvas ref={canvasRef} className="paper-canvas" aria-hidden="true" />
      <article className="sr-only">
        <h1>{about.title}</h1>
        <p>{about.lede}</p>
        {about.paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </article>
    </div>
  );
}
