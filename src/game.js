import { CELL, PLAYER, ROAD, RULES, TRAFFIC, timeBonus } from './config.js';
import { makeRng } from './rng.js';
import { buildCity } from './city.js';
import { createPlayer, updatePlayer } from './player.js';
import { gapTo, spawnCar, updateTraffic } from './traffic.js';
import { KITCHENS, ORDERS } from './story.js';

// Pure rules: no canvas, sound or DOM. emit(name, data) tells the outside what happened.
export function createGame(seed, emit = () => {}) {
  const rng = makeRng(seed), city = buildCity(rng);
  const mid = 4 * CELL + ROAD / 2;
  const player = createPlayer(mid, mid);
  const cars = Array.from({ length: TRAFFIC.start }, (_, id) => spawnCar(rng, id, player));
  const g = { seed, city, player, cars, time: RULES.startTime, clock: 0, score: 0, combo: 1, level: 0, deliveries: 0, nearMisses: 0, over: false, order: null };

  function newPickup() {
    const [customer, line] = rng.pick(ORDERS);
    g.order = { phase: 'pickup', kitchen: rng.pick(KITCHENS), customer, line, distance: 0, target: city.randomStop(rng, player, 380) };
  }

  function reachStop() {
    const o = g.order;
    if (o.phase === 'pickup') {
      const from = o.target;
      o.phase = 'deliver'; o.target = city.randomStop(rng, from, 620);
      o.distance = Math.abs(o.target.x - from.x) + Math.abs(o.target.y - from.y);
      const bonus = timeBonus(380, g.level) * 0.6;
      g.time = Math.min(RULES.maxTime, g.time + bonus);
      emit('pickup', o);
      return;
    }
    const bonus = timeBonus(o.distance, g.level), points = Math.round((100 + o.distance / 10) * g.combo);
    g.time = Math.min(RULES.maxTime, g.time + bonus);
    g.score += points; g.deliveries++; g.level = g.deliveries;
    g.combo = Math.min(RULES.comboMax, g.combo + 1);
    player.boost = Math.min(1, player.boost + 0.25);
    const wanted = Math.min(TRAFFIC.max, TRAFFIC.start + g.level * TRAFFIC.perLevel);
    while (cars.length < wanted) cars.push(spawnCar(rng, cars.length, player));
    emit('deliver', { points, bonus, line: o.line });
    newPickup();
  }

  function touchTraffic() {
    for (const car of cars) {
      const gap = gapTo(car, player.x, player.y);
      if (gap < PLAYER.radius && player.safe === 0) {
        const d = Math.hypot(player.x - car.x, player.y - car.y) || 1;
        player.vx = ((player.x - car.x) / d) * 240; player.vy = ((player.y - car.y) / d) * 240;
        player.safe = RULES.crashSafe; g.combo = 1; car.passed = 2;
        g.time = Math.max(0, g.time - RULES.crashPenalty);
        emit('crash', car);
      } else if (gap < RULES.nearMiss && gap >= PLAYER.radius && player.speed > RULES.nearMissSpeed && car.passed === 0 && player.safe === 0) {
        car.passed = 2; g.nearMisses++; g.score += 10 * g.combo;
        player.boost = Math.min(1, player.boost + RULES.nearMissBoost);
        emit('nearmiss', car);
      }
    }
  }

  g.update = (input, dt) => {
    if (g.over) return;
    g.clock += dt; g.time = Math.max(0, g.time - dt);
    updateTraffic(cars, rng, dt);
    const impact = updatePlayer(player, input, city, dt, RULES.boostDrain);
    if (impact > 120) emit('bump', impact);
    touchTraffic();
    if (Math.hypot(player.x - g.order.target.x, player.y - g.order.target.y) < RULES.reach) reachStop();
    if (g.time === 0) { g.over = true; emit('over', g); }
  };

  newPickup();
  return g;
}
