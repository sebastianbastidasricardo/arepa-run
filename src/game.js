import { CELL, PLAYER, ROAD, RULES, TRAFFIC, timeBonus } from './config.js';
import { makeRng } from './rng.js';
import { buildCity } from './city.js';
import { updatePlayer } from './player.js';
import { gapTo, spawnCar, updateTraffic } from './traffic.js';
import { createCourier } from './courier.js';
import { baseStats, UPGRADES } from './upgrades.js';
import { think } from './brain.js';
import { WEIGHTS } from './brain-weights.js';

// Pure rules: no canvas, sound or DOM. emit(name, data) tells the outside what happened.
// Training switches the extras off, so the network learns riding and nothing else.
export function createGame(seed, emit = () => {}, { extras = true } = {}) {
  const rng = makeRng(seed), city = buildCity(rng), mid = 4 * CELL + ROAD / 2;
  const you = createCourier(rng, city, mid, mid, baseStats()), player = you.body;
  // The rival has its own dice, so what it does never changes your orders.
  const rival = extras ? createCourier(makeRng(seed + 77), city, mid + CELL, mid, { ...baseStats(), accel: RULES.rivalAccel }) : null;
  const cars = Array.from({ length: TRAFFIC.start }, (_, id) => spawnCar(rng, id, player));
  const g = {
    seed, city, player, rival, cars, stats: you.stats, taken: [], choice: null,
    time: RULES.startTime, clock: 0, score: 0, combo: 1, nearMisses: 0, over: false, rain: false,
    get order() { return you.order; }, get deliveries() { return you.deliveries; },
  };
  let weather = 0;

  function offerUpgrades() {
    const pool = [...UPGRADES];
    g.choice = Array.from({ length: 3 }, () => pool.splice(rng.int(pool.length), 1)[0]);
    emit('upgrade', g.choice);
  }
  g.choose = (index) => {
    const u = g.choice?.[index];
    if (!u) return false;
    u.apply(g.stats); g.taken.push(u.name); g.choice = null; player.safe = Math.max(player.safe, 1);
    return true;
  };

  function deliver() {
    const level = you.deliveries, done = you.arrive();
    if (!done) return;
    if (done === 'pickup') {
      g.time = Math.min(RULES.maxTime, g.time + timeBonus(380, level) * 0.6);
      emit('pickup', you.order);
      return;
    }
    const bonus = timeBonus(done.distance, level) + g.stats.bonus, points = Math.round((100 + done.distance / 10) * g.combo);
    g.time = Math.min(RULES.maxTime, g.time + bonus);
    g.score += points; g.combo = Math.min(RULES.comboMax, g.combo + 1);
    player.boost = Math.min(1, player.boost + 0.25);
    const wanted = Math.min(TRAFFIC.max, TRAFFIC.start + you.deliveries * TRAFFIC.perLevel);
    while (cars.length < wanted) cars.push(spawnCar(rng, cars.length, player));
    emit('deliver', { points, bonus });
    if (extras && you.deliveries % RULES.upgradeEvery === 0) offerUpgrades();
  }

  function closePasses() {
    if (player.speed <= RULES.nearMissSpeed || player.safe > 0) return;
    for (const car of cars) {
      if (car.passed > 0 || gapTo(car, player.x, player.y) >= RULES.nearMiss) continue;
      car.passed = 2; g.nearMisses++; g.score += 10 * g.combo;
      player.boost = Math.min(1, player.boost + g.stats.refill);
      emit('nearmiss', car);
    }
  }

  function changeWeather(dt) {
    if (!extras || you.deliveries < RULES.rainFrom) return;
    weather -= dt;
    if (weather > 0) return;
    g.rain = !g.rain; weather = g.rain ? RULES.rainOn : RULES.rainOff;
    emit('rain', g.rain);
  }

  function rideRival(dt) {
    const r = rival.body;
    updatePlayer(r, think(WEIGHTS, r, rival.order.target, cars), city, dt, rival.stats, g.rain);
    rival.crash(cars);
    const done = rival.arrive();
    if (done && done !== 'pickup') { r.boost = Math.min(1, r.boost + 0.25); emit('rival', rival.deliveries); }
  }

  g.update = (input, dt) => {
    if (g.over || g.choice) return;
    g.clock += dt; g.time = Math.max(0, g.time - dt);
    changeWeather(dt);
    updateTraffic(cars, rng, dt);
    const impact = updatePlayer(player, input, city, dt, g.stats, g.rain);
    if (impact > 120) emit('bump', impact);
    if (rival) rideRival(dt);
    const hit = you.crash(cars);
    if (hit) { hit.passed = 2; g.combo = 1; g.time = Math.max(0, g.time - g.stats.crash); emit('crash', g.stats.crash); }
    closePasses();
    deliver();
    if (g.time === 0) { g.over = true; g.choice = null; emit('over', g); }
  };
  return g;
}
