import { MISSION } from './config.js';
import { ZONES } from './zones.js';

// One small goal at a time. on: the event that counts. resets: the event that starts the count again.
const visit = (zone) => ({ text: `Ride to the ${ZONES[zone].name}`, goal: 1, on: 'zone', wants: zone });
export const MISSIONS = [
  { text: 'Deliver 2 without a crash', goal: 2, on: 'deliver', resets: 'crash' },
  { text: 'Wreck a police car', goal: 1, on: 'takedown' },
  { text: 'Pass close to 5 cars', goal: 5, on: 'nearmiss' },
  { text: 'Collect 15 coins', goal: 15, on: 'coin' },
  { text: 'Use 2 power-ups', goal: 2, on: 'power' },
  visit('desert'), visit('coast'), visit('snow'), visit('jungle'),
];

export function createMissions(rng, onDone) {
  const m = { now: null, count: 0, done: 0 };
  const next = () => { let k; do k = rng.pick(MISSIONS); while (k === m.now); m.now = k; m.count = 0; };
  next();
  m.hear = (name, data) => {
    if (name === m.now.resets) m.count = 0;
    if (name !== m.now.on || (m.now.wants && data !== m.now.wants)) return;
    if (++m.count < m.now.goal) return;
    const finished = m.now; m.done++; next(); onDone(finished, MISSION);
  };
  return m;
}
