import { BLOCKS, CELL } from './config.js';

// The old town is the cross in the middle of the map. Each corner is another landscape.
// Zones only change the look: every street and wall works the same way.
export const ZONES = {
  town: { name: 'Old town', road: null, walk: '#596085', edge: '#8890b3', park: '#25583f', stripe: '#2f6e4d', beyond: '#141a33', map: '#465080', plant: 'tree', solids: ['house'], paint: null },
  desert: { name: 'Red canyon', road: '#7a452a66', walk: '#c98552', edge: '#e0a874', park: '#d09460', stripe: '#c48753', beyond: '#a9683f', map: '#a8643c', plant: 'cactus', solids: ['mesa', 'mesa', 'house'], paint: ['#c97b4a', '#d99a5e', '#b8643f'] },
  coast: { name: 'Palm coast', road: '#1f6f8055', walk: '#d8c48f', edge: '#f3e3b5', park: '#e2cd94', stripe: '#d8c188', beyond: '#12708f', map: '#2f93a3', plant: 'palm', solids: ['house', 'hut', 'house'], paint: ['#ff9e8a', '#6fd3c7', '#ffd37a', '#f3f0e4'] },
  snow: { name: 'Cold highlands', road: '#a9c4e644', walk: '#c3d3ea', edge: '#eef5ff', park: '#d5e2f3', stripe: '#c6d6ec', beyond: '#9db4d3', map: '#a9bddb', plant: 'pine', solids: ['peak', 'house', 'peak'], paint: ['#8a5a44', '#6b7ea8', '#a0523f'], roof: '#eef5ff' },
  jungle: { name: 'Rain forest', road: '#1e4a2c66', walk: '#3f6b3c', edge: '#5c8a4d', park: '#2c6b3a', stripe: '#347a43', beyond: '#123d24', map: '#2d7a45', plant: 'tree', solids: ['grove', 'grove', 'house'], paint: ['#8a6a3f', '#6f8a4a', '#a37b4b'] },
};
const MID = (BLOCKS - 1) / 2;
export function zoneOf(i, j) {
  if (i === MID || j === MID) return 'town';
  return j < MID ? (i < MID ? 'desert' : 'coast') : i < MID ? 'snow' : 'jungle';
}
export const zoneAt = (x, y) => zoneOf(Math.max(0, Math.min(BLOCKS - 1, Math.floor(x / CELL))), Math.max(0, Math.min(BLOCKS - 1, Math.floor(y / CELL))));
