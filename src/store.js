import { emptyGarage } from './garage.js';

// Everything the browser remembers. Without storage (a private window) the game still works.
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* keep playing */ } };

export const store = {
  best: (day) => Number(read(day ? `arepa-run-${day}` : 'arepa-run-best', 0)) || 0,
  saveBest: (day, score) => write(day ? `arepa-run-${day}` : 'arepa-run-best', score),
  garage() { const g = read('arepa-run-garage', null); return Array.isArray(g?.owned) && Number.isFinite(g.coins) ? { ...emptyGarage(), ...g } : emptyGarage(); },
  saveGarage: (g) => write('arepa-run-garage', g),
  lessons() { const l = read('arepa-run-lessons', []); return Array.isArray(l) ? l : []; },
  saveLessons: (l) => write('arepa-run-lessons', l),
};
