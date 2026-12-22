import { PLAYER, RULES } from './config.js';

export const createPlayer = (x, y) => ({ x, y, vx: 0, vy: 0, angle: 0, speed: 0, lean: 0, boost: 0.5, boosting: false, safe: 0 });

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// input: { throttle -1..1, steer -1..1, boost, heading: radians or null }
export function updatePlayer(p, input, city, dt, stats, wet = false) {
  p.safe = Math.max(0, p.safe - dt);
  let steer = input.steer;
  if (input.heading !== null) steer = Math.max(-1, Math.min(1, wrap(input.heading - p.angle) * 3));

  const cos = Math.cos(p.angle), sin = Math.sin(p.angle);
  let forward = p.vx * cos + p.vy * sin;
  let side = -p.vx * sin + p.vy * cos;

  p.boosting = input.boost && p.boost > 0 && input.throttle > 0;
  if (p.boosting) p.boost = Math.max(0, p.boost - stats.drain * dt);
  const push = (p.boosting ? PLAYER.boostAccel : PLAYER.accel) * stats.accel;
  forward += (input.throttle > 0 ? push : input.throttle < 0 ? -(forward > 0 ? push * 1.4 : PLAYER.reverse) : 0) * dt;
  forward *= Math.exp(-(city.inPark(p.x, p.y) ? PLAYER.drag + (PLAYER.grassDrag - PLAYER.drag) * stats.grass : PLAYER.drag) * dt);
  side *= Math.exp(-PLAYER.grip * stats.grip * (wet ? RULES.wetGrip : 1) * dt);
  p.skid = Math.abs(side) > 75;

  // Steering needs speed, and flips in reverse as it does on a real scooter.
  const authority = Math.min(1, Math.abs(forward) / 90) * Math.sign(forward || 1);
  p.angle = wrap(p.angle + steer * PLAYER.turn * authority * dt);
  p.lean += (steer * Math.min(1, Math.abs(forward) / 250) - p.lean) * Math.min(1, 10 * dt);

  p.vx = forward * cos - side * sin; p.vy = forward * sin + side * cos;
  p.x += p.vx * dt; p.y += p.vy * dt;

  const n = city.collide(p, PLAYER.radius);
  let impact = 0;
  if (n) {
    const into = p.vx * n.x + p.vy * n.y;
    if (into < 0) { impact = -into; p.vx -= 1.3 * into * n.x; p.vy -= 1.3 * into * n.y; }
  }
  p.speed = Math.hypot(p.vx, p.vy);
  return impact;
}
