import { BLOCKS, CELL, ROAD, TRAFFIC } from './config.js';

// Directions: 0 east, 1 south, 2 west, 3 north. Cars keep to the right.
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const LANE = [0.73, 0.27, 0.27, 0.73];
const PAINT = ['#e8e3d3', '#d1495b', '#edae49', '#30638e', '#6b8f71', '#8d6a9f'];
const lane = (road, dir) => road * CELL + ROAD * LANE[dir];

// Picks a legal exit at the next crossing and stores where the turn happens.
function planTurn(car, rng) {
  const horizontal = car.dir % 2 === 0, step = DIRS[car.dir][horizontal ? 0 : 1];
  const next = car.at + step;
  const legal = [car.dir, car.dir, (car.dir + 1) % 4, (car.dir + 3) % 4].filter((d) => {
    const i = (horizontal ? next : car.road) + DIRS[d][0], j = (horizontal ? car.road : next) + DIRS[d][1];
    return i >= 0 && j >= 0 && i <= BLOCKS && j <= BLOCKS;
  });
  car.next = next; car.exit = rng.pick(legal);
  car.turnAt = car.exit === car.dir ? next * CELL + ROAD / 2 : lane(next, car.exit);
}

export function spawnCar(rng, id, avoid) {
  for (;;) {
    const dir = rng.int(4), horizontal = dir % 2 === 0, positive = dir < 2;
    const road = rng.int(BLOCKS + 1), at = rng.int(BLOCKS) + (positive ? 0 : 1);
    const along = (positive ? at : at - 1) * CELL + ROAD + rng.range(0, CELL - ROAD), across = lane(road, dir);
    const car = {
      id, dir, road, at, x: horizontal ? along : across, y: horizontal ? across : along,
      cruise: rng.range(...TRAFFIC.speed), speed: 0, color: rng.pick(PAINT), taxi: rng.next() < 0.2, stuck: 0, passed: 0,
    };
    if (avoid && Math.hypot(car.x - avoid.x, car.y - avoid.y) < 620) continue;
    planTurn(car, rng);
    return car;
  }
}

function blocked(car, cars) {
  const [dx, dy] = DIRS[car.dir];
  for (const o of cars) {
    if (o === car) continue;
    const rx = o.x - car.x, ry = o.y - car.y, ahead = rx * dx + ry * dy;
    if (ahead <= 0 || ahead > 72 || Math.abs(rx * dy - ry * dx) > 24) continue;
    if (o.dir === car.dir || o.id < car.id) return true; // the lower id has priority at crossings
  }
  return false;
}

export function updateTraffic(cars, rng, dt) {
  for (const car of cars) {
    const wait = car.stuck < 2 && blocked(car, cars);
    car.stuck = wait ? car.stuck + dt : car.stuck >= 2 && car.stuck < 3.2 ? car.stuck + dt : 0; // breaks gridlock
    car.passed = Math.max(0, car.passed - dt);
    car.speed += ((wait ? 0 : car.cruise) - car.speed) * Math.min(1, (wait ? 9 : 2.5) * dt);

    const [dx, dy] = DIRS[car.dir], horizontal = dx !== 0;
    car.x += dx * car.speed * dt; car.y += dy * car.speed * dt;
    const along = horizontal ? car.x : car.y, sign = horizontal ? dx : dy;
    if ((along - car.turnAt) * sign < 0) continue;

    if (car.exit !== car.dir) {
      if (horizontal) car.x = car.turnAt; else car.y = car.turnAt;
      const oldRoad = car.road;
      car.road = car.next; car.at = oldRoad; car.dir = car.exit;
    } else car.at = car.next;
    planTurn(car, rng);
  }
}

// Gap between a point and the car body: 0 means the point is inside it.
export function gapTo(car, x, y) {
  const horizontal = car.dir % 2 === 0;
  const hx = horizontal ? TRAFFIC.halfLength : TRAFFIC.halfWidth, hy = horizontal ? TRAFFIC.halfWidth : TRAFFIC.halfLength;
  return Math.hypot(Math.max(Math.abs(x - car.x) - hx, 0), Math.max(Math.abs(y - car.y) - hy, 0));
}
