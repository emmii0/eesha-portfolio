import { writingPage } from '../content/writingPage.js';
import PaperPage from '../components/PaperPage.jsx';

// The Writing koi's page: a short intro, then the list of pieces.
export default function Writing() {
  return <PaperPage page={writingPage} slug="" />;
}
