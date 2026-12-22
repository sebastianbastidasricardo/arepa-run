// Balance check: a plain route follower that never dodges plays 20 cities with every vehicle. Run: npm run balance
import { createGame } from '../src/game.js';
import { think, WEIGHT_COUNT } from '../src/brain.js';
import { VEHICLES } from '../src/garage.js';

const plain = new Array(WEIGHT_COUNT).fill(0), CITIES = 20, table = {};
for (const vehicle of VEHICLES) {
  const runs = [];
  for (let seed = 1; seed <= CITIES; seed++) {
    const g = createGame(seed, () => {}, { vehicle });
    while (!g.over && g.clock < 600) {
      if (g.choice) g.choose(0);
      g.update({ ...think(plain, g.player, g.order.target, g.cars), boost: true }, 1 / 60);
    }
    runs.push(g);
  }
  const mean = (f) => +(runs.reduce((a, g) => a + f(g), 0) / CITIES).toFixed(1), clocks = runs.map((g) => Math.round(g.clock));
  table[vehicle.name] = { seconds: mean((g) => g.clock), shortest: Math.min(...clocks), longest: Math.max(...clocks), deliveries: mean((g) => g.deliveries), tito: mean((g) => g.rival.deliveries), score: Math.round(mean((g) => g.score)), coins: mean((g) => g.coins), stars: mean((g) => g.police.stars), takedowns: mean((g) => g.takedowns), missions: mean((g) => g.missions.done), wrecked: runs.filter((g) => g.cause === 'wreck').length };
}
console.table(table);
