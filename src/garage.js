import { baseStats } from './upgrades.js';

// Vehicles bought with coins from every run. Each one trades something, and the scooter is the reference.
export const VEHICLES = [
  { id: 'salsa', kind: 'scooter', name: 'Scooter', price: 0, text: 'Balanced', paint: '#ff5a3c', jacket: '#3a86c8', fit: () => {} },
  { id: 'mango', kind: 'trike', name: 'Cargo trike', price: 60, text: 'More time per delivery, a bit slower', paint: '#ffb000', jacket: '#1f9e74', fit: (s) => { s.bonus += 0.5; s.accel *= 0.96; } },
  { id: 'lulo', kind: 'buggy', name: 'Dune buggy', price: 150, text: 'Best grip, fast off the road, weaker', paint: '#54d66a', jacket: '#ff7b54', fit: (s) => { s.grass *= 0.15; s.grip *= 1.15; s.armor *= 1.08; } },
  { id: 'night', kind: 'racer', name: 'Street racer', price: 300, text: 'Very fast, breaks easily', paint: '#5b7cff', jacket: '#ffd166', fit: (s) => { s.accel *= 1.1; s.armor *= 1.4; } },
  { id: 'gold', kind: 'truck', name: 'Food truck', price: 600, text: 'Tough and slow, longer power-ups', paint: '#ffe27a', jacket: '#b0213f', fit: (s) => { s.armor *= 0.75; s.accel *= 0.93; s.luck *= 1.3; } },
];
export const SPARE_PRICE = 80;
export const emptyGarage = () => ({ coins: 0, owned: ['salsa'], ride: 'salsa', spare: 0 });

// Buys or selects a vehicle. Returns the new garage, or null when there are not enough coins.
export function pick(garage, id) {
  const v = VEHICLES.find((k) => k.id === id);
  if (!v) return null;
  if (garage.owned.includes(id)) return { ...garage, ride: id };
  if (garage.coins < v.price) return null;
  return { ...garage, coins: garage.coins - v.price, owned: [...garage.owned, id], ride: id };
}

// One extra life for the next run.
export function buySpare(garage) {
  if (garage.spare || garage.coins < SPARE_PRICE) return null;
  return { ...garage, coins: garage.coins - SPARE_PRICE, spare: 1 };
}

// Bars for the garage, from 0 to 1, read from what the vehicle really changes.
export function ratings(vehicle) {
  const s = baseStats(); vehicle.fit(s);
  const bar = (v, low, high) => Math.max(0.1, Math.min(1, (v - low) / (high - low)));
  return [['Speed', 'bolt', bar(s.accel, 0.86, 1.12)], ['Strength', 'shield', bar(1 / s.armor, 0.55, 1.4)], ['Grip', 'tyre', bar(s.grip, 0.75, 1.2)]];
}
