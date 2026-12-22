// Only allow web links, email links and paths on this site (so never "javascript:" links).
export const isSafeUrl = (u) => /^https?:\/\//.test(u) || /^mailto:/.test(u) || /^\/[\w./-]+$/.test(u);
