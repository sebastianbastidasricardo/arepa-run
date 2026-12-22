import { DIRS } from './traffic.js';
import { nextWaypoint } from './route.js';

// A small neural network: 10 inputs, 8 hidden units, 3 outputs. tools/train.js evolves its weights.
// The route planner says where to go. The network decides how to swerve, brake and boost on the way.
const IN = 10, HIDDEN = 8, OUT = 3, AHEAD = [0.15, 0.4, 0.75], SIGHT = 520;
export const WEIGHT_COUNT = (IN + 1) * HIDDEN + (HIDDEN + 1) * OUT;

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function sense(p, target, cars) {
  const way = nextWaypoint(p, target);
  const aim = Math.atan2(way.y - p.y, way.x - p.x), off = wrap(aim - p.angle);
  const cos = Math.cos(p.angle), sin = Math.sin(p.angle), threat = [0, 0, 0], side = [0, 0, 0];
  for (const c of cars) {
    const dx = c.x - p.x, dy = c.y - p.y;
    if (Math.abs(dx) > SIGHT || Math.abs(dy) > SIGHT) continue;
    const [ux, uy] = DIRS[c.dir], vx = ux * c.speed - p.vx, vy = uy * c.speed - p.vy;
    AHEAD.forEach((t, i) => { // where will this car be, seen from the rider, t seconds from now?
      const x = dx + vx * t, y = dy + vy * t, near = 1 - Math.hypot(x, y) / 90;
      if (near > threat[i]) { threat[i] = near; side[i] = near * Math.sign(-x * sin + y * cos); }
    });
  }
  return { aim, inputs: [Math.sin(off), Math.cos(off), p.speed / 500, p.boost, ...threat, ...side] };
}

export function think(weights, p, target, cars) {
  const { aim, inputs } = sense(p, target, cars), hidden = [], out = [];
  let k = 0;
  for (let h = 0; h < HIDDEN; h++) { let s = weights[k++]; for (let i = 0; i < IN; i++) s += weights[k++] * inputs[i]; hidden.push(Math.tanh(s)); }
  for (let o = 0; o < OUT; o++) { let s = weights[k++]; for (let h = 0; h < HIDDEN; h++) s += weights[k++] * hidden[h]; out.push(Math.tanh(s)); }
  const off = Math.acos(Math.max(-1, Math.min(1, inputs[1])));
  // With all weights at zero this is a plain route follower, so training starts from something that drives.
  return {
    steer: 0, heading: aim + out[0],
    throttle: (off > 1.2 && p.speed > 150) || out[1] < -0.5 ? -1 : 1,
    boost: off < 0.3 && out[2] > 0,
  };
}
