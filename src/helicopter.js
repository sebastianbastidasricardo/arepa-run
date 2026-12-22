import { HELI } from './config.js';

// Arrives with the fourth star. Its light follows the player with some delay. A player who stays in the light
// gets a flare dropped on the place they are heading to, and that flare also wrecks patrols and cars.
export function createHelicopter() {
  const h = { on: false, x: 0, y: 0, vx: 0, vy: 0, angle: 0, light: { x: 0, y: 0 }, locked: 0, flares: [] };
  const follow = (from, to, most) => { const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, most / d); from.x += dx * k; from.y += dy * k; };

  h.update = (dt, p, stars, hidden, { onArrive, onFlare }) => {
    for (const f of [...h.flares]) if ((f.left -= dt) <= 0) { h.flares.splice(h.flares.indexOf(f), 1); onFlare(f); }
    if (!h.on) {
      if (stars < HELI.fromStars || hidden) return;
      h.on = true; h.x = p.x - 900; h.y = p.y - 500; h.light = { x: h.x, y: h.y }; h.locked = 0; onArrive();
    }
    const leaving = stars < HELI.fromStars, goal = leaving ? { x: h.x - 900, y: h.y - 900 } : { x: p.x - 70, y: p.y - 120 };
    h.vx += ((goal.x - h.x) * 1.6 - h.vx * 1.9) * dt; h.vy += ((goal.y - h.y) * 1.6 - h.vy * 1.9) * dt;
    const speed = Math.hypot(h.vx, h.vy); if (speed > HELI.speed) { h.vx *= HELI.speed / speed; h.vy *= HELI.speed / speed; }
    h.x += h.vx * dt; h.y += h.vy * dt;
    if (speed > 30) { const turn = Math.atan2(h.vy, h.vx) - h.angle; h.angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 3); }
    if (leaving && Math.hypot(h.x - p.x, h.y - p.y) > 1100) { h.on = false; return; }

    // Smoke hides the player, and then the light searches in circles.
    const lost = hidden || leaving, a = h.x * 0.01 + h.y * 0.013;
    follow(h.light, lost ? { x: h.x + Math.cos(a) * 220, y: h.y + Math.sin(a) * 220 } : p, HELI.lightSpeed * dt);
    const inside = !lost && Math.hypot(h.light.x - p.x, h.light.y - p.y) < HELI.lightRadius;
    h.locked = Math.max(0, Math.min(HELI.lockTime, h.locked + (inside ? dt : -dt * 1.5)));
    if (h.locked >= HELI.lockTime) { h.locked = 0; h.flares.push({ x: p.x + p.vx * HELI.fuse * 0.75, y: p.y + p.vy * HELI.fuse * 0.75, left: HELI.fuse }); }
  };
  return h;
}
