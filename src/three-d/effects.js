import { rgb } from './models.js';
// Fire, smoke, sparks, shock rings and marks in 3D. Looks only: the rules never read this.
export function createEffects() {
  const parts = [], rings = [], marks = [], texts = [], skids = [];
  const rand = (a, b) => a + Math.random() * (b - a), add = (p) => { if (parts.length < 700) parts.push({ age: 0, drag: 1.5, h: 10, vh: 0, fall: 0, spin: rand(0, 6), ...p }); };
  const round = (s) => { const a = rand(0, 6.28); return { vx: Math.cos(a) * s, vy: Math.sin(a) * s }; };
  const fx = {
    texts, rings,
    clear() { for (const l of [parts, rings, marks, texts, skids]) l.length = 0; },
    burst(x, y, color, n = 14) { for (let i = 0; i < n; i++) add({ kind: 'spark', x, y, ...round(rand(40, 230)), vh: rand(60, 230), fall: 520, life: rand(0.35, 0.8), size: rand(1.6, 3.4), color: rgb(color).map((v) => v * 4) }); },
    fire(x, y, n = 1, spread = 5) { for (let i = 0; i < n; i++) add({ kind: 'fire', x: x + rand(-spread, spread), y: y + rand(-spread, spread), h: rand(6, 16), ...round(rand(0, 18)), vh: rand(35, 85), life: rand(0.25, 0.6), size: rand(8, 15) }); },
    smoke(x, y, dark = false) { add({ kind: 'smoke', x: x + rand(-4, 4), y: y + rand(-4, 4), h: 20, ...round(rand(0, 14)), vh: rand(30, 60), life: rand(0.9, 1.8), size: rand(7, 13), color: dark ? 0.03 : 0.3 }); },
    explode(x, y, size = 1) {
      rings.push({ x, y, age: 0, size }); marks.push({ x, y, r: 42 * size }); if (marks.length > 24) marks.shift();
      for (let i = 0; i < 44 * size; i++) add({ kind: 'fire', x, y, h: rand(5, 25), ...round(rand(20, 190) * size), vh: rand(30, 210), life: rand(0.35, 1), size: rand(16, 36) * size, drag: 3.4 });
      for (let i = 0; i < 18 * size; i++) add({ kind: 'smoke', x, y, h: rand(15, 50), ...round(rand(10, 90)), vh: rand(40, 110), life: rand(1.2, 2.6), size: rand(20, 36) * size, color: 0.025, drag: 1.7 });
      for (let i = 0; i < 18; i++) add({ kind: 'debris', x, y, ...round(rand(90, 330)), vh: rand(120, 360), fall: 620, drag: 0.4, life: rand(0.7, 1.3), size: rand(3, 8), color: rgb(['#2a2e3f', '#8b93ad', '#c2562f'][i % 3]) });
      fx.burst(x, y, '#ffcf6a', 26);
    },
    text(x, y, words, color) { texts.push({ x, y, words, color, age: 0 }); },
    skid(p) { skids.push([p.x - Math.cos(p.angle) * 13, p.y - Math.sin(p.angle) * 13, p.angle]); if (skids.length > 320) skids.shift(); },
    step(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.age += dt; if (p.age >= p.life) { parts[i] = parts.at(-1); parts.pop(); continue; }
        const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.vh = p.vh * k - p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt; if (p.h < 2) { p.h = 2; p.vh *= -0.4; }
      }
      for (const [list, life] of [[rings, 0.6], [texts, 1]]) for (let i = list.length - 1; i >= 0; i--) if ((list[i].age += dt) >= life) list.splice(i, 1);
    },
    // Sprite list, back to front by kind: marks, smoke, then everything that adds light.
    sprites(out, light) {
      for (const m of marks) out.push(m.x, 0.5, m.y, m.r, m.r, m.r, 0.006, 0.005, 0.005, 0.8, 5 - 3);
      for (const [x, y, a] of skids) out.push(x, 0.6, y, 8, 2.6, a, 0.004, 0.004, 0.006, 0.55, 2);
      for (const p of parts) if (p.kind === 'smoke') { const t = p.age / p.life, s = p.size * (0.8 + t * 1.9), c = p.color; out.push(p.x, p.h, p.y, s, s, p.spin + t, c * light[0], c * light[1], c * light[2], (1 - t) * 0.6, 1); }
      const share = 1 / Math.max(1, rings.length) ** 0.7; // several blasts at once must not hide the street
      for (const r of rings) { const t = r.age / 0.6, s = (24 + 190 * Math.sqrt(t)) * r.size; out.push(r.x, 3, r.y, s, s, 0, 2.6, 1.3, 0.5, (1 - t) * 0.9, 3); if (t < 0.35) out.push(r.x, 30, r.y, 130 * r.size, 130 * r.size, 0, 2.6, 1.5, 0.6, (1 - t / 0.35) * share, 0); }
      for (const p of parts) {
        const t = p.age / p.life;
        if (p.kind === 'fire') { const s = p.size * (1.2 + t * 1.1), k = (1 - t) ** 1.3; out.push(p.x, p.h, p.y, s, s, p.spin + t * 2, 2.6 * k + 0.3, 1.15 * k * k + 0.04, 0.3 * k ** 3, k * 0.6, 0); }
        else if (p.kind !== 'smoke') out.push(p.x, p.h, p.y, p.size, p.size, 0, ...p.color, 1 - t * t, 5);
      }
    },
  };
  return fx;
}
