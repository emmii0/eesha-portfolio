import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { createTextPage } from '../text/textPage.js';
import { createDragon } from '../dragon/dragon.js';
import { dropKoi, peekKoi } from '../dragon/handover.js';
import { writing } from '../text/writing.js';
import { useTitle } from '../useTitle.js';
import './PaperPage.css';

// The paper page shared by About, Writing and every writing piece: top bar, then text flowing
// around the dragon. The Writing pages also list the pieces underneath.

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

// Fetch the fonts early (called from the pond), so the text is there as soon as the page opens.
export function loadPaperFonts() {
  const page = { title: 'a', date: 'a', lede: 'a', paragraphs: ['a'] };
  for (const b of textBlocks(1200, page)) document.fonts.load(b.font);
}

/**
 * page: { title, date?, lede?, paragraphs }
 * slug: which writing piece this is ('' = the Writing page itself; leave out on the About page)
 * fly:  true = the dragon flies in first; false = it is already asleep
 */
export default function PaperPage({ page, slug, fly = false }) {
  const canvasRef = useRef(null);
  const dragonRef = useRef(null);
  const skyRef = useRef(null);
  const [flying, setFlying] = useState(fly);
  // Arriving by clicking the About koi: the page slides up like a sheet of paper, and the koi swims
  // on above it (drawn on its own canvas, "sky"), turning into the dragon.
  const [koi] = useState(() => (fly ? peekKoi() : null));
  const [rising, setRising] = useState(Boolean(koi));
  const isWriting = slug != null;
  useTitle(isWriting ? page.title : 'About');
  const others = writing.filter((w) => w.slug !== slug);

  useLayoutEffect(() => {
    // The dragon decides where it is each frame; the text page flows the text around it.
    const dragon = (dragonRef.current = createDragon({ fly: flying, onSleep: () => setFlying(false), koi }));
    const canvas = canvasRef.current, sky = skyRef.current;
    let lift = 0; // how far the paper still has to slide up
    const text = createTextPage({
      canvas,
      getBlocks: (w) => textBlocks(w, page),
      getObstacles: (t, col, w) => {
        lift = sky?.isConnected ? Math.max(0, canvas.getBoundingClientRect().top + window.scrollY) : 0;
        return dragon.obstacles(t, col, w, lift);
      },
      drawExtras: (ctx, t, col, colors) => {
        const inSky = lift > 0;
        if (sky?.isConnected) drawInSky(sky, (c) => inSky && dragon.draw(c, t, colors));
        if (inSky) return;
        dragon.draw(ctx, t, colors);
        if (sky?.isConnected) setRising(false); // the paper has arrived: from now on the page itself has the dragon
      },
    });
    return () => {
      text.destroy();
      dropKoi();
    };
    // Only on first appearance: later changes to `flying` come from the dragon itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
    {rising && <canvas ref={skyRef} className="sky" aria-hidden="true" />}
    <div className={rising ? 'paper rising' : 'paper'}>
      <nav className="topbar" aria-label="Site">
        <Link to="/">← Pond</Link>
        {/* About and Writing are separate places, so each bar only names its own. */}
        {slug ? <Link to="/writing">Writing</Link> : <span aria-current="page">{isWriting ? 'Writing' : 'About'}</span>}
        {flying && !rising && (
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
          {isWriting && others.length > 0 && (
            <>
              {slug && <h2>More writing</h2>}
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
          {slug && <Link className="back" to="/writing">← All writing</Link>}
        </section>
      </main>
    </div>
    </>
  );
}

// Draws one frame on the see-through canvas that covers the screen while the paper slides up.
function drawInSky(sky, draw) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(sky.clientWidth * dpr), h = Math.round(sky.clientHeight * dpr);
  if (sky.width !== w || sky.height !== h) {
    sky.width = w;
    sky.height = h;
  }
  const c = sky.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  c.translate(0, -window.scrollY);
  draw(c);
}
