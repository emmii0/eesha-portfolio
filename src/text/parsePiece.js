// Turns one Markdown file into { slug, title, date, time, paragraphs }.
// The file starts with title and date between two --- lines; a blank line starts a new paragraph.
// shortcut: paragraphs only, no **bold**, links or headings; add them if a piece ever needs them.
export function parsePiece(path, raw) {
  const slug = path.split('/').pop().replace(/\.md$/, '');
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const [, head = '', body = text] = text.match(/^---\n([\s\S]*?)\n---(?:\n|$)([\s\S]*)$/) ?? [];
  const field = (name) => head.match(new RegExp(`^${name}:[ \\t]*(.*)$`, 'm'))?.[1].trim().replace(/^(["'])(.*)\1$/, '$2') ?? '';
  const date = field('date');
  return {
    slug,
    title: field('title') || slug,
    date,
    // "December 2026" has no day, and not every browser can read that, so add one.
    time: Date.parse(/^[a-z]+ \d{4}$/i.test(date) ? `1 ${date}` : date) || 0,
    paragraphs: body.split(/\n\s*\n/).map((p) => p.trim().replace(/\s*\n\s*/g, ' ')).filter(Boolean),
  };
}
