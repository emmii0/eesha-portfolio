import { about } from '../content/about.js';
import { peekKoi } from '../dragon/handover.js';
import PaperPage from '../components/PaperPage.jsx';

// The flight plays once per visit, or whenever you arrive by clicking the About koi.
// It never plays with "reduce motion" on.
function shouldFly() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (peekKoi()) return true;
  try {
    return sessionStorage.getItem('dragonFlown') !== '1';
  } catch {
    return true;
  }
}

export default function About() {
  return <PaperPage page={about} fly={shouldFly()} />;
}
