import { CELL, ROAD } from './config.js';
const mid = (v) => Math.round((v - ROAD / 2) / CELL) * CELL + ROAD / 2;

// Next point to steer at when following streets towards a stop.
export function nextWaypoint(p, t) {
  const vertical = Math.abs(t.x - mid(t.x)) < ROAD / 2, rx = mid(t.x), ry = mid(t.y);
  if (vertical) {
    if (Math.abs(p.x - rx) < 45) return t;
    return Math.abs(p.y - mid(p.y)) < 35 ? { x: rx, y: mid(p.y) } : { x: p.x, y: mid(p.y) };
  }
  if (Math.abs(p.y - ry) < 45) return t;
  return Math.abs(p.x - mid(p.x)) < 35 ? { x: mid(p.x), y: ry } : { x: mid(p.x), y: p.y };
}
