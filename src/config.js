// Every balance number lives here, so tuning never means hunting through systems.
export const CELL = 320;            // distance between two streets
export const ROAD = 116;            // street width
export const BLOCKS = 9;            // blocks per side
export const SIZE = BLOCKS * CELL + ROAD;
export const SIDEWALK = 12;

export const PLAYER = { radius: 11, accel: 540, boostAccel: 980, reverse: 260, drag: 1.5, grassDrag: 3.2, grip: 7, turn: 3.7 };
export const TRAFFIC = { start: 30, perLevel: 3, max: 66, halfLength: 23, halfWidth: 12, speed: [85, 155] };
export const RULES = {
  startTime: 45, maxTime: 60, crashPenalty: 2, crashSafe: 1.4,
  reach: 50, nearMiss: 30, nearMissSpeed: 210, nearMissBoost: 0.2,
  boostDrain: 0.42, comboMax: 8, upgradeEvery: 3,
  rainFrom: 4, rainOn: 18, rainOff: 22, wetGrip: 0.38, rivalAccel: 0.94,
};

// The first minute is kinder, so that a new rider gets to see the game. Training switches this off.
export const GENTLE = {
  time: 55, maxTime: 75, traffic: 14, orders: 3, spread: 260, pickup: 320, deliver: 420,
  heat: 0.45, hurt: 0.6, rival: 0.46, rivalStep: 0.04,
};

export const DAMAGE = { car: 14, ram: 9, wall: 3, wallSpeed: 280, heal: 10, wrench: 40, revive: 60, reviveSafe: 3, smoke: 55, fire: 28 };
export const POLICE = { secondsPerStar: 24, count: [0, 1, 2, 3, 4, 6], accel: 0.86, accelPerStar: 0.035, respawn: 3.5, crashHeat: 0.3, smokeCool: 1.6 };
export const HELI = { fromStars: 4, speed: 520, height: 150, lightSpeed: 330, lightRadius: 72, lockTime: 1.7, fuse: 1.15, blast: 78, damage: 16 };
export const MISSION = { coins: 15, seconds: 4, score: 200 };
export const LOOT = { rows: 46, perRow: 5, itemEvery: 9, lifeChance: 0.07, maxLives: 2, coinScore: 5, takedown: 150, carSmash: 40 };

// Seconds earned for a delivery. Shrinks with the level so that every run ends.
export const timeBonus = (distance, level) => Math.max(1, 3.4 - level * 0.16) + distance / (190 + level * 13);
