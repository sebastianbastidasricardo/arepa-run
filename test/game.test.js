import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../src/game.js';
import { makeRng } from '../src/rng.js';
import { buildCity } from '../src/city.js';
import { spawnCar, updateTraffic } from '../src/traffic.js';
import { createMissions } from '../src/missions.js';
import { ZONES } from '../src/zones.js';
import { buySpare, emptyGarage, pick, ratings, VEHICLES } from '../src/garage.js';
import { chase, COP_WEIGHT_COUNT } from '../src/cop-brain.js';
import { goalShare, nextGoal, verdict } from '../src/ending.js';
import { GENTLE, PLAYER, RULES, SIZE, timeBonus } from '../src/config.js';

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
    g.time = 50; g.hp = 100; if (g.choice) g.choose(0);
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
  assert.deepEqual(events.filter((n) => n === 'pickup' || n === 'deliver'), ['pickup', 'deliver']);
  assert.equal(g.order.phase, 'pickup'); assert.equal(g.deliveries, 1); assert.equal(g.combo, 2);
  assert.ok(g.score > 100 && g.time > before);
});

test('a crash costs time and resets the combo, once', () => {
  const g = createGame(2, () => {}, { gentle: false }); g.combo = 5; g.cars.length = 1;
  g.player.x = g.cars[0].x; g.player.y = g.cars[0].y;
  const before = g.time; g.update(idle, DT); g.update(idle, DT);
  assert.equal(g.combo, 1); assert.equal(g.hp, 86);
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
    for (let i = 0; i < 60 * 60; i++) { g.time = 50; g.hp = 100; g.police.heat = 0; g.update(idle, DT); }
    assert.deepEqual(g.order, first);
    total += g.rival.deliveries;
  }
  assert.ok(total >= 12, `only ${total} deliveries in four minutes`);
});

test('rain starts after the first orders, lowers grip and stops again', () => {
  const seen = [], g = createGame(6, (n, d) => { if (n === 'rain') seen.push(d); }); g.cars.length = 0;
  while (g.deliveries < RULES.rainFrom) { if (g.choice) g.choose(0); g.player.x = g.order.target.x; g.player.y = g.order.target.y; g.update(idle, DT); }
  for (let i = 0; i < 60 * 45; i++) { g.time = 50; g.hp = 100; g.update(idle, DT); }
  assert.deepEqual(seen.slice(0, 3), [true, false, true]);
});

test('police arrive with time, chase, and can wreck a parked rider', () => {
  const g = createGame(8, () => {}, { gentle: false }); let rams = 0, most = 0; g.cars.length = 0;
  const h = createGame(8, (n) => { if (n === 'ram') rams++; }, { gentle: false }); h.cars.length = 0;
  for (let i = 0; i < 60 * 125; i++) { g.time = h.time = 50; g.hp = 100; g.heli.flares.length = 0; g.update(idle, DT); h.update(idle, DT); most = Math.max(most, g.police.cops.length); }
  assert.equal(g.police.stars, 5); assert.equal(most, 6);
  assert.ok(rams > 3); assert.equal(h.cause, 'wreck'); assert.equal(h.hp, 0);
});

test('the super chili destroys cars and patrols without hurting you', () => {
  const booms = [], g = createGame(2, (n) => { if (n === 'explosion') booms.push(n); });
  g.cars.length = 1; g.power = 'chili'; g.powerLeft = 5;
  g.player.x = g.cars[0].x; g.player.y = g.cars[0].y; const id = g.cars[0].id;
  g.update(idle, DT);
  assert.equal(booms.length, 1); assert.equal(g.hp, 100); assert.equal(g.cars[0].id, id);
  assert.ok(Math.hypot(g.cars[0].x - g.player.x, g.cars[0].y - g.player.y) > 400);
});

test('coins, repair and smoke work', () => {
  const g = createGame(3); g.cars.length = 0;
  const c = g.loot.coins[0]; g.player.x = c.x; g.player.y = c.y; g.update(idle, DT); assert.ok(g.coins >= 1);
  g.hp = 30; g.loot.items.push({ x: g.player.x, y: g.player.y, kind: 'wrench', life: 9 }); g.update(idle, DT); assert.equal(g.hp, 70);
  g.police.heat = 3; g.loot.items.push({ x: g.player.x, y: g.player.y, kind: 'smoke', life: 9 }); g.update(idle, DT); assert.ok(g.police.heat < 1.5);
});

test('the garage only sells what you can pay for', () => {
  const g = { ...emptyGarage(), coins: 100 };
  assert.equal(pick(g, 'gold'), null);
  const b = pick(g, 'mango'); assert.deepEqual(b, { coins: 40, owned: ['salsa', 'mango'], ride: 'mango', spare: 0 });
  assert.equal(pick(b, 'salsa').coins, 40);
});

test('an extra life saves you once', () => {
  let back = 0; const g = createGame(5, (n) => { if (n === 'revive') back++; }, { lives: 1 });
  const crash = () => { g.hp = 1; g.player.safe = 0; g.player.x = g.cars[0].x; g.player.y = g.cars[0].y; g.update(idle, DT); };
  crash(); assert.equal(g.over, false); assert.equal(back, 1); assert.equal(g.hp, 60); assert.equal(g.lives, 0);
  crash(); assert.equal(g.cause, 'wreck');
  assert.equal(buySpare({ ...emptyGarage(), coins: 79 }), null); assert.equal(buySpare({ ...emptyGarage(), coins: 80 }).spare, 1);
});

test('every city has all the landscapes and vehicles change the ride', () => {
  assert.equal(new Set(createGame(4).city.blocks.map((b) => b.zone)).size, Object.keys(ZONES).length);
  const [scooter, , , racer] = VEHICLES.map((vehicle) => createGame(4, () => {}, { vehicle }).stats);
  assert.ok(racer.accel > scooter.accel && racer.armor > scooter.armor);
});

test('the helicopter comes at four stars and its flare wrecks patrols too', () => {
  const heard = [], g = createGame(11, (n) => heard.push(n)); g.cars.length = 0;
  const wait = (seconds, heat) => { for (let i = 0; i < seconds * 60; i++) { g.time = 50; g.hp = 100; g.police.heat = heat; g.police.cops.length = 0; g.update(idle, DT); } };
  wait(5, 3.5); assert.equal(g.heli.on, false);
  wait(12, 4.2); assert.ok(heard.includes('heli') && heard.includes('explosion'));
  g.police.cops.push({ id: 99, body: { ...g.player, safe: 0 }, stun: 9, hp: 2, stats: g.stats });
  g.player.safe = 0; g.hp = 100; g.heli.flares.length = 0; g.heli.flares.push({ x: g.player.x, y: g.player.y, left: DT / 2 });
  const before = g.takedowns; g.update(idle, DT); assert.equal(g.takedowns, before + 1); assert.ok(g.hp < 100);
  wait(8, 2); assert.equal(g.heli.on, false);
});

test('missions count, reset after a crash and pay', () => {
  const paid = [], m = createMissions({ pick: (l) => l[paid.length + (m0++ % 2)] }, (k) => paid.push(k.text));
  assert.equal(m.now.goal, 2); m.hear('deliver'); m.hear('crash'); assert.equal(m.count, 0);
  m.hear('deliver'); assert.equal(paid.length, 0); m.hear('deliver'); assert.equal(paid.length, 1); assert.equal(m.done, 1);
  const g = createGame(3); g.cars.length = 0; const { coins, time } = g, { now } = g.missions;
  for (let i = 0; i < now.goal; i++) g.missions.hear(now.on, now.wants);
  assert.equal(g.coins, coins + 15); assert.ok(g.time > time);
});
let m0 = 0;

test('a normal game starts gently: near orders, less traffic, softer crashes', () => {
  const g = createGame(2), hard = createGame(2, () => {}, { gentle: false }), p = g.player, t = g.order.target;
  assert.ok(g.cars.length < hard.cars.length && g.time > hard.time);
  assert.ok(Math.abs(t.x - p.x) + Math.abs(t.y - p.y) <= GENTLE.pickup + GENTLE.spread);
  p.x = g.cars[0].x; p.y = g.cars[0].y; g.update(idle, DT);
  assert.ok(g.hp > 90); assert.ok(g.police.heat < 0.1);
});

test('Tito rides harder when you deliver, up to his limit', () => {
  const g = createGame(4); g.cars.length = 0; g.update(idle, DT);
  const early = g.rival.stats.accel;
  while (g.deliveries < 12) { if (g.choice) g.choose(0); g.time = 50; g.hp = 100; g.player.x = g.order.target.x; g.player.y = g.order.target.y; g.update(idle, DT); }
  g.choose(0); g.update(idle, DT);
  assert.equal(early, GENTLE.rival); assert.equal(g.rival.stats.accel, RULES.rivalAccel);
});

test('a patrol tells what its network decided', () => {
  const b = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, speed: 0 }, p = { x: 300, y: 0, vx: 0, vy: 200 };
  const { heading, mind } = chase(new Array(COP_WEIGHT_COUNT).fill(0), b, p, [], [b]);
  assert.equal(mind.heading, heading); assert.equal(mind.lead, 1); assert.equal(mind.brake, false);
  assert.ok(heading > 0, 'aims ahead of a rider who moves down');
});

test('the end screen says what comes next', () => {
  assert.deepEqual(verdict({ you: 0, tito: 3, wreck: false }).title, 'Tito wins');
  assert.equal(verdict({ you: 4, tito: 3, wreck: true }).title, 'You win!');
  assert.match(verdict({ you: 2, tito: 3, wreck: false }).lead, /2 more/);
  assert.match(nextGoal({ ...emptyGarage(), coins: 50 }), /10 more coins.*Cargo trike/);
  assert.match(nextGoal({ ...emptyGarage(), coins: 60 }), /can buy.*Cargo trike/);
  assert.equal(goalShare({ ...emptyGarage(), coins: 30 }), 0.5);
  assert.equal(nextGoal({ ...emptyGarage(), owned: VEHICLES.map((v) => v.id) }), '');
});

test('garage bars follow what each vehicle changes', () => {
  const [scooter, , buggy, racer, truck] = VEHICLES.map((v) => Object.fromEntries(ratings(v).map(([name, , value]) => [name, value])));
  assert.ok(racer.Speed > scooter.Speed && racer.Strength < scooter.Strength);
  assert.ok(truck.Strength > scooter.Strength && truck.Speed < scooter.Speed && buggy.Grip > scooter.Grip);
});
