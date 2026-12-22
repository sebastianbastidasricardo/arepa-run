import { BLOCKS, CELL, LOOT, ROAD } from './config.js';

export const POWERS = {
  chili: { name: 'Super chili', text: 'Smash through everything!', seconds: 6, color: '#ff4b2b' },
  coffee: { name: 'Black coffee', text: 'The city slows down', seconds: 6, color: '#c98f5a' },
  magnet: { name: 'Coin magnet', text: 'Coins come to you', seconds: 10, color: '#ff6fb5' },
  smoke: { name: 'Kitchen smoke', text: 'The police lost you', seconds: 0, color: '#b9c4e6' },
  life: { name: 'Spare engine', text: 'One extra life', seconds: 0, color: '#ff5d8f' },
  wrench: { name: 'Toolbox', text: 'Scooter repaired', seconds: 0, color: '#5ef0b0' },
};

const COMMON = Object.keys(POWERS).filter((k) => k !== 'life');

// Coins lie in rows along the lanes. Power-ups appear near the player and expire.
export function createLoot(rng) {
  const rows = [], loot = { coins: [], items: [] };
  let nextItem = LOOT.itemEvery * 0.5;

  function layRow(row) {
    const road = rng.int(BLOCKS + 1) * CELL + ROAD * rng.pick([0.27, 0.5, 0.73]), start = rng.int(BLOCKS) * CELL + ROAD + 22, flat = rng.next() < 0.5;
    row.left = LOOT.perRow;
    for (let k = 0; k < LOOT.perRow; k++) { const a = start + k * 34; loot.coins.push({ x: flat ? a : road, y: flat ? road : a, row }); }
  }
  for (let i = 0; i < LOOT.rows; i++) { const row = {}; rows.push(row); layRow(row); }

  loot.update = (dt, p, magnet, onCoin, onItem) => {
    const reach = magnet ? 210 : 30;
    for (let i = loot.coins.length - 1; i >= 0; i--) {
      const c = loot.coins[i], dx = p.x - c.x, dy = p.y - c.y;
      if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
      const d = Math.hypot(dx, dy);
      if (d < 30) { loot.coins.splice(i, 1); onCoin(c); if (--c.row.left === 0) layRow(c.row); }
      else if (d < reach) { const v = Math.min(d, 620 * dt); c.x += (dx / d) * v; c.y += (dy / d) * v; }
    }
    nextItem -= dt;
    if (nextItem <= 0 && loot.items.length < 3) {
      nextItem = LOOT.itemEvery;
      for (let tries = 0; tries < 40; tries++) {
        const cross = rng.int(BLOCKS + 1) * CELL + ROAD / 2, along = rng.int(BLOCKS) * CELL + ROAD + 102, flat = rng.next() < 0.5;
        const item = { x: flat ? along : cross, y: flat ? cross : along, kind: rng.next() < LOOT.lifeChance ? 'life' : rng.pick(COMMON), life: 20 };
        const d = Math.hypot(item.x - p.x, item.y - p.y);
        if (d > 260 && d < 760) { loot.items.push(item); break; }
      }
    }
    for (let i = loot.items.length - 1; i >= 0; i--) {
      const it = loot.items[i]; it.life -= dt;
      if (Math.hypot(p.x - it.x, p.y - it.y) < 36) { loot.items.splice(i, 1); onItem(it.kind); } else if (it.life <= 0) loot.items.splice(i, 1);
    }
  };
  return loot;
}
