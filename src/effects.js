// Fire, smoke, sparks, shock rings, scorch marks and floating numbers. Looks only: the rules never read this.
export function createEffects(glow) {
  const parts = [], rings = [], marks = [], texts = [], skids = [];
  const rand = (a, b) => a + Math.random() * (b - a);
  const add = (p) => { if (parts.length < 620) parts.push({ age: 0, drag: 1.5, ...p }); };

  const fx = {
    clear() { for (const l of [parts, rings, marks, texts, skids]) l.length = 0; },
    burst(x, y, color, n = 14) {
      for (let i = 0; i < n; i++) { const a = rand(0, 7), s = rand(60, 260); add({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.7), size: rand(2, 5), color }); }
    },
    fire(x, y, n = 1, spread = 5) { for (let i = 0; i < n; i++) add({ kind: 'fire', x: x + rand(-spread, spread), y: y + rand(-spread, spread), vx: rand(-20, 20), vy: rand(-55, -15), life: rand(0.25, 0.6), size: rand(9, 18) }); },
    smoke(x, y, dark = false) { add({ kind: 'smoke', x: x + rand(-4, 4), y: y + rand(-4, 4), vx: rand(-14, 14), vy: rand(-48, -20), life: rand(0.7, 1.5), size: rand(7, 14), color: dark ? '#15151c' : '#8d95b0' }); },
    explode(x, y, size = 1) {
      rings.push({ x, y, age: 0, size }); marks.push({ x, y, r: 38 * size }); if (marks.length > 24) marks.shift();
      for (let i = 0; i < 34 * size; i++) { const a = rand(0, 7), s = rand(20, 230) * size; add({ kind: 'fire', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.85), size: rand(16, 38) * size, drag: 4 }); }
      for (let i = 0; i < 14 * size; i++) { const a = rand(0, 7), s = rand(10, 110); add({ kind: 'smoke', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 25, life: rand(1, 2.2), size: rand(18, 34) * size, color: '#17171f', drag: 2 }); }
      for (let i = 0; i < 16; i++) { const a = rand(0, 7), s = rand(150, 480); add({ kind: 'debris', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.5, 1.1), size: rand(4, 9), color: ['#2a2e3f', '#8b93ad', '#ffb347'][i % 3], spin: rand(-14, 14) }); }
      fx.burst(x, y, '#ffe08a', 22);
    },
    text(x, y, words, color) { texts.push({ x, y, words, color, age: 0 }); },
    skid(p) { skids.push({ x: p.x - Math.cos(p.angle) * 12, y: p.y - Math.sin(p.angle) * 12, a: p.angle }); if (skids.length > 300) skids.shift(); },

    drawGround(c, wet) {
      for (const m of marks) { const g = c.createRadialGradient(m.x, m.y, 4, m.x, m.y, m.r); g.addColorStop(0, '#07080fdd'); g.addColorStop(1, '#07080f00'); c.fillStyle = g; c.fillRect(m.x - m.r, m.y - m.r, m.r * 2, m.r * 2); }
      c.fillStyle = wet ? '#a9bcff33' : '#080a1677';
      for (const s of skids) { c.save(); c.translate(s.x, s.y); c.rotate(s.a); c.fillRect(-6, -2, 12, 4); c.restore(); }
    },
    drawAir(c, dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.age += dt;
        if (p.age >= p.life) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
        const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt;
      }
      for (const p of parts) if (p.kind === 'smoke') { const t = p.age / p.life; c.globalAlpha = (1 - t) * 0.5; c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size * (0.7 + t * 1.6), 0, 7); c.fill(); }
      for (const p of parts) if (p.kind === 'debris') { c.save(); c.globalAlpha = Math.min(1, (p.life - p.age) * 3); c.translate(p.x, p.y); c.rotate(p.age * p.spin); c.fillStyle = p.color; c.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); c.restore(); }
      c.globalCompositeOperation = 'lighter';
      for (const p of parts) {
        const t = p.age / p.life;
        if (p.kind === 'fire') { c.globalAlpha = 1 - t; glow(t < 0.3 ? '#ffe9a8' : t < 0.6 ? '#ff9a2e' : '#e0341b', p.x, p.y, p.size * (1.1 + t)); }
        else if (p.kind === 'spark') { c.globalAlpha = 1 - t; c.strokeStyle = p.color; c.lineWidth = p.size * 0.6; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); c.stroke(); }
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i], t = (r.age += dt) / 0.5;
        if (t >= 1) { rings.splice(i, 1); continue; }
        if (t < 0.3) { c.globalAlpha = 1 - t / 0.3; glow('#fff3cf', r.x, r.y, 170 * r.size); }
        c.globalAlpha = (1 - t) * 0.7; c.strokeStyle = '#ffc77a'; c.lineWidth = 12 * (1 - t); c.beginPath(); c.arc(r.x, r.y, 18 + 150 * r.size * Math.sqrt(t), 0, 7); c.stroke();
      }
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    },
    drawTexts(c, dt) {
      c.textAlign = 'center'; c.font = '800 22px "Trebuchet MS","Segoe UI",sans-serif'; c.lineJoin = 'round';
      for (let i = texts.length - 1; i >= 0; i--) {
        const t = texts[i]; t.age += dt;
        if (t.age > 1) { texts.splice(i, 1); continue; }
        c.globalAlpha = Math.min(1, (1 - t.age) * 2.5); const y = t.y - 26 - t.age * 46;
        c.strokeStyle = '#0b0e20'; c.lineWidth = 6; c.strokeText(t.words, t.x, y); c.fillStyle = t.color; c.fillText(t.words, t.x, y);
      }
      c.globalAlpha = 1;
    },
  };
  return fx;
}
