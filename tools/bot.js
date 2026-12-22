// Balance check: a simple bot plays many seeds. Run: node tools/bot.js
import { createGame } from '../src/game.js';
import { CELL, ROAD } from '../src/config.js';
const mid = (v) => Math.round((v - ROAD / 2) / CELL) * CELL + ROAD / 2;

function aim(p, t) {
  const vertical = Math.abs(t.x - mid(t.x)) < ROAD / 2, rx = mid(t.x), ry = mid(t.y);
  if (vertical) {
    if (Math.abs(p.x - rx) < 45) return t;
    return Math.abs(p.y - mid(p.y)) < 35 ? { x: rx, y: mid(p.y) } : { x: p.x, y: mid(p.y) };
  }
  if (Math.abs(p.y - ry) < 45) return t;
  return Math.abs(p.x - mid(p.x)) < 35 ? { x: mid(p.x), y: ry } : { x: mid(p.x), y: p.y };
}

const runs = [];
for (let seed = 1; seed <= 20; seed++) {
  let crashes = 0; const g = createGame(seed, (n) => { if (n === 'crash') crashes++; });
  while (!g.over && g.clock < 1200) {
    const p = g.player, a = aim(p, g.order.target), heading = Math.atan2(a.y - p.y, a.x - p.x);
    const off = Math.abs(Math.atan2(Math.sin(heading - p.angle), Math.cos(heading - p.angle)));
    g.update({ throttle: off > 1.2 && p.speed > 150 ? -1 : 1, steer: 0, boost: off < 0.15, heading }, 1 / 60);
  }
  runs.push({ seed, seconds: Math.round(g.clock), deliveries: g.deliveries, score: g.score, crashes, close: g.nearMisses });
}
console.table(runs);
