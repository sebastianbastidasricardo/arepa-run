// Teaches the game while it is played. One short hint at a time, only until the rider has used it.
const key = (...names) => names.map((n) => ({ key: n }));
const HINTS = [
  { id: 'move', keys: [...key('W', 'A', 'S', 'D'), 'or arrows to ride. The clock starts when you move'], touch: ['Hold a finger where you want to go. The clock starts when you move'], done: (g) => g.clock > 0.4 },
  { id: 'pickup', keys: ['Follow the yellow arrow to pick up the arepas'], done: (g) => g.order.phase === 'deliver' || g.deliveries > 0 },
  { id: 'deliver', keys: ['Follow the green arrow to deliver them'], done: (g) => g.deliveries > 0 },
  { id: 'boost', keys: ['Hold', ...key('Space'), 'to boost. Pass close to cars to refill it'], touch: ['Hold the Boost button. Pass close to cars to refill it'], done: (g, spent) => spent > 0.8 },
];

export function createCoach(learned = []) {
  const known = new Set(learned.filter((id) => id !== 'move')); // the first hint also explains why the clock waits
  let spent = 0;
  return {
    get learned() { return [...known]; },
    // The hint to show now, or null. Call it once per frame.
    next(g, dt) {
      if (g.player.boosting) spent += dt;
      for (const h of HINTS) if (!known.has(h.id) && h.done(g, spent)) known.add(h.id);
      return HINTS.find((h) => !known.has(h.id)) ?? null;
    },
  };
}
