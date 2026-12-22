import { BLOCKS, CELL, POLICE, ROAD } from './config.js';
import { createPlayer, updatePlayer } from './player.js';
import { nextWaypoint } from './route.js';
import { baseStats } from './upgrades.js';
import { gapTo } from './traffic.js';

// Patrols that chase the player. Heat grows with time and crashes, and each full point is one star.
export function createPolice(rng, city) {
  const po = { cops: [], heat: 0, hidden: 0, get stars() { return Math.min(5, Math.floor(po.heat)); } };
  let nextId = 1, wait = 0;

  function spawn(p) {
    let x, y, tries = 0;
    do {
      x = rng.int(BLOCKS + 1) * CELL + ROAD / 2; y = rng.int(BLOCKS + 1) * CELL + ROAD / 2;
    } while (++tries < 80 && (Math.hypot(x - p.x, y - p.y) < 700 || Math.hypot(x - p.x, y - p.y) > 1300));
    const body = createPlayer(x, y);
    body.angle = Math.atan2(p.y - y, p.x - x);
    po.cops.push({ id: nextId++, body, stun: 0, hp: 2, stats: { ...baseStats(), accel: POLICE.accel + po.stars * POLICE.accelPerStar, drain: 0 } });
  }

  function aimAt(b, p) {
    const soon = Math.min(0.5, Math.hypot(p.x - b.x, p.y - b.y) / 700), goal = { x: p.x + p.vx * soon, y: p.y + p.vy * soon };
    const sameStreet = Math.abs(p.x - b.x) < 55 || Math.abs(p.y - b.y) < 55 || Math.hypot(p.x - b.x, p.y - b.y) < 150;
    return sameStreet ? goal : nextWaypoint(b, p);
  }

  po.cool = (amount) => { po.heat = Math.max(0, po.heat - amount); po.hidden = 4; };
  po.warm = (amount) => { po.heat = Math.min(5.9, po.heat + amount); };
  po.remove = (cop) => { po.cops = po.cops.filter((c) => c !== cop); wait = POLICE.respawn; };

  // onRam(cop) runs when a patrol touches the player, onWreck(cop) when traffic destroys one.
  po.update = (dt, p, cars, wet, { onRam, onWreck }) => {
    po.warm(dt / POLICE.secondsPerStar); po.hidden = Math.max(0, po.hidden - dt); wait -= dt;
    if (po.cops.length < POLICE.count[po.stars] && wait <= 0) { spawn(p); wait = 1.2; }
    for (const cop of [...po.cops]) {
      const b = cop.body, far = Math.hypot(p.x - b.x, p.y - b.y);
      if (far > 1900 || (po.cops.length > POLICE.count[po.stars] && far > 800)) { po.cops = po.cops.filter((c) => c !== cop); continue; }
      cop.stun = Math.max(0, cop.stun - dt);
      const way = aimAt(b, p), heading = Math.atan2(way.y - b.y, way.x - b.x);
      const off = Math.abs(Math.atan2(Math.sin(heading - b.angle), Math.cos(heading - b.angle)));
      const lost = po.hidden > 0 || cop.stun > 0;
      b.boost = 1;
      updatePlayer(b, { steer: 0, heading: lost ? null : heading, throttle: lost ? 0 : off > 1.3 && b.speed > 140 ? -1 : 1, boost: far > 520 && off < 0.2 }, city, dt, cop.stats, wet);
      for (const o of po.cops) if (o.id < cop.id) {
        const dx = b.x - o.body.x, dy = b.y - o.body.y, d = Math.hypot(dx, dy) || 1;
        if (d < 40) { b.x += (dx / d) * (40 - d) * 0.5; b.y += (dy / d) * (40 - d) * 0.5; }
      }
      const car = b.safe === 0 && cars.find((k) => gapTo(k, b.x, b.y) < 13);
      if (car) {
        const d = Math.hypot(b.x - car.x, b.y - car.y) || 1, hard = b.speed > 230;
        b.vx = ((b.x - car.x) / d) * 200; b.vy = ((b.y - car.y) / d) * 200; b.safe = 0.8; cop.stun = 0.7;
        if (hard && --cop.hp <= 0) { onWreck(cop); continue; }
      }
      if (Math.hypot(p.x - b.x, p.y - b.y) < 27) onRam(cop);
    }
  };
  return po;
}
