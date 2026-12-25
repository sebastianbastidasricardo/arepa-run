import { BLOCKS, CELL, ROAD, SIDEWALK, SIZE } from './config.js';
import { ZONES, zoneOf } from './zones.js';

const PAINT = ['#c8553d', '#e09f3e', '#3d7ea6', '#7a5c99', '#4f8a5b', '#b56576', '#d9a08b', '#5b6fa8'];

// Builds a grid of blocks. A block is a park (rideable) or holds one to four buildings (solid).
export function buildCity(rng) {
  const blocks = [];
  for (let j = 0; j < BLOCKS; j++) for (let i = 0; i < BLOCKS; i++) {
    const x = i * CELL + ROAD, y = j * CELL + ROAD, size = CELL - ROAD;
    const park = rng.next() < 0.16;
    const zone = zoneOf(i, j), look = ZONES[zone];
    const block = { i, j, zone, x, y, size, park, buildings: [], trees: [] };
    if (park) {
      for (let k = 0; k < 7; k++) block.trees.push({ x: x + rng.range(25, size - 25), y: y + rng.range(25, size - 25), r: rng.range(13, 22) });
    } else {
      const cols = 1 + rng.int(2), rows = 1 + rng.int(2), inner = size - SIDEWALK * 2;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        block.buildings.push({
          x: x + SIDEWALK + (c * inner) / cols, y: y + SIDEWALK + (r * inner) / rows, w: inner / cols, h: inner / rows,
          height: rng.range(0.1, 0.34), color: rng.pick(PAINT), tank: rng.next() < 0.5, lights: rng.int(1 << 16),
        });
      }
    }
    // Landscape choices reuse numbers already rolled, so a seed keeps its streets and orders.
    for (const b of block.buildings) { b.kind = look.solids[b.lights % look.solids.length]; if (look.paint) b.color = look.paint[(b.lights >> 4) % look.paint.length]; b.roof = look.roof ?? b.color; b.sign = zone === 'town' || zone === 'coast'; }
    blocks.push(block);
  }

  const blockAt = (x, y) => {
    const i = Math.floor(x / CELL), j = Math.floor(y / CELL);
    if (i < 0 || j < 0 || i >= BLOCKS || j >= BLOCKS) return null;
    return x - i * CELL >= ROAD && y - j * CELL >= ROAD ? blocks[j * BLOCKS + i] : null;
  };

  return {
    blocks,
    inPark: (x, y) => blockAt(x, y)?.park ?? false,
    onRoad: (x, y) => x >= 0 && y >= 0 && x <= SIZE && y <= SIZE && !blockAt(x, y),

    // Pushes a circle out of the solid part of nearby blocks. Returns the surface normal, or null.
    collide(body, radius) {
      let hit = null;
      const ci = Math.floor(body.x / CELL), cj = Math.floor(body.y / CELL);
      for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
        const b = i >= 0 && j >= 0 && i < BLOCKS && j < BLOCKS ? blocks[j * BLOCKS + i] : null;
        if (!b || b.park) continue;
        const x0 = b.x + SIDEWALK, y0 = b.y + SIDEWALK, x1 = b.x + b.size - SIDEWALK, y1 = b.y + b.size - SIDEWALK;
        const nx = Math.min(Math.max(body.x, x0), x1), ny = Math.min(Math.max(body.y, y0), y1);
        let dx = body.x - nx, dy = body.y - ny, d = Math.hypot(dx, dy);
        if (d >= radius) continue;
        if (d === 0) { // centre is inside: leave through the closest side
          const sides = [[body.x - x0, -1, 0], [x1 - body.x, 1, 0], [body.y - y0, 0, -1], [y1 - body.y, 0, 1]].sort((p, q) => p[0] - q[0]);
          const [depth, sx, sy] = sides[0];
          body.x += sx * (depth + radius); body.y += sy * (depth + radius); hit = { x: sx, y: sy };
        } else {
          dx /= d; dy /= d; body.x += dx * (radius - d); body.y += dy * (radius - d); hit = { x: dx, y: dy };
        }
      }
      const cx = Math.min(Math.max(body.x, radius), SIZE - radius), cy = Math.min(Math.max(body.y, radius), SIZE - radius);
      if (cx !== body.x || cy !== body.y) { hit = { x: Math.sign(cx - body.x), y: cx !== body.x ? 0 : Math.sign(cy - body.y) }; body.x = cx; body.y = cy; }
      return hit;
    },

    // A stop beside a building, on the street, between minDistance and minDistance + spread from a point.
    randomStop(random, from, minDistance, spread = 1100) {
      let best = null;
      for (let tries = 0; tries < 60; tries++) {
        const b = random.pick(blocks), side = random.int(4), mid = b.size / 2, out = 14;
        const stop = [
          { x: b.x + mid, y: b.y - out }, { x: b.x + mid, y: b.y + b.size + out },
          { x: b.x - out, y: b.y + mid }, { x: b.x + b.size + out, y: b.y + mid },
        ][side];
        const d = Math.abs(stop.x - from.x) + Math.abs(stop.y - from.y);
        if (d >= minDistance && d <= minDistance + spread) return stop;
        if (!best || d > best.d) best = { ...stop, d };
      }
      return { x: best.x, y: best.y };
    },
  };
}
