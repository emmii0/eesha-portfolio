import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { about } from '../content/about.js';
import { createTextPage } from '../text/textPage.js';
import './Paper.css';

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

// STEP 5 TEST: a circle that drifts around the column. The dragon replaces it in step 6.
function testCircle(t, col) {
  const r = Math.max(48, col.w * 0.14);
  return [{ x: col.x + col.w * (0.5 + 0.42 * Math.sin(t * 0.5)), y: 300 + 220 * Math.sin(t * 0.37), r }];
}
function drawTestCircle(ctx, t, col, colors) {
  const [c] = testCircle(t, col);
  ctx.fillStyle = colors.ink;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.arc(c.x, c.y, c.r - 10, 0, Math.PI * 2); // drawn a little smaller than the obstacle, so text keeps a margin
  ctx.fill();
  ctx.globalAlpha = 1;
}

export default function About() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const page = createTextPage({
      canvas: canvasRef.current,
      getBlocks: aboutBlocks,
      getObstacles: testCircle,
      drawExtras: drawTestCircle,
    });
    return page.destroy;
  }, []);

  return (
    <div className="paper">
      <nav className="topbar" aria-label="Site">
        <Link to="/">← Pond</Link>
        <span aria-current="page">About</span>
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
