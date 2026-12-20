import { Routes, Route, Link, useParams } from 'react-router';
import { site } from './content/site.js';
import { koi } from './content/koi.js';
import Pond from './pages/Pond.jsx';
import Veil from './components/Veil.jsx';
import About from './pages/About.jsx';

// Placeholder pages: each gets replaced by a real page in src/pages/ in later build steps.
// paper = the About/Writing paper colour, so the fade from the pond lands on the right colour.
function Placeholder({ name, paper }) {
  const { slug } = useParams();
  const style = { padding: 32, minHeight: '100vh', ...(paper && { background: 'var(--paper)', color: 'var(--ink)' }) };
  return (
    <main style={style}>
      <h1>Hello from {site.name}</h1>
      <p>Page: {name}{slug ? ` / ${slug}` : ''}</p>
      <nav style={{ display: 'flex', gap: 16 }}>
        <Link to="/">Pond</Link>
        {koi.filter((k) => k.goesTo).map((k) => (
          <Link key={k.goesTo} to={k.goesTo}>{k.label}</Link>
        ))}
        <Link to="/writing/what-the-pond-keeps">A writing piece</Link>
      </nav>
    </main>
  );
}

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Pond />} />
        <Route path="/about" element={<About />} />
        <Route path="/writing/:slug" element={<Placeholder name="Writing" paper />} />
        <Route path="/projects" element={<Placeholder name="Projects" />} />
        <Route path="/design" element={<Placeholder name="Design" />} />
        <Route path="*" element={<Placeholder name="Not found" />} />
      </Routes>
      {/* Page-transition cover, on top of every page */}
      <Veil />
    </>
  );
}
