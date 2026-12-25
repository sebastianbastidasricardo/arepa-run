import { CELL, DAMAGE, GENTLE, HELI, LOOT, PLAYER, POLICE, ROAD, RULES, TRAFFIC, timeBonus } from './config.js';
import { makeRng } from './rng.js';
import { buildCity } from './city.js';
import { updatePlayer } from './player.js';
import { gapTo, spawnCar, updateTraffic } from './traffic.js';
import { createCourier } from './courier.js';
import { baseStats, UPGRADES } from './upgrades.js';
import { createPolice } from './police.js';
import { COP_WEIGHTS } from './cop-weights.js';
import { createHelicopter } from './helicopter.js';
import { createMissions } from './missions.js';
import { zoneAt } from './zones.js';
import { createLoot, POWERS } from './loot.js';
import { think } from './brain.js';
import { WEIGHTS } from './brain-weights.js';

// Pure rules: no canvas, sound or DOM. emit(name, data) tells the outside what happened.
// Training switches the extras off, so the network learns riding and nothing else.
export function createGame(seed, listener = () => {}, { extras = true, copWeights = COP_WEIGHTS, vehicle = null, lives = 0, gentle = extras } = {}) {
  const rng = makeRng(seed), city = buildCity(rng), mid = 4 * CELL + ROAD / 2;
  const stats = baseStats(); vehicle?.fit(stats);
  const you = createCourier(rng, city, mid, mid, stats, gentle), player = you.body;
  // The rival has its own dice, so what it does never changes your orders.
  const rival = extras ? createCourier(makeRng(seed + 77), city, mid + CELL, mid, { ...baseStats(), accel: RULES.rivalAccel }) : null;
  const cars = Array.from({ length: gentle ? GENTLE.traffic : TRAFFIC.start }, (_, id) => spawnCar(rng, id, player));
  const police = extras ? createPolice(makeRng(seed + 131), city, copWeights) : null, loot = extras ? createLoot(makeRng(seed + 211)) : null;
  const missions = extras ? createMissions(makeRng(seed + 307), finishMission) : null, heli = extras ? createHelicopter() : null;
  const maxTime = gentle ? GENTLE.maxTime : RULES.maxTime;
  // True until the rider has finished the nearby orders.
  const warmUp = () => gentle && you.deliveries < GENTLE.orders;
  const emit = (name, data) => { listener(name, data); missions?.hear(name, data); };
  const g = {
    seed, city, player, rival, cars, stats: you.stats, taken: [], choice: null,
    time: gentle ? GENTLE.time : RULES.startTime, clock: 0, score: 0, combo: 1, nearMisses: 0, over: false, rain: false,
    police, heli, missions, zone: 'town', loot, hp: 100, lives, coins: 0, takedowns: 0, power: null, powerLeft: 0, cause: null,
    get order() { return you.order; }, get deliveries() { return you.deliveries; },
  };
  let weather = 0;

  const has = (kind) => g.power === kind && g.powerLeft > 0;

  function hurt(amount) {
    if (!extras) return;
    g.hp = Math.max(0, g.hp - amount * g.stats.armor * (warmUp() ? GENTLE.hurt : 1));
    if (g.hp > 0) return;
    if (g.lives > 0) revive(); else end('wreck');
  }
  function finishMission(mission, prize) {
    g.coins += prize.coins; g.score += prize.score; g.time = Math.min(maxTime, g.time + prize.seconds);
    listener('mission', { mission, prize });
  }
  // A flare hurts whoever is under it: the player, patrols and traffic.
  function flare({ x, y }) {
    const hitBy = (b) => Math.hypot(b.x - x, b.y - y) < HELI.blast;
    emit('explosion', { x, y, size: 1.2 });
    for (const cop of [...police.cops]) if (hitBy(cop.body)) wreckCop(cop);
    cars.forEach((car, i) => { if (hitBy(car)) { emit('explosion', { x: car.x, y: car.y, size: 0.8 }); cars[i] = spawnCar(rng, car.id, player); } });
    if (hitBy(player) && player.safe === 0 && !has('chili')) { player.safe = 1; g.combo = 1; hurt(HELI.damage); }
  }
  function revive() {
    g.lives--; g.hp = DAMAGE.revive; player.safe = DAMAGE.reviveSafe; player.boost = 1;
    police.cool(1); for (const cop of police.cops) cop.stun = 2;
    emit('explosion', { x: player.x, y: player.y, size: 1.5 }); emit('revive', g.lives);
  }
  function end(cause) {
    if (g.over) return;
    g.over = true; g.choice = null; g.cause = cause;
    if (cause === 'wreck') emit('explosion', { x: player.x, y: player.y, size: 1.6 });
    emit('over', g);
  }
  function takeItem(kind) {
    if (kind === 'wrench') g.hp = Math.min(100, g.hp + DAMAGE.wrench);
    else if (kind === 'life') g.lives = Math.min(LOOT.maxLives, g.lives + 1);
    else if (kind === 'smoke') police.cool(POLICE.smokeCool);
    else { g.power = kind; g.powerLeft = POWERS[kind].seconds * g.stats.luck; }
    emit('power', kind);
  }
  function wreckCop(cop) {
    const { x, y } = cop.body, close = Math.hypot(x - player.x, y - player.y) < 700;
    police.remove(cop); emit('explosion', { x, y, size: 1.3 });
    if (!close) return;
    const points = LOOT.takedown * g.combo;
    g.takedowns++; g.score += points; emit('takedown', { x, y, points });
  }
  function ram(cop) {
    if (has('chili')) return wreckCop(cop);
    if (player.safe > 0 || cop.stun > 0) return;
    const b = cop.body, dx = player.x - b.x, dy = player.y - b.y, d = Math.hypot(dx, dy) || 1;
    player.vx += (dx / d) * 210; player.vy += (dy / d) * 210; b.vx -= (dx / d) * 160; b.vy -= (dy / d) * 160;
    player.safe = 1; cop.stun = 0.9; emit('ram', b); hurt(DAMAGE.ram);
  }
  // With the super chili active, cars in the way blow up and come back somewhere else.
  function smashCars() {
    cars.forEach((car, i) => {
      if (gapTo(car, player.x, player.y) >= PLAYER.radius + 7) return;
      const points = LOOT.carSmash * g.combo;
      g.score += points; emit('explosion', { x: car.x, y: car.y, size: 1 }); emit('smash', { x: car.x, y: car.y, points });
      cars[i] = spawnCar(rng, car.id, player);
    });
  }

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
      g.time = Math.min(maxTime, g.time + timeBonus(380, level) * 0.6);
      emit('pickup', you.order);
      return;
    }
    const bonus = timeBonus(done.distance, level) + g.stats.bonus, points = Math.round((100 + done.distance / 10) * g.combo);
    g.time = Math.min(maxTime, g.time + bonus);
    g.score += points; g.combo = Math.min(RULES.comboMax, g.combo + 1);
    player.boost = Math.min(1, player.boost + 0.25); g.hp = Math.min(100, g.hp + DAMAGE.heal);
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
    // Tito starts relaxed and rides harder with each of your deliveries and with your lead.
    if (gentle) rival.stats.accel = Math.max(GENTLE.rival, Math.min(RULES.rivalAccel, GENTLE.rival + GENTLE.rivalStep * (you.deliveries + (you.deliveries - rival.deliveries) * 0.5)));
    updatePlayer(r, think(WEIGHTS, r, rival.order.target, cars), city, dt, rival.stats, g.rain);
    rival.crash(cars);
    const done = rival.arrive();
    if (done && done !== 'pickup') { r.boost = Math.min(1, r.boost + 0.25); emit('rival', rival.deliveries); }
  }

  g.update = (input, dt) => {
    if (g.over || g.choice) return;
    g.clock += dt; g.time = Math.max(0, g.time - (has('coffee') ? dt * 0.45 : dt));
    changeWeather(dt);
    g.powerLeft = Math.max(0, g.powerLeft - dt);
    const slow = has('coffee') ? dt * 0.45 : dt; // coffee slows the city, not you
    updateTraffic(cars, rng, slow);
    const impact = updatePlayer(player, input, city, dt, g.stats, g.rain);
    if (impact > 120) emit('bump', impact);
    if (impact > DAMAGE.wallSpeed && !has('chili')) hurt(DAMAGE.wall);
    if (rival) rideRival(slow);
    if (extras) {
      police.update(slow, player, cars, g.rain, warmUp() ? GENTLE.heat : 1, { onRam: ram, onWreck: wreckCop });
      heli.update(slow, player, police.stars, police.hidden > 0, { onArrive: () => emit('heli'), onFlare: flare });
      const zone = zoneAt(player.x, player.y);
      if (zone !== g.zone) { g.zone = zone; emit('zone', zone); }
      loot.update(dt, player, has('magnet'), (c) => { g.coins++; g.score += LOOT.coinScore * g.combo; emit('coin', c); }, takeItem);
      if (has('chili')) smashCars();
    }
    if (g.over) return;
    const hit = has('chili') ? null : you.crash(cars);
    if (hit) { hit.passed = 2; g.combo = 1; g.time = Math.max(0, g.time - g.stats.crash); emit('crash', g.stats.crash); if (!warmUp()) police?.warm(POLICE.crashHeat); hurt(DAMAGE.car); }
    if (g.over) return;
    closePasses();
    deliver();
    if (g.time === 0) end('time');
  };
  return g;
}
