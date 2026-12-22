import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeKoi, sizeKoi, updateKoi } from './koi.js';
import { labelLift, planRoutes, LABEL_H } from './route.js';

// Labelled koi are the site's menu: they stay on screen, and neither they nor their labels cover the text.
// [width, height, top of the bottom menu, text rectangle, pill width], measured in the browser.
const SCREENS = [
  [1280, 800, 744, { left: 297, top: 226, right: 983, bottom: 510 }, 95],
  [1920, 1080, 1024, { left: 580, top: 350, right: 1340, bottom: 643 }, 95],
  [1366, 650, 594, { left: 340, top: 155, right: 1026, bottom: 443 }, 95],
  [390, 844, 768, { left: 16, top: 286, right: 374, bottom: 490 }, 92],
  [375, 667, 591, { left: 15, top: 205, right: 360, bottom: 409 }, 92],
];
for (const [w, h, floor, T, pillW] of SCREENS) {
  test(`labelled koi keep clear of the text on ${w}x${h}`, () => {
    const fish = [1.15, 1, 1.05, 1].map((size, i) => makeKoi({ goesTo: `/${i}`, size, pillW }, w, h));
    for (const k of fish) sizeKoi(k, w, h, 1);
    planRoutes(fish, w, floor, T);
    const hits = (x0, y0, x1, y1) => x0 < T.right && x1 > T.left && y0 < T.bottom && y1 > T.top;
    let last;
    for (let i = 0; i < 60 * 240; i++) {
      fish[1].hover = i > 6000 && i < 9000; // someone holds the mouse on one for a while
      for (const k of fish) updateKoi(k, 1 / 60, w, h);
      const labels = fish.map((k) => [k.pts[5].x - pillW / 2, k.pts[5].y - labelLift(k)]);
      fish.forEach((k, n) => {
        const [x, y] = labels[n], when = `koi ${n} after ${(i / 60).toFixed(1)}s`;
        assert.ok(x >= 0 && x + pillW <= w && y >= 0 && y + LABEL_H <= floor, `label off screen: ${when} (${x | 0}, ${y | 0})`);
        assert.ok(!hits(x, y, x + pillW, y + LABEL_H), `label on the text: ${when} (${x | 0}, ${y | 0})`);
        for (let j = 0; j < 16; j++) {
          const p = k.pts[j], r = k.wid[j];
          assert.ok(!hits(p.x - r, p.y - r, p.x + r, p.y + r), `body on the text: ${when}`);
        }
        if (last) assert.ok(Math.hypot(x - last[n][0], y - last[n][1]) < 2.5, `label jumped: ${when}`);
        for (let m = 0; m < n; m++) {
          assert.ok(Math.abs(x - labels[m][0]) > pillW || Math.abs(y - labels[m][1]) > LABEL_H, `labels ${m} and ${n} overlap: ${when}`);
        }
      });
      last = labels;
    }
  });
}
