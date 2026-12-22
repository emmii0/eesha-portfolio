import { about } from '../content/about.js';
import PaperPage from '../components/PaperPage.jsx';

// The flight plays once per visit, and never with "reduce motion" on.
function shouldFly() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return sessionStorage.getItem('dragonFlown') !== '1';
  } catch {
    return true;
  }
}

export default function About() {
  return <PaperPage page={about} fly={shouldFly()} />;
}
