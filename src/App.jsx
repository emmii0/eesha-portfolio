import { Routes, Route, Link, useParams } from 'react-router';
import { site } from './content/site.js';
import { koi } from './content/koi.js';
import Pond from './pages/Pond.jsx';

// Step 1 placeholder: each route shows its name so we can check routing works.
// Each one gets replaced by a real page in src/pages/ in later build steps.
function Placeholder({ name }) {
  const { slug } = useParams();
  return (
    <main style={{ padding: 32 }}>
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
    <Routes>
      <Route path="/" element={<Pond />} />
      <Route path="/about" element={<Placeholder name="About" />} />
      <Route path="/writing/:slug" element={<Placeholder name="Writing" />} />
      <Route path="/projects" element={<Placeholder name="Projects" />} />
      <Route path="/design" element={<Placeholder name="Design" />} />
      <Route path="*" element={<Placeholder name="Not found" />} />
    </Routes>
  );
}
