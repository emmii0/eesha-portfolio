// Run with: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePiece } from './parsePiece.js';

test('reads title, date and paragraphs, with Windows line endings', () => {
  const p = parsePiece('../content/writing/my-piece.md', '---\r\ntitle: "Tea: a story"\r\ndate: December 2026\r\n---\r\n\r\nOne\r\nline.\r\n\r\nTwo.\r\n');
  assert.equal(p.slug, 'my-piece');
  assert.equal(p.title, 'Tea: a story');
  assert.equal(p.date, 'December 2026');
  assert.deepEqual(p.paragraphs, ['One line.', 'Two.']);
});

test('newer dates sort higher, with or without a day', () => {
  const time = (date) => parsePiece('a.md', `---\ntitle: A\ndate: ${date}\n---\nHi`).time;
  assert.ok(time('December 2026') > time('28 November 2026'));
});

test('a file with no title or date still works', () => {
  const p = parsePiece('draft.md', 'Just text.');
  assert.deepEqual([p.title, p.date, p.time, p.paragraphs], ['draft', '', 0, ['Just text.']]);
});
