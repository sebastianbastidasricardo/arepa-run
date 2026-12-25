// Balance check: two riders play the same cities. Run: npm run balance
// "Route follower" has perfect reflexes and never dodges. "Casual" rides more like a person on a keyboard.
import { createGame } from '../src/game.js';
import { think, WEIGHT_COUNT, wrap } from '../src/brain.js';
import { nextWaypoint } from '../src/route.js';
import { VEHICLES } from '../src/garage.js';

const CITIES = 40, DT = 1 / 60, plain = new Array(WEIGHT_COUNT).fill(0);

const follower = () => (g) => ({ ...think(plain, g.player, g.order.target, g.cars), boost: true });

// Keys are fully pressed or not, change every 0.15 s, cars are seen 0.3 s late, and every new order costs a second of looking around.
function casual() {
  const seen = []; let keys = null, tick = 0, order = null, look = 0;
  return (g) => {
    const p = g.player, target = g.order.target;
    seen.push(g.cars.map((c) => ({ x: c.x, y: c.y }))); if (seen.length > 18) seen.shift();
    if (target !== order) { order = target; look = 60; }
    look--;
    if (tick++ % 9 && keys) return keys;
    const w = nextWaypoint(p, target), cos = Math.cos(p.angle), sin = Math.sin(p.angle);
    let aim = Math.atan2(w.y - p.y, w.x - p.x), danger = false;
    for (const c of seen[0]) {
      const dx = c.x - p.x, dy = c.y - p.y, ahead = dx * cos + dy * sin, side = -dx * sin + dy * cos;
      if (ahead > 0 && ahead < 200 && Math.abs(side) < 40) { aim += side > 0 ? -0.4 : 0.4; danger = ahead < 110; break; }
    }
    const off = wrap(aim - p.angle), slow = (danger || Math.abs(off) > 0.9 || look > 0) && p.speed > 150;
    keys = { throttle: slow ? -1 : 1, steer: Math.abs(off) < 0.22 ? 0 : Math.sign(off), boost: !slow && Math.abs(off) < 0.22 && p.boost > 0.3, heading: null };
    return keys;
  };
}

function play(rider, vehicle, seed) {
  const saw = new Set(), g = createGame(seed, (name) => saw.add(name), { vehicle }), ride = rider();
  while (!g.over && g.clock < 600) { if (g.choice) g.choose(0); g.update(ride(g), DT); }
  return { g, saw };
}

const table = {};
const report = (name, rider, vehicle) => {
  const runs = Array.from({ length: CITIES }, (_, k) => play(rider, vehicle, k + 1));
  const mean = (f) => +(runs.reduce((a, r) => a + f(r.g), 0) / CITIES).toFixed(1), share = (f) => `${Math.round((100 * runs.filter(f).length) / CITIES)}%`;
  table[name] = { seconds: mean((g) => g.clock), you: mean((g) => g.deliveries), tito: mean((g) => g.rival.deliveries), wins: share((r) => r.g.deliveries > r.g.rival.deliveries), none: share((r) => !r.g.deliveries), upgrade: share((r) => r.saw.has('upgrade')), rain: share((r) => r.saw.has('rain')), helicopter: share((r) => r.saw.has('heli')), wrecked: share((r) => r.g.cause === 'wreck'), score: Math.round(mean((g) => g.score)), coins: mean((g) => g.coins) };
};
report('Casual, Scooter', casual, VEHICLES[0]);
if (process.argv[2] !== 'casual') for (const v of VEHICLES) report(`Route follower, ${v.name}`, follower, v);
console.table(table);
