import { unit } from './gl.js';
// The run starts at sunset, crosses the night and reaches the morning. [second, sun direction, sun, sky, earth, night]
const KEYS = [
  [0, [-0.75, 0.62, 0.55], [3.3, 1.75, 0.8], [0.27, 0.28, 0.44], [0.2, 0.13, 0.11], 0.25],
  [26, [-0.85, 0.5, 0.45], [2, 0.72, 0.42], [0.19, 0.2, 0.4], [0.12, 0.085, 0.11], 0.7],
  [46, [-0.4, 0.85, 0.4], [0.24, 0.33, 0.6], [0.06, 0.085, 0.18], [0.035, 0.038, 0.06], 1],
  [105, [0.45, 0.85, 0.35], [0.24, 0.33, 0.6], [0.06, 0.085, 0.18], [0.035, 0.038, 0.06], 1],
  [135, [0.8, 0.5, 0.45], [2.7, 1.4, 0.95], [0.25, 0.27, 0.42], [0.17, 0.12, 0.11], 0.4],
  [170, [0.55, 0.85, 0.5], [3.4, 3, 2.5], [0.34, 0.42, 0.58], [0.2, 0.18, 0.15], 0],
];
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
export function skyAt(clock, wet) {
  let i = 0; while (i < KEYS.length - 2 && clock > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = Math.max(0, Math.min(1, (clock - a[0]) / (b[0] - a[0]))), [, sun, sunCol, sky, earth, night] = a.map((v, k) => mix(v, b[k], t));
  return { sun: unit(sun), sunCol: sunCol.map((v) => v * (1 - wet * 0.6)), sky: sky.map((v) => v * (1 - wet * 0.15)), earth, night: Math.min(1, night + wet * 0.25) };
}
