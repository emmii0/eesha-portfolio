import { useParams } from 'react-router';
import { writing } from '../text/writing.js';
import PaperPage from '../components/PaperPage.jsx';
import NotFound from './NotFound.jsx';

export default function WritingPiece() {
  const { slug } = useParams();
  const piece = writing.find((w) => w.slug === slug);
  // key: start afresh when moving from one piece straight to another.
  return piece ? <PaperPage key={slug} page={piece} slug={slug} /> : <NotFound />;
}
