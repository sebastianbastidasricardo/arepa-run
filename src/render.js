import { BLOCKS, CELL, ROAD, SIZE, TRAFFIC } from './config.js';
import { DIRS } from './traffic.js';

const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c * k)).join(',')})`;
};

export function createRenderer(canvas) {
  const c = canvas.getContext('2d');
  const cam = { x: SIZE / 2, y: SIZE / 2, shake: 0 };
  const sparks = [], skids = [];
  let w = 0, h = 0, dpr = 1;
  const resize = () => {
    dpr = Math.min(2, devicePixelRatio || 1); w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
  };
  addEventListener('resize', resize); resize();
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  function ground(city, seen) {
    c.fillStyle = '#2b3050'; c.fillRect(0, 0, SIZE, SIZE);
    c.strokeStyle = '#e8c66a88'; c.lineWidth = 2.5; c.setLineDash([18, 16]);
    c.beginPath();
    for (let r = 0; r <= BLOCKS; r++) for (let k = 0; k < BLOCKS; k++) {
      const mid = r * CELL + ROAD / 2, a = k * CELL + ROAD, b = (k + 1) * CELL;
      c.moveTo(a, mid); c.lineTo(b, mid); c.moveTo(mid, a); c.lineTo(mid, b);
    }
    c.stroke(); c.setLineDash([]);
    for (const b of seen) {
      c.fillStyle = b.park ? '#2f6b4a' : '#5a5f80';
      c.beginPath(); c.roundRect(b.x, b.y, b.size, b.size, 14); c.fill();
    }
  }

  function stop(g, t) {
    const { target, phase } = g.order, pulse = 1 + Math.sin(t * 5) * 0.08;
    c.save(); c.translate(target.x, target.y);
    c.fillStyle = phase === 'pickup' ? '#ffc53144' : '#5ef0b044'; c.strokeStyle = phase === 'pickup' ? '#ffc531' : '#5ef0b0'; c.lineWidth = 4;
    c.beginPath(); c.arc(0, 0, 46 * pulse, 0, 7); c.fill(); c.stroke();
    if (phase === 'pickup') arepa(0, 0, 17); else { c.fillStyle = '#5ef0b0'; c.beginPath(); c.moveTo(-15, 2); c.lineTo(0, -15); c.lineTo(15, 2); c.lineTo(10, 2); c.lineTo(10, 14); c.lineTo(-10, 14); c.lineTo(-10, 2); c.fill(); }
    c.restore();
  }
  function arepa(x, y, r) {
    c.fillStyle = '#f7d774'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.strokeStyle = '#a8651f'; c.lineWidth = r / 6; c.beginPath();
    for (const k of [-0.4, 0, 0.4]) { c.moveTo(x - r * 0.6, y + k * r); c.lineTo(x + r * 0.6, y + k * r); }
    c.stroke();
  }

  function beam(length, spread) {
    const l = c.createLinearGradient(0, 0, length, 0); l.addColorStop(0, '#fff2b855'); l.addColorStop(1, '#fff2b800');
    c.fillStyle = l; c.beginPath(); c.moveTo(0, -5); c.lineTo(length, -spread); c.lineTo(length, spread); c.lineTo(0, 5); c.fill();
  }

  function car(o) {
    const L = TRAFFIC.halfLength, W = TRAFFIC.halfWidth;
    c.save(); c.translate(o.x, o.y); c.rotate(Math.atan2(DIRS[o.dir][1], DIRS[o.dir][0]));
    c.save(); c.translate(L, 0); beam(80, 24); c.restore();
    c.fillStyle = '#0005'; c.fillRect(-L + 3, -W + 4, L * 2, W * 2);
    c.fillStyle = o.taxi ? '#ffd000' : o.color; c.beginPath(); c.roundRect(-L, -W, L * 2, W * 2, 6); c.fill();
    c.fillStyle = '#1b2240'; c.fillRect(4, -W + 3, 8, W * 2 - 6); c.fillRect(-15, -W + 3, 6, W * 2 - 6);
    c.fillStyle = '#ff4d4d'; c.fillRect(-L, -W + 2, 3, 5); c.fillRect(-L, W - 7, 3, 5);
    if (o.taxi) { c.fillStyle = '#fff'; c.fillRect(-5, -4, 6, 8); }
    c.restore();
  }

  function rider(p, carrying, t, paint) {
    if (p.safe > 0 && Math.floor(t * 14) % 2) return;
    c.save(); c.translate(p.x, p.y); c.rotate(p.angle);
    beam(190, 58);
    if (p.boosting) { c.fillStyle = '#ff7a2f'; c.beginPath(); c.moveTo(-17, -5); c.lineTo(-36 - Math.random() * 16, 0); c.lineTo(-17, 5); c.fill(); }
    c.fillStyle = '#0006'; c.beginPath(); c.ellipse(-1, 5, 20, 8, 0, 0, 7); c.fill();
    c.fillStyle = paint.scooter; c.beginPath(); c.roundRect(-18, -5, 37, 10, 5); c.fill();
    c.strokeStyle = '#fff4dc'; c.lineWidth = 3; c.beginPath(); c.moveTo(11, -11); c.lineTo(11, 11); c.stroke();
    c.translate(0, p.lean * 5);
    c.fillStyle = paint.jacket; c.beginPath(); c.ellipse(0, 0, 8, 10, 0, 0, 7); c.fill();
    c.fillStyle = '#fff4dc'; c.beginPath(); c.arc(3, 0, 6.5, 0, 7); c.fill();
    c.fillStyle = '#a63d24'; c.fillRect(-20, -8, 13, 16);
    if (carrying) arepa(-13.5, 0, 6);
    c.restore();
  }

  function tyreMarks(p, wet) {
    if (p.skid) skids.push({ x: p.x - Math.cos(p.angle) * 12, y: p.y - Math.sin(p.angle) * 12, a: p.angle });
    if (skids.length > 260) skids.shift();
    c.fillStyle = wet ? '#9fb4ff33' : '#0d102266';
    for (const s of skids) { c.save(); c.translate(s.x, s.y); c.rotate(s.a); c.fillRect(-5, -2, 10, 4); c.restore(); }
  }

  function rainfall(t) {
    c.fillStyle = '#0a144033'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#b8ccff66'; c.lineWidth = 1.5; c.beginPath();
    for (let i = 0; i < 110; i++) {
      const x = ((i * 137.5 + t * 160) % (w + 60)) - 30, y = ((i * 251.3 + t * (850 + (i % 5) * 90)) % (h + 60)) - 30;
      c.moveTo(x, y); c.lineTo(x + 4, y + 20);
    }
    c.stroke();
  }

  // Roofs lean away from the camera, which gives flat boxes real height.
  function building(b) {
    const up = (x, y) => [x + (x - cam.x) * b.height, y + (y - cam.y) * b.height];
    const base = [[b.x + 3, b.y + 3], [b.x + b.w - 3, b.y + 3], [b.x + b.w - 3, b.y + b.h - 3], [b.x + 3, b.y + b.h - 3]];
    const roof = base.map(([x, y]) => up(x, y));
    const quad = (pts, fill) => { c.fillStyle = fill; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
    for (let s = 0; s < 4; s++) {
      const n = (s + 1) % 4;
      const facing = [cam.y < base[0][1], cam.x > base[1][0], cam.y > base[2][1], cam.x < base[0][0]][s];
      if (!facing) continue;
      quad([base[s], base[n], roof[n], roof[s]], shade(b.color, s % 2 ? 0.42 : 0.52));
      const at = (u, v) => [0, 1].map((k) => (base[s][k] * (1 - u) + base[n][k] * u) * (1 - v) + (roof[s][k] * (1 - u) + roof[n][k] * u) * v);
      for (let k = 0; k < 8; k++) if ((b.lights >> (k + s)) & 1) {
        const u = 0.1 + (k % 4) * 0.22, v = k < 4 ? 0.25 : 0.62;
        quad([at(u, v), at(u + 0.12, v), at(u + 0.12, v + 0.2), at(u, v + 0.2)], '#ffd98a');
      }
    }
    quad(roof, shade(b.color, 0.86));
    const rw = roof[1][0] - roof[0][0], rh = roof[2][1] - roof[1][1];
    c.strokeStyle = shade(b.color, 1.12); c.lineWidth = 4; c.strokeRect(roof[0][0] + 5, roof[0][1] + 5, rw - 10, rh - 10);
    if (b.tank) { c.fillStyle = '#26315c'; c.beginPath(); c.arc(roof[0][0] + rw * 0.7, roof[0][1] + rh * 0.3, 11, 0, 7); c.fill(); }
  }

  function overlay(g) {
    const s = Math.min(150, w * 0.3), k = s / SIZE, narrow = w <= 620, x = narrow ? 16 : w - s - 16, y = narrow ? h - s - 30 : 16, p = g.player, o = g.order.target;
    c.fillStyle = '#0b1026cc'; c.fillRect(x, y, s, s);
    for (const b of g.city.blocks) { c.fillStyle = b.park ? '#3b8a5f' : '#4a5280'; c.fillRect(x + b.x * k, y + b.y * k, b.size * k, b.size * k); }
    const dot = (q, color, r) => { c.fillStyle = color; c.beginPath(); c.arc(x + q.x * k, y + q.y * k, r, 0, 7); c.fill(); };
    const color = g.order.phase === 'pickup' ? '#ffc531' : '#5ef0b0';
    if (g.rival) dot(g.rival.body, '#c792ff', 4);
    dot(o, color, 5); dot(p, '#ff5a3c', 4);
    const far = Math.hypot(o.x - p.x, o.y - p.y);
    if (far > 150) {
      c.save(); c.translate(w / 2 + (p.x - cam.x) * scale(), h / 2 + (p.y - cam.y) * scale()); c.rotate(Math.atan2(o.y - p.y, o.x - p.x));
      c.fillStyle = color; c.beginPath(); c.moveTo(88, 0); c.lineTo(66, -12); c.lineTo(71, 0); c.lineTo(66, 12); c.fill(); c.restore();
    }
  }
  const scale = () => Math.max(w, h) / 1150;

  return {
    burst(x, y, color, n = 14) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, s = 60 + Math.random() * 200; sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.6, color }); } },
    shake(n) { if (!still.matches) cam.shake = n; },
    draw(g, dt, showOverlay) {
      const p = g.player, ease = 1 - Math.exp(-7 * dt), look = still.matches ? 0 : 0.28;
      cam.x += (p.x + p.vx * look - cam.x) * ease; cam.y += (p.y + p.vy * look - cam.y) * ease;
      cam.shake = Math.max(0, cam.shake - dt * 30);
      const z = scale() * dpr, jx = (Math.random() - 0.5) * cam.shake, jy = (Math.random() - 0.5) * cam.shake;
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#141a33'; c.fillRect(0, 0, canvas.width, canvas.height);
      c.setTransform(z, 0, 0, z, canvas.width / 2 - (cam.x + jx) * z, canvas.height / 2 - (cam.y + jy) * z);
      const hw = canvas.width / 2 / z + 60, hh = canvas.height / 2 / z + 60;
      const near = (x, y, m = 0) => Math.abs(x - cam.x) < hw + m && Math.abs(y - cam.y) < hh + m;
      const seen = g.city.blocks.filter((b) => near(b.x + b.size / 2, b.y + b.size / 2, b.size / 2));
      ground(g.city, seen);
      tyreMarks(p, g.rain);
      stop(g, g.clock);
      for (const o of g.cars) if (near(o.x, o.y)) car(o);
      if (g.rival) {
        const r = g.rival.body;
        rider(r, g.rival.order.phase === 'deliver', g.clock, { scooter: '#8f4be0', jacket: '#f2f2f2' });
        c.fillStyle = '#e2c8ff'; c.font = '700 15px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.fillText('Tito', r.x, r.y - 24);
      }
      rider(p, g.order.phase === 'deliver', g.clock, { scooter: '#ff5a3c', jacket: '#3a86c8' });
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]; s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.life <= 0) { sparks.splice(i, 1); continue; }
        c.globalAlpha = Math.min(1, s.life * 2.5); c.fillStyle = s.color; c.fillRect(s.x - 3, s.y - 3, 6, 6);
      }
      c.globalAlpha = 1;
      const tall = seen.flatMap((b) => b.buildings).map((b) => ({ b, d: Math.hypot(b.x + b.w / 2 - cam.x, b.y + b.h / 2 - cam.y) })).sort((a, b) => b.d - a.d);
      for (const b of seen) for (const t of b.trees) {
        c.fillStyle = '#1c4a35'; c.beginPath(); c.arc(t.x + 3, t.y + 4, t.r, 0, 7); c.fill();
        c.fillStyle = '#4fa36c'; c.beginPath(); c.arc(t.x, t.y, t.r, 0, 7); c.fill();
      }
      for (const { b } of tall) building(b);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (g.rain) rainfall(still.matches ? 0 : g.clock);
      if (showOverlay) overlay(g);
    },
    snap(p) { cam.x = p.x; cam.y = p.y; skids.length = 0; sparks.length = 0; },
  };
}
