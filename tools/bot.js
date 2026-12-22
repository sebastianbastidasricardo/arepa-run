// Balance check: a plain route follower plays 20 cities. Run: npm run balance
import { createGame } from '../src/game.js';
import { think, WEIGHT_COUNT } from '../src/brain.js';

const plain = new Array(WEIGHT_COUNT).fill(0), runs = [];
for (let seed = 1; seed <= 20; seed++) {
  let crashes = 0; const g = createGame(seed, (n) => { if (n === 'crash') crashes++; });
  while (!g.over && g.clock < 600) {
    if (g.choice) g.choose(0);
    g.update({ ...think(plain, g.player, g.order.target, g.cars), boost: true }, 1 / 60);
  }
  runs.push({ seed, seconds: Math.round(g.clock), deliveries: g.deliveries, tito: g.rival.deliveries, end: g.cause, score: g.score, coins: g.coins, stars: g.police.stars, takedowns: g.takedowns, crashes, close: g.nearMisses });
}
console.table(runs);
