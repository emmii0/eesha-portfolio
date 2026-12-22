import { Link, useLocation } from 'react-router';
import { useTitle } from '../useTitle.js';
import './PondPage.css';

const PAGES = [['/about', 'About'], ['/writing', 'Writing'], ['/projects', 'Projects'], ['/design', 'Design']];

// The pond-coloured page shared by Projects, Design and "not found".
export default function PondPage({ title, intro, children }) {
  const { pathname } = useLocation();
  useTitle(title);
  return (
    <div className="pond-page">
      <nav aria-label="Site">
        <Link to="/">← Pond</Link>
        {PAGES.map(([to, name]) => (
          <Link key={to} to={to} aria-current={to === pathname ? 'page' : undefined}>{name}</Link>
        ))}
      </nav>
      <main>
        <h1>{title}</h1>
        <p className="intro">{intro}</p>
        {children}
      </main>
    </div>
  );
}
