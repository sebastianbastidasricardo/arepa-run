import { countWeights, forward, threats, wrap } from './brain.js';
import { nextWaypoint } from './route.js';

// The network that drives each patrol: 13 inputs, 10 hidden units, 3 outputs, evolved by tools/train.js.
const IN = 13, HIDDEN = 10, OUT = 3;
export const COP_WEIGHT_COUNT = countWeights(IN, HIDDEN, OUT);

// Aim ahead of the player when they are on the same street, or follow the streets to them.
function aimAt(b, p, lead) {
  const far = Math.hypot(p.x - b.x, p.y - b.y), soon = Math.min(0.5, far / 700) * lead, goal = { x: p.x + p.vx * soon, y: p.y + p.vy * soon };
  const way = Math.abs(p.x - b.x) < 55 || Math.abs(p.y - b.y) < 55 || far < 150 ? goal : nextWaypoint(b, p);
  return Math.atan2(way.y - b.y, way.x - b.x);
}

export function chase(weights, b, p, cars, partners) {
  const cos = Math.cos(b.angle), sin = Math.sin(b.angle), far = Math.hypot(p.x - b.x, p.y - b.y), off = wrap(aimAt(b, p, 1) - b.angle);
  const rvx = (p.vx - b.vx) / 500, rvy = (p.vy - b.vy) / 500;
  let partner = 0; // how close the nearest other patrol is, and on which side
  for (const o of partners) {
    if (o === b) continue;
    const dx = o.x - b.x, dy = o.y - b.y, near = 1 - Math.hypot(dx, dy) / 200;
    if (near > Math.abs(partner)) partner = near * (-dx * sin + dy * cos < 0 ? -1 : 1);
  }
  const out = forward(weights, [Math.sin(off), Math.cos(off), b.speed / 500, Math.min(1, far / 700), rvx * cos + rvy * sin, -rvx * sin + rvy * cos, partner, ...threats(b, cars)], HIDDEN, OUT);
  // With all weights at zero this is the hand-written chase that the network has to beat.
  const heading = aimAt(b, p, 1 + 2 * out[2]) + out[0], turn = Math.abs(wrap(heading - b.angle));
  const brake = out[1] < -0.5;
  return {
    steer: 0, heading, throttle: (turn > 1.3 && b.speed > 140) || brake ? -1 : 1, boost: far > 520 && turn < 0.2,
    mind: { heading, far, lead: 1 + 2 * out[2], swerve: out[0], brake }, // what the network decided, for the AI view
  };
}
