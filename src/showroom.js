import { createGame } from './game.js';

// A quiet crossing where the garage shows its vehicles. It is a normal game that never advances.
export function createShowroom() {
  const g = createGame(31, () => {}, { extras: true }), p = g.player;
  g.cars.length = g.loot.coins.length = g.loot.items.length = 0;
  Object.assign(g.rival.body, { x: -4000, y: -4000 }); Object.assign(g.order, { phase: 'pickup', target: { x: -4000, y: -4000 } });
  g.clock = 18; p.angle = 0.5;
  return { game: g, turn(dt) { p.angle += dt * 0.55; } };
}
