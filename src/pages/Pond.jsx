import { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import { site, links } from '../content/site.js';
import { koi } from '../content/koi.js';
import { isSafeUrl } from '../isSafeUrl.js';
import { useTitle } from '../useTitle.js';
import { createPond } from '../pond/scene.js';
import { coverScreen } from '../components/Veil.jsx';
import './Pond.css';

// Only allow web links, email links and files from this site (e.g. /cv.pdf).
const padLinks = links.filter((l) => l.url && isSafeUrl(l.url));
const labelled = koi.filter((k) => k.label && k.goesTo);
const [firstName, ...rest] = site.name.split(' ');
// About and writing pages are paper-coloured; the rest stay pond-coloured.
const fadeColor = (path) => (path.startsWith('/about') || path.startsWith('/writing') ? 'var(--paper)' : 'var(--water)');

export default function Pond() {
  const navigate = useNavigate();
  useTitle();
  const canvasRef = useRef(null);
  const titleRef = useRef(null);
  const menuRef = useRef(null);
  const pillRefs = useRef([]);
  const padRefs = useRef([]);
  const pondRef = useRef(null);

  // Start the pond animation when the page appears, stop it when we leave.
  useEffect(() => {
    const pond = (pondRef.current = createPond({
      canvas: canvasRef.current,
      titleEl: titleRef.current,
      menuEl: menuRef.current,
      pillEls: pillRefs.current,
      padEls: padRefs.current,
      koiList: koi,
      linkList: padLinks,
      // Called a moment into the leap: fade the screen, then change page underneath the cover.
      onKoiClick: (k) => coverScreen(fadeColor(k.goesTo), () => navigate(k.goesTo)),
    }));
    return pond.destroy;
  }, [navigate]);

  // Bottom menu: plain clicks make the matching koi leap; Ctrl/Cmd-click still opens a new tab.
  const onMenuClick = (e, path) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    pondRef.current?.leapTo(path);
  };

  return (
    <main className="pond">
      {/* The drawing. aria-hidden: screen readers skip it and use the real links below. */}
      <canvas ref={canvasRef} aria-hidden="true" />

      <header className="pond-title" ref={titleRef}>
        <h1>
          {firstName} <em>{rest.join(' ')}</em>
        </h1>
        <p>{site.tagline}</p>
        <p className="hint">{site.hint}</p>
      </header>

      {/* Lily pads with a lotus: real links, placed over the drawn pads by scene.js. */}
      {padLinks.map((l, i) => (
        <a
          key={l.label}
          ref={(el) => (padRefs.current[i] = el)}
          className="pad-link"
          href={l.url}
          target={l.url.startsWith('http') ? '_blank' : undefined}
          rel="noopener noreferrer"
        >
          <span className="pill">{l.label} <span className="arrow" aria-hidden="true">↗</span></span>
        </a>
      ))}

      {/* Labels that follow the koi. Hidden from screen readers and Tab: the menu below covers them. */}
      {labelled.map((k, i) => (
        <Link key={k.goesTo} ref={(el) => (pillRefs.current[i] = el)} to={k.goesTo} className="pill koi-pill" aria-hidden="true" tabIndex={-1}>
          {k.label} <span className="arrow">↗</span>
        </Link>
      ))}

      {/* Fallback menu: moving fish are hard to tap on phones. */}
      <nav className="swim-menu" ref={menuRef} aria-label="Sections">
        <span>Or swim straight to:</span>
        {labelled.map((k) => (
          <Link key={k.goesTo} to={k.goesTo} onClick={(e) => onMenuClick(e, k.goesTo)}>{k.label}</Link>
        ))}
      </nav>
    </main>
  );
}
