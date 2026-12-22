// Every balance number lives here, so tuning never means hunting through systems.
export const CELL = 320;            // distance between two streets
export const ROAD = 116;            // street width
export const BLOCKS = 9;            // blocks per side
export const SIZE = BLOCKS * CELL + ROAD;
export const SIDEWALK = 12;

export const PLAYER = { radius: 11, accel: 540, boostAccel: 980, reverse: 260, drag: 1.5, grassDrag: 3.2, grip: 7, turn: 3.7 };
export const TRAFFIC = { start: 30, perLevel: 3, max: 66, halfLength: 23, halfWidth: 12, speed: [85, 155] };
export const RULES = {
  startTime: 45, maxTime: 60, crashPenalty: 4, crashSafe: 1.4,
  reach: 50, nearMiss: 30, nearMissSpeed: 210, nearMissBoost: 0.2,
  boostDrain: 0.42, comboMax: 8, upgradeEvery: 3,
  rainFrom: 4, rainOn: 18, rainOff: 22, wetGrip: 0.38, rivalAccel: 0.94,
};

// Seconds earned for a delivery. Shrinks with the level so that every run ends.
export const timeBonus = (distance, level) => Math.max(1, 3.4 - level * 0.16) + distance / (190 + level * 13);
