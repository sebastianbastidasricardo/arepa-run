// Scooters bought with coins from every run. They only change the look, so scores stay fair.
export const SCOOTERS = [
  { id: 'salsa', name: 'Salsa red', price: 0, scooter: '#ff5a3c', jacket: '#3a86c8' },
  { id: 'mango', name: 'Mango', price: 60, scooter: '#ffb000', jacket: '#1f9e74' },
  { id: 'lulo', name: 'Lulo green', price: 150, scooter: '#54d66a', jacket: '#ff7b54' },
  { id: 'night', name: 'Midnight', price: 300, scooter: '#5b7cff', jacket: '#ffd166' },
  { id: 'gold', name: 'Solid gold', price: 600, scooter: '#ffe27a', jacket: '#b0213f' },
];
export const emptyGarage = () => ({ coins: 0, owned: ['salsa'], ride: 'salsa' });

// Buys or selects a scooter. Returns the new garage, or null when there are not enough coins.
export function pick(garage, id) {
  const s = SCOOTERS.find((k) => k.id === id);
  if (!s) return null;
  if (garage.owned.includes(id)) return { ...garage, ride: id };
  if (garage.coins < s.price) return null;
  return { coins: garage.coins - s.price, owned: [...garage.owned, id], ride: id };
}
