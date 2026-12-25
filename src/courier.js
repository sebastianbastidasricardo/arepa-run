import { GENTLE, PLAYER, RULES } from './config.js';
import { createPlayer } from './player.js';
import { gapTo } from './traffic.js';
import { KITCHENS, ORDERS } from './story.js';

// One rider with a job. The player and the rival follow the same delivery and crash rules.
export function createCourier(rng, city, x, y, stats, gentle = false) {
  const c = { body: createPlayer(x, y), stats, order: null, deliveries: 0 };

  // The first orders of a gentle start are close by.
  const stop = (from, far, near) => (gentle && c.deliveries < GENTLE.orders ? city.randomStop(rng, from, near, GENTLE.spread) : city.randomStop(rng, from, far));

  function newOrder() {
    const [customer, line] = rng.pick(ORDERS);
    c.order = { phase: 'pickup', kitchen: rng.pick(KITCHENS), customer, line, distance: 0, target: stop(c.body, 380, GENTLE.pickup) };
  }

  // Returns 'pickup', or the finished order, or null.
  c.arrive = () => {
    const o = c.order;
    if (Math.hypot(c.body.x - o.target.x, c.body.y - o.target.y) >= RULES.reach) return null;
    if (o.phase === 'deliver') { c.deliveries++; newOrder(); return o; }
    const from = o.target;
    o.phase = 'deliver'; o.target = stop(from, 620, GENTLE.deliver);
    o.distance = Math.abs(o.target.x - from.x) + Math.abs(o.target.y - from.y);
    return 'pickup';
  };

  // Returns the car that was hit, or null.
  c.crash = (cars) => {
    const p = c.body;
    if (p.safe > 0) return null;
    const car = cars.find((k) => gapTo(k, p.x, p.y) < PLAYER.radius);
    if (!car) return null;
    const d = Math.hypot(p.x - car.x, p.y - car.y) || 1;
    p.vx = ((p.x - car.x) / d) * 240; p.vy = ((p.y - car.y) / d) * 240; p.safe = RULES.crashSafe;
    return car;
  };

  newOrder();
  return c;
}
