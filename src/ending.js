import { VEHICLES } from './garage.js';

// Words for the end of a run: who won, how close it was, and a reason to ride again.
const deliveries = (n) => `${n} more ${n === 1 ? 'delivery' : 'deliveries'}`;

export function verdict({ you, tito, record, wreck }) {
  const title = you > tito ? 'You win!' : wreck ? 'Wrecked!' : you === tito ? 'A draw' : 'Tito wins';
  const result = you > tito ? `You beat Tito ${you} to ${tito}. He wants a rematch.`
    : you === tito ? `${you} all. One more delivery would have won it.`
    : `Tito won ${tito} to ${you}. ${deliveries(tito - you + 1)} would have beaten him.`;
  return { title, lead: `${wreck ? 'Your ride blew up. ' : ''}${result}${record ? ' New best score!' : ''}` };
}

// The cheapest vehicle still for sale, or nothing when the garage is full.
export function nextGoal({ coins, owned }) {
  const v = VEHICLES.find((k) => !owned.includes(k.id));
  if (!v) return '';
  return coins >= v.price ? `You can buy the ${v.name} now.` : `${v.price - coins} more coins for the ${v.name}.`;
}
