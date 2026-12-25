import { RULES } from './config.js';

export const baseStats = () => ({ accel: 1, grip: 1, drain: RULES.boostDrain, bonus: 0, crash: RULES.crashPenalty, refill: RULES.nearMissBoost, grass: 1, armor: 1, luck: 1 });

export const UPGRADES = [
  { id: 'engine', icon: 'flame', name: 'Hot engine', text: '8% more acceleration', apply: (s) => { s.accel *= 1.08; } },
  { id: 'tyres', icon: 'tyre', name: 'Sticky tyres', text: '25% more grip, even in rain', apply: (s) => { s.grip *= 1.25; } },
  { id: 'tank', icon: 'bolt', name: 'Big tank', text: 'Boost lasts 20% longer', apply: (s) => { s.drain *= 0.8; } },
  { id: 'bag', icon: 'clock', name: 'Thermal bag', text: '+0.6 s for every delivery', apply: (s) => { s.bonus += 0.6; } },
  { id: 'helmet', icon: 'shield', name: 'Good helmet', text: 'Take 25% less damage', apply: (s) => { s.armor *= 0.75; } },
  { id: 'pantry', icon: 'star', name: 'Full pantry', text: 'Power-ups last 35% longer', apply: (s) => { s.luck *= 1.35; } },
  { id: 'nerve', icon: 'eye', name: 'Steel nerve', text: 'Close passes refill 40% more', apply: (s) => { s.refill *= 1.4; } },
  { id: 'mud', icon: 'leaf', name: 'Mud flaps', text: 'Grass slows you 40% less', apply: (s) => { s.grass *= 0.6; } },
];
