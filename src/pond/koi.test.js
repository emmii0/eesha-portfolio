import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeKoi, sizeKoi, updateKoi } from './koi.js';

// Labelled koi are the site's menu, so they must never swim off the screen.
for (const [w, h] of [[1280, 800], [1920, 1080], [390, 844], [320, 568], [844, 390]]) {
  test(`labelled koi stay in a ${w}x${h} pond`, () => {
    for (let n = 0; n < 40; n++) {
      const k = makeKoi({ goesTo: '/x', size: 1.15 }, w, h);
      sizeKoi(k, w, h, 1);
      for (let i = 0; i < 60 * 120; i++) {
        updateKoi(k, 1 / 60, w, h);
        if (k.x < 0 || k.x > w || k.y < 0 || k.y > h) assert.fail(`left at (${k.x | 0}, ${k.y | 0}) after ${(i / 60) | 0}s`);
      }
    }
  });
}
