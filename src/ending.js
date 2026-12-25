import { VEHICLES } from './garage.js';

// Words for the end of a run: who won, how close it was, and a reason to ride again.
const deliveries = (n) => `${n} more ${n === 1 ? 'delivery' : 'deliveries'}`;

export function verdict({ you, tito, wreck }) {
  const title = you > tito ? 'You win!' : wreck ? 'Wrecked!' : you === tito ? 'A draw!' : 'Tito wins';
  const result = you > tito ? 'Tito wants a rematch.' : you === tito ? 'One more delivery would have won it.' : `${deliveries(tito - you + 1)} would have beaten him.`;
  return { title, lead: result };
}

// The cheapest vehicle still for sale, or nothing when the garage is full.
const target = ({ owned }) => VEHICLES.find((k) => !owned.includes(k.id));
export function nextGoal(garage) {
  const v = target(garage);
  if (!v) return '';
  return garage.coins >= v.price ? `You can buy the ${v.name} now` : `${v.price - garage.coins} more coins for the ${v.name}`;
}
export const goalShare = (garage) => Math.min(1, garage.coins / (target(garage)?.price ?? 1));
