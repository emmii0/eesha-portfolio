import { useEffect } from 'react';
import { Routes, Route, useLocation, useNavigationType } from 'react-router';
import Pond from './pages/Pond.jsx';
import About from './pages/About.jsx';
import Writing from './pages/Writing.jsx';
import WritingPiece from './pages/WritingPiece.jsx';
import Projects from './pages/Projects.jsx';
import Design from './pages/Design.jsx';
import NotFound from './pages/NotFound.jsx';
import Veil from './components/Veil.jsx';

export default function App() {
  const { pathname } = useLocation();
  const how = useNavigationType();

  // A link opens the new page at its top, and moves focus to its heading so screen readers
  // announce the new page. Back/forward ('POP') is left to the browser.
  useEffect(() => {
    if (how === 'POP') return;
    window.scrollTo(0, 0);
    const h1 = document.querySelector('h1');
    if (!h1) return;
    h1.tabIndex = -1;
    h1.focus({ preventScroll: true });
  }, [pathname, how]);

  return (
    <>
      <Routes>
        <Route path="/" element={<Pond />} />
        <Route path="/about" element={<About />} />
        <Route path="/writing" element={<Writing />} />
        <Route path="/writing/:slug" element={<WritingPiece />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/design" element={<Design />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      {/* Page-transition cover, on top of every page */}
      <Veil />
    </>
  );
}
