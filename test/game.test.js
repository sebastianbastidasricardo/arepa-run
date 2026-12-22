import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/game.js';
import { makeRng } from '../src/rng.js';
import { buildCity } from '../src/city.js';
import { spawnCar, updateTraffic } from '../src/traffic.js';
import { PLAYER, RULES, SIZE, timeBonus } from '../src/config.js';

const DT = 1 / 60;
const idle = { throttle: 0, steer: 0, boost: false, heading: null };

test('the same seed gives the same city and orders', () => {
  const a = createGame(7), b = createGame(7);
  assert.deepEqual(a.city.blocks, b.city.blocks);
  assert.deepEqual(a.order, b.order);
});

test('cars stay on the streets and keep moving for three minutes', () => {
  const rng = makeRng(3), city = buildCity(rng), cars = Array.from({ length: 66 }, (_, id) => spawnCar(rng, id));
  const travelled = cars.map(() => 0);
  for (let i = 0; i < 180 * 60; i++) {
    updateTraffic(cars, rng, DT);
    cars.forEach((c, k) => { travelled[k] += c.speed * DT; assert.ok(city.onRoad(c.x, c.y), `car ${k} left the road`); });
  }
  assert.ok(Math.min(...travelled) > 2000, `slowest car moved ${Math.min(...travelled)}`);
});

test('every stop is on a street and reachable', () => {
  const rng = makeRng(11), city = buildCity(rng);
  for (let i = 0; i < 500; i++) {
    const s = city.randomStop(rng, { x: rng.range(0, SIZE), y: rng.range(0, SIZE) }, 620), before = { ...s };
    assert.ok(city.onRoad(s.x, s.y));
    city.collide(s, PLAYER.radius);
    assert.deepEqual(s, before);
  }
});

test('the rider can never end up inside a building or outside the map', () => {
  const rng = makeRng(5), g = createGame(5);
  for (let i = 0; i < 60 * 120; i++) {
    g.time = 50;
    g.update({ throttle: rng.next() < 0.9 ? 1 : -1, steer: rng.range(-1, 1), boost: rng.next() < 0.5, heading: null }, DT);
    const p = g.player, x = p.x, y = p.y;
    assert.ok(Number.isFinite(x) && x >= 0 && y >= 0 && x <= SIZE && y <= SIZE);
    g.city.collide(p, PLAYER.radius - 0.01);
    assert.ok(Math.hypot(p.x - x, p.y - y) < 0.01);
  }
});

test('pickup then delivery scores, adds time and starts a new order', () => {
  const events = [], g = createGame(9, (n) => events.push(n));
  g.cars.length = 0;
  const jump = () => { g.player.x = g.order.target.x; g.player.y = g.order.target.y; g.update(idle, DT); };
  jump(); assert.equal(g.order.phase, 'deliver');
  const before = g.time; jump();
  assert.deepEqual(events, ['pickup', 'deliver']);
  assert.equal(g.order.phase, 'pickup'); assert.equal(g.deliveries, 1); assert.equal(g.combo, 2);
  assert.ok(g.score > 100 && g.time > before);
});

test('a crash costs time and resets the combo, once', () => {
  const g = createGame(2); g.combo = 5; g.cars.length = 1;
  g.player.x = g.cars[0].x; g.player.y = g.cars[0].y;
  const before = g.time; g.update(idle, DT); g.update(idle, DT);
  assert.equal(g.combo, 1);
  assert.ok(Math.abs(before - g.time - RULES.crashPenalty) < 0.1);
});

test('time bonuses shrink, and an idle run ends', () => {
  assert.ok(timeBonus(1000, 12) < timeBonus(1000, 0) * 0.65);
  let over = 0; const g = createGame(1, (n) => { if (n === 'over') over++; });
  for (let i = 0; i < 60 * 60; i++) g.update(idle, DT);
  assert.ok(g.over); assert.equal(over, 1);
});

test('every third delivery stops the clock until an upgrade is chosen', () => {
  const g = createGame(4); g.cars.length = 0;
  while (!g.choice) { g.player.x = g.order.target.x; g.player.y = g.order.target.y; g.update(idle, DT); }
  assert.equal(g.deliveries, RULES.upgradeEvery);
  assert.equal(new Set(g.choice.map((u) => u.id)).size, 3);
  const time = g.time; g.update(idle, DT); assert.equal(g.time, time);
  assert.equal(g.choose(9), false); assert.equal(g.choose(1), true);
  g.update(idle, DT); assert.ok(g.time < time);
});

test('the trained rival delivers on its own and never changes your first order', () => {
  let total = 0;
  for (const seed of [1, 2, 3, 4]) {
    const g = createGame(seed), first = structuredClone(g.order);
    for (let i = 0; i < 60 * 60; i++) { g.time = 50; g.update(idle, DT); }
    assert.deepEqual(g.order, first);
    total += g.rival.deliveries;
  }
  assert.ok(total >= 12, `only ${total} deliveries in four minutes`);
});

test('rain starts after the first orders, lowers grip and stops again', () => {
  const seen = [], g = createGame(6, (n, d) => { if (n === 'rain') seen.push(d); }); g.cars.length = 0;
  while (g.deliveries < RULES.rainFrom) { if (g.choice) g.choose(0); g.player.x = g.order.target.x; g.player.y = g.order.target.y; g.update(idle, DT); }
  for (let i = 0; i < 60 * 45; i++) { g.time = 50; g.update(idle, DT); }
  assert.deepEqual(seen.slice(0, 3), [true, false, true]);
});
