import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { createTextPage } from '../text/textPage.js';
import { createDragon } from '../dragon/dragon.js';
import { writing } from '../text/writing.js';
import { useTitle } from '../useTitle.js';
import './PaperPage.css';

// The paper page shared by About and every writing piece: top bar, text flowing around the dragon,
// then a list of writing underneath.

// Text blocks for the canvas, sized for the page width.
// Fonts: Instrument Serif for the big title (as on the pond), Shippori Mincho for reading.
function textBlocks(w, { title, date, lede, paragraphs }) {
  const body = w < 520 ? 16 : 18;
  const big = Math.round(Math.min(72, Math.max(44, w * 0.07)));
  const serif = '"Shippori Mincho", Georgia, serif';
  return [
    { text: title, font: `400 ${big}px "Instrument Serif", Georgia, serif`, lineHeight: Math.round(big * 1.05), color: 'ink', before: 0, after: date ? 8 : 18 },
    date && { text: date, font: '400 14px Geist, system-ui, sans-serif', lineHeight: 22, color: 'soft', before: 0, after: 22 },
    lede && { text: lede, font: `600 ${body + 3}px ${serif}`, lineHeight: Math.round((body + 3) * 1.55), color: 'ink', before: 0, after: 18 },
    ...paragraphs.map((p) => ({ text: p, font: `400 ${body}px ${serif}`, lineHeight: Math.round(body * 1.7), color: 'ink', before: 0, after: 14 })),
  ].filter(Boolean);
}

/**
 * page: { title, date?, lede?, paragraphs }
 * slug: which writing piece this is (leave out on the About page)
 * fly:  true = the dragon flies in first; false = it is already asleep
 */
export default function PaperPage({ page, slug, fly = false }) {
  const canvasRef = useRef(null);
  const dragonRef = useRef(null);
  const [flying, setFlying] = useState(fly);
  useTitle(slug ? page.title : 'About');
  const others = writing.filter((w) => w.slug !== slug);

  useEffect(() => {
    // The dragon decides where it is each frame; the text page flows the text around it.
    const dragon = (dragonRef.current = createDragon({ fly: flying, onSleep: () => setFlying(false) }));
    const text = createTextPage({
      canvas: canvasRef.current,
      getBlocks: (w) => textBlocks(w, page),
      getObstacles: dragon.obstacles,
      drawExtras: (ctx, t, col, colors) => dragon.draw(ctx, t, colors),
    });
    return text.destroy;
    // Only on first appearance: later changes to `flying` come from the dragon itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="paper">
      <nav className="topbar" aria-label="Site">
        <Link to="/">← Pond</Link>
        {slug ? <Link to="/about">About</Link> : <span aria-current="page">About</span>}
        {writing.length > 0 && (
          <>
            {/* A browser "popover": it closes by itself on Escape or a click outside. */}
            <button type="button" className="menu-button" popoverTarget="writing-menu">Writing ▾</button>
            <div id="writing-menu" className="writing-menu" popover="auto">
              {writing.map((w) => (
                <Link key={w.slug} to={`/writing/${w.slug}`} aria-current={w.slug === slug ? 'page' : undefined}>{w.title}</Link>
              ))}
            </div>
          </>
        )}
        {flying && (
          <button type="button" className="skip" onClick={() => dragonRef.current?.skip()} aria-label="Skip the dragon's flight">
            Skip ›
          </button>
        )}
      </nav>

      <main>
        {/* The canvas shows the text visually; screen readers and search engines read the copy below instead. */}
        <canvas ref={canvasRef} className="paper-canvas" aria-hidden="true" />
        <article className="sr-only">
          <h1>{page.title}</h1>
          {page.date && <p>{page.date}</p>}
          {page.lede && <p>{page.lede}</p>}
          {page.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </article>

        <section className="more">
          {others.length > 0 && (
            <>
              <h2>{slug ? 'More writing' : 'Writing'}</h2>
              <ul>
                {others.map((w) => (
                  <li key={w.slug}>
                    <Link to={`/writing/${w.slug}`}>
                      <span>{w.title}</span>
                      <small>{w.date}</small>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          {slug && <Link className="back" to="/about">← Back to About</Link>}
        </section>
      </main>
    </div>
  );
}
