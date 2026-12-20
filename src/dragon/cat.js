// The small orange cat that visits the sleeping dragon.
// Every 15–20 seconds it walks in from the right, stops beside the coil, paws at the dragon
// (which opens one eye and flicks its tail), then walks back off the right edge.
const TAU = Math.PI * 2;
const ORANGE = '#d98238';
const DARK = '#a85a22';
const PAW_TIME = 3.2; // seconds spent pawing

export function createCat() {
  // away -> in (walking left) -> paw -> out (walking right) -> away
  const cat = { state: 'away', x: 0, face: -1, step: 0, t0: 0, next: null };

  return {
    /**
     * spot: where it stops and where it walks from, worked out by the dragon:
     *       { stop, start, y, k }   (k = size, same as the dragon's)
     */
    update(t, dt, spot) {
      if (cat.next == null) cat.next = t + 4; // first visit a few seconds after the dragon falls asleep
      const speed = 52 * spot.k;
      if (cat.state === 'away' && t > cat.next) {
        cat.state = 'in';
        cat.x = spot.start;
        cat.face = -1;
      } else if (cat.state === 'in') {
        cat.x -= speed * dt;
        cat.step += dt * 9;
        if (cat.x <= spot.stop) {
          cat.x = spot.stop;
          cat.state = 'paw';
          cat.t0 = t;
        }
      } else if (cat.state === 'paw' && t - cat.t0 > PAW_TIME) {
        cat.state = 'out';
        cat.face = 1;
      } else if (cat.state === 'out') {
        cat.x += speed * dt;
        cat.step += dt * 9;
        if (cat.x > spot.start) {
          cat.state = 'away';
          cat.next = t + 15 + Math.random() * 5;
        }
      }
    },

    // True while the paws land: the dragon wakes one eye, shows "!" and flicks its tail.
    disturbing(t) {
      return cat.state === 'paw' && t - cat.t0 > 0.7 && t - cat.t0 < 3;
    },

    // Drawn facing +x, then mirrored with face (-1 = looking left, towards the dragon).
    draw(c, t, spot) {
      if (cat.state === 'away') return;
      const k = spot.k, pawing = cat.state === 'paw';
      c.save();
      c.translate(cat.x, spot.y);
      c.scale(cat.face * k, k); // the drawing below faces right; face -1 mirrors it to look left
      c.lineCap = 'round';

      // Tail, swishing.
      c.strokeStyle = ORANGE;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(-19, -3);
      c.quadraticCurveTo(-38, -6 + Math.sin(t * 2.5) * 3, -34, -26 + Math.sin(t * 3) * 4);
      c.stroke();

      // Legs: far legs darker, near legs orange. The front near leg paws when pawing.
      c.lineWidth = 4.5;
      const leg = (lx, offset, raise) => {
        c.beginPath();
        c.moveTo(lx, 3);
        if (raise) {
          const p = t * 9;
          c.lineTo(lx + 9 + Math.sin(p) * 4, -1 - Math.abs(Math.cos(p)) * 6);
        } else {
          c.lineTo(lx + Math.sin(cat.step + offset) * 5, 15);
        }
        c.stroke();
      };
      c.strokeStyle = DARK;
      leg(-12, Math.PI, false);
      leg(10, 0, false);
      c.strokeStyle = ORANGE;
      leg(-15, 0, false);
      leg(14, Math.PI, pawing);

      // Body with tabby stripes, and a pale chest.
      c.fillStyle = ORANGE;
      c.beginPath();
      c.ellipse(0, 0, 21, 10, 0, 0, TAU);
      c.fill();
      c.strokeStyle = DARK;
      c.lineWidth = 2;
      for (const sx of [-10, -3, 4]) {
        c.beginPath();
        c.moveTo(sx, -9);
        c.quadraticCurveTo(sx + 3, -3, sx, 1);
        c.stroke();
      }
      c.fillStyle = '#f6efe4';
      c.beginPath();
      c.ellipse(15, 3, 6, 6, 0, 0, TAU);
      c.fill();

      // Head and ears.
      c.fillStyle = ORANGE;
      c.beginPath();
      c.arc(23, -9, 9.5, 0, TAU);
      c.fill();
      c.beginPath();
      c.moveTo(16, -14);
      c.lineTo(18, -25);
      c.lineTo(23, -17);
      c.closePath();
      c.moveTo(24, -17);
      c.lineTo(30, -25);
      c.lineTo(31, -13);
      c.closePath();
      c.fill();

      // Green eye, pink nose.
      c.fillStyle = '#2a6b3a';
      c.beginPath();
      c.arc(27, -10, 1.7, 0, TAU);
      c.fill();
      c.fillStyle = '#e58a96';
      c.beginPath();
      c.arc(32, -7, 1.4, 0, TAU);
      c.fill();
      c.restore();
    },
  };
}
