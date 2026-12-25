// Evolves the networks by letting them drive in the real game.
// Run: node tools/train.js rival [seconds]   or   node tools/train.js police [seconds]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
import { createGame } from '../src/game.js';
import { WEIGHT_COUNT, think } from '../src/brain.js';
import { WEIGHTS } from '../src/brain-weights.js';
import { COP_WEIGHT_COUNT } from '../src/cop-brain.js';

const DT = 1 / 60, plain = new Array(WEIGHT_COUNT).fill(0);

// One minute of riding: each finished leg counts 1, each crash costs 0.6.
function ride(weights, seed) {
  let legs = 0, crashes = 0;
  const g = createGame(seed, (n) => { if (n === 'pickup' || n === 'deliver') legs++; if (n === 'crash') crashes++; }, { extras: false });
  for (let i = 0; i < 3600; i++) { g.time = 50; g.update(think(weights, g.player, g.order.target, g.cars), DT); }
  return { legs, crashes, fitness: legs - 0.6 * crashes };
}

// One minute of chasing a rider who cannot be wrecked: each ram counts 1, each patrol lost in traffic costs 0.5.
// Patrols (2 to 5 stars) and the rider (careful or reckless) change with the city.
function hunt(weights, seed) {
  let rams = 0, lost = 0;
  const g = createGame(seed, (n) => { if (n === 'ram') rams++; if (n === 'explosion') lost++; }, { copWeights: weights, gentle: false });
  const rider = seed % 2 ? plain : WEIGHTS, heat = 2.5 + (seed >> 1) % 4;
  for (let i = 0; i < 3600; i++) {
    g.time = 50; g.hp = 100; g.police.heat = heat; g.loot.items.length = 0; g.heli.flares.length = 0; // flares would hide what the patrols learn
    if (g.choice) g.choose(0);
    const input = think(rider, g.player, g.order.target, g.cars);
    g.update(seed % 2 ? { ...input, boost: true } : input, DT);
  }
  return { rams, lost, fitness: rams - 0.5 * lost };
}

const COURSES = {
  rival: { drive: ride, size: WEIGHT_COUNT, file: 'brain-weights.js', name: 'WEIGHTS', old: 'route follower', keys: ['legs', 'crashes'] },
  police: { drive: hunt, size: COP_WEIGHT_COUNT, file: 'cop-weights.js', name: 'COP_WEIGHTS', old: 'written chase', keys: ['rams', 'lost'] },
};

if (!isMainThread) {
  parentPort.on('message', ({ id, weights, seeds }) => parentPort.postMessage({ id, runs: seeds.map((s) => COURSES[workerData.course].drive(weights, s)) }));
} else {
  const course = process.argv[2] ?? 'rival', { size, file, name, old, keys } = COURSES[course];
  const budget = Number(process.argv[3] ?? 45) * 1000, started = Date.now();
  const workers = Array.from({ length: Math.max(1, Math.min(9, availableParallelism() - 2)) }, () => new Worker(new URL(import.meta.url), { workerData: { course } }));
  const waiting = new Map();
  workers.forEach((w) => w.on('message', ({ id, runs }) => { waiting.get(id)(runs); waiting.delete(id); }));
  let job = 0;
  const run = (weights, seeds) => new Promise((done) => { const id = job++; waiting.set(id, done); workers[id % workers.length].postMessage({ id, weights, seeds }); });
  const mean = (list, key) => list.reduce((a, r) => a + r[key], 0) / list.length;
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

  let centre = new Array(size).fill(0), sigma = 0.35, generation = 0;
  while (Date.now() - started < budget) {
    const seeds = Array.from({ length: 6 }, (_, k) => 10000 + generation * 6 + k);
    const crowd = [centre, ...Array.from({ length: 35 }, () => centre.map((w) => w + gauss() * sigma))];
    const scored = await Promise.all(crowd.map(async (w) => ({ w, f: mean(await run(w, seeds), 'fitness') })));
    scored.sort((a, b) => b.f - a.f);
    const elite = scored.slice(0, 9);
    centre = centre.map((_, i) => elite.reduce((a, e) => a + e.w[i], 0) / elite.length);
    sigma = Math.max(0.1, sigma * 0.98); generation++;
    if (generation % 5 === 0) console.log(`generation ${generation}: best ${scored[0].f.toFixed(2)}, elite ${mean(elite, 'f').toFixed(2)}`);
  }

  // The verdict uses 120 cities that training never saw.
  const exam = Array.from({ length: 120 }, (_, k) => 500 + k);
  const examine = async (w) => (await Promise.all(exam.map((s) => run(w, [s])))).flat();
  const [before, after] = await Promise.all([examine(new Array(size).fill(0)), examine(centre)]);
  const line = (r) => Object.fromEntries([...keys, 'fitness'].map((k) => [k, +mean(r, k).toFixed(2)]));
  const gain = after.map((r, i) => r.fitness - before[i].fitness), average = gain.reduce((a, v) => a + v, 0) / gain.length;
  const error = Math.sqrt(gain.reduce((a, v) => a + (v - average) ** 2, 0) / (gain.length - 1) / gain.length);
  console.table({ [old]: line(before), 'trained network': line(after) });
  console.log(`gain ${average.toFixed(2)}, standard error ${error.toFixed(2)}, ${generation} generations`);
  if (average > 0.3 && average > 2 * error) {
    const say = (r) => keys.map((k) => `${line(r)[k]} ${k}`).join(', ');
    writeFileSync(new URL(`../src/${file}`, import.meta.url),
      `// Made by tools/train.js: ${generation} generations. On 120 unseen cities, per minute:\n// ${old} ${say(before)}. Trained network ${say(after)}.\nexport const ${name} = [${centre.map((n) => n.toFixed(4)).join(', ')}];\n`);
    console.log(`Saved src/${file}`);
  } else console.log(`Not clearly better than the ${old}. Weights not saved.`);
  await Promise.all(workers.map((w) => w.terminate()));
}
