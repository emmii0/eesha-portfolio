// Every .md file in src/content/writing/, newest first. Drop in a new file and it appears on the site.
import { parsePiece } from './parsePiece.js';

const files = import.meta.glob('../content/writing/*.md', { query: '?raw', import: 'default', eager: true });

export const writing = Object.entries(files)
  .map(([path, raw]) => parsePiece(path, raw))
  .sort((a, b) => b.time - a.time);
