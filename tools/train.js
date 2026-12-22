// Evolves the rival's network by letting it ride the real game. Run: npm run train [seconds]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
import { createGame } from '../src/game.js';
import { WEIGHT_COUNT, think } from '../src/brain.js';

// One minute of riding: each finished leg counts 1, each crash costs 0.6.
export function ride(weights, seed, seconds = 60) {
  let legs = 0, crashes = 0;
  const g = createGame(seed, (n) => { if (n === 'pickup' || n === 'deliver') legs++; if (n === 'crash') crashes++; }, { extras: false });
  for (let i = 0; i < seconds * 60; i++) { g.time = 50; g.update(think(weights, g.player, g.order.target, g.cars), 1 / 60); }
  return { legs, crashes, fitness: legs - 0.6 * crashes };
}

if (!isMainThread && workerData?.role === 'ride') {
  parentPort.on('message', ({ id, weights, seeds }) => parentPort.postMessage({ id, rides: seeds.map((s) => ride(weights, s)) }));
} else if (isMainThread && process.argv[1]?.endsWith('train.js')) {
  const budget = Number(process.argv[2] ?? 45) * 1000, started = Date.now();
  const workers = Array.from({ length: Math.max(1, Math.min(8, availableParallelism() - 2)) }, () => new Worker(new URL(import.meta.url), { workerData: { role: 'ride' } }));
  const waiting = new Map();
  workers.forEach((w) => w.on('message', ({ id, rides }) => { waiting.get(id)(rides); waiting.delete(id); }));
  let job = 0;
  const run = (weights, seeds) => new Promise((done) => { const id = job++; waiting.set(id, done); workers[id % workers.length].postMessage({ id, weights, seeds }); });
  const mean = (list, key) => list.reduce((a, r) => a + r[key], 0) / list.length;
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

  let centre = new Array(WEIGHT_COUNT).fill(0), sigma = 0.35, generation = 0;
  while (Date.now() - started < budget) {
    const seeds = Array.from({ length: 6 }, (_, k) => 10000 + generation * 6 + k);
    const crowd = [centre, ...Array.from({ length: 47 }, () => centre.map((w) => w + gauss() * sigma))];
    const scored = await Promise.all(crowd.map(async (w) => ({ w, f: mean(await run(w, seeds), 'fitness') })));
    scored.sort((a, b) => b.f - a.f);
    const elite = scored.slice(0, 12);
    centre = centre.map((_, i) => elite.reduce((a, e) => a + e.w[i], 0) / elite.length);
    sigma = Math.max(0.1, sigma * 0.98); generation++;
    if (generation % 5 === 0) console.log(`generation ${generation}: best ${scored[0].f.toFixed(2)}, elite ${mean(elite, 'f').toFixed(2)}`);
  }

  // The verdict uses 60 cities that training never saw.
  const exam = Array.from({ length: 60 }, (_, k) => 500 + k);
  const examine = async (w) => (await Promise.all(exam.map((s) => run(w, [s])))).flat();
  const [before, after] = await Promise.all([examine(new Array(WEIGHT_COUNT).fill(0)), examine(centre)]);
  const line = (r) => ({ legs: +mean(r, 'legs').toFixed(2), crashes: +mean(r, 'crashes').toFixed(2), fitness: +mean(r, 'fitness').toFixed(2) });
  console.table({ 'route follower': line(before), 'trained network': line(after) });
  if (mean(after, 'fitness') > mean(before, 'fitness') + 0.3) {
    const a = line(after), b = line(before);
    writeFileSync(new URL('../src/brain-weights.js', import.meta.url),
      `// Made by tools/train.js: ${generation} generations. On 60 unseen cities, per minute:\n// route follower ${b.legs} legs, ${b.crashes} crashes. Trained network ${a.legs} legs, ${a.crashes} crashes.\nexport const WEIGHTS = [${centre.map((n) => n.toFixed(4)).join(', ')}];\n`);
    console.log('Saved src/brain-weights.js');
  } else console.log('Not better than the route follower. Weights not saved.');
  await Promise.all(workers.map((w) => w.terminate()));
}
