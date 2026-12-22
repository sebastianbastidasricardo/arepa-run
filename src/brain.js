import { DIRS } from './traffic.js';
import { nextWaypoint } from './route.js';

// The network that steers the rival. tools/train.js evolves its weights.
// The route planner says where to go. The network decides how to swerve, brake and boost on the way.
const IN = 10, HIDDEN = 8, OUT = 3, AHEAD = [0.15, 0.4, 0.75], SIGHT = 520;
export const countWeights = (inputs, hidden, outputs) => (inputs + 1) * hidden + (hidden + 1) * outputs;
export const WEIGHT_COUNT = countWeights(IN, HIDDEN, OUT);

export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// One hidden layer. Every value, hidden or output, stays between -1 and 1.
export function forward(weights, inputs, hiddenUnits, outputs) {
  const hidden = [], out = [];
  let k = 0;
  for (let h = 0; h < hiddenUnits; h++) { let s = weights[k++]; for (const v of inputs) s += weights[k++] * v; hidden.push(Math.tanh(s)); }
  for (let o = 0; o < outputs; o++) { let s = weights[k++]; for (const v of hidden) s += weights[k++] * v; out.push(Math.tanh(s)); }
  return out;
}

// Where will the most dangerous car be at each moment ahead, seen from this driver? Three sizes, then three sides.
export function threats(p, cars) {
  const cos = Math.cos(p.angle), sin = Math.sin(p.angle), threat = [0, 0, 0], side = [0, 0, 0];
  for (const c of cars) {
    const dx = c.x - p.x, dy = c.y - p.y;
    if (Math.abs(dx) > SIGHT || Math.abs(dy) > SIGHT) continue;
    const [ux, uy] = DIRS[c.dir], vx = ux * c.speed - p.vx, vy = uy * c.speed - p.vy;
    AHEAD.forEach((t, i) => {
      const x = dx + vx * t, y = dy + vy * t, near = 1 - Math.hypot(x, y) / 90;
      if (near > threat[i]) { threat[i] = near; side[i] = near * Math.sign(-x * sin + y * cos); }
    });
  }
  return [...threat, ...side];
}

export function think(weights, p, target, cars) {
  const way = nextWaypoint(p, target), aim = Math.atan2(way.y - p.y, way.x - p.x), off = wrap(aim - p.angle);
  const out = forward(weights, [Math.sin(off), Math.cos(off), p.speed / 500, p.boost, ...threats(p, cars)], HIDDEN, OUT);
  // With all weights at zero this is a plain route follower, so training starts from something that drives.
  return {
    steer: 0, heading: aim + out[0],
    throttle: (Math.abs(off) > 1.2 && p.speed > 150) || out[1] < -0.5 ? -1 : 1,
    boost: Math.abs(off) < 0.3 && out[2] > 0,
  };
}
