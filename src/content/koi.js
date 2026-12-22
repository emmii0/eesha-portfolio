// Koi in the pond. One line = one fish.
// label + goesTo  -> a clickable koi that takes you to that page.
// no label        -> a decoration fish.
// pattern: 'kohaku' | 'yamabuki' | 'showa' | 'tancho' | 'ogon'
// size: 1 is normal, bigger number = bigger fish.
export const koi = [
  { label: 'About', goesTo: '/about', pattern: 'kohaku', size: 1.15 },
  { label: 'Writing', goesTo: '/writing', pattern: 'tancho', size: 1.0 },
  { label: 'Projects', goesTo: '/projects', pattern: 'yamabuki', size: 1.05 },
  { label: 'Design', goesTo: '/design', pattern: 'showa', size: 1.0 },
  { pattern: 'ogon', size: 0.7 },
  { pattern: 'kohaku', size: 0.72 },
  { pattern: 'ogon', size: 0.9 },
  { pattern: 'showa', size: 0.75 },
];
