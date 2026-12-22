import { BLOCKS, CELL, DAMAGE, ROAD, SIZE, TRAFFIC } from './config.js';
import { DIRS } from './traffic.js';
import { POWERS } from './loot.js';
import { ZONES } from './zones.js';
import { plant, solid, vehicle } from './scenery.js';
import { createEffects } from './effects.js';

const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.min(255, Math.round(v * k))).join(',')})`;
};
const SIGNS = [['AREPAS', '#ffb02e'], ['SALSA', '#ff4f8b'], ['CAFÉ', '#5fe3ff'], ['24 H', '#8dff8a'], ['JUGOS', '#ff8a3d'], ['HOTEL', '#c08bff']];
const TITO = { kind: 'scooter', paint: '#8f4be0', jacket: '#f2f2f2' };
const FONT = '"Trebuchet MS","Segoe UI",sans-serif';

export function createRenderer(canvas) {
  const c = canvas.getContext('2d', { alpha: false });
  const cam = { x: SIZE / 2, y: SIZE / 2, shake: 0, zoom: 1 };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let w = 0, h = 0, dpr = 1, sharp = 2, slow = 0, vignette, sirens = 0;

  // Soft lights are drawn once per colour and then stamped, which is far cheaper than live gradients.
  const lights = new Map();
  function glow(color, x, y, r) {
    let s = lights.get(color);
    if (!s) {
      s = document.createElement('canvas'); s.width = s.height = 128;
      const k = s.getContext('2d'), g = k.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, color); g.addColorStop(0.35, `${color}77`); g.addColorStop(1, `${color}00`); k.fillStyle = g; k.fillRect(0, 0, 128, 128);
      lights.set(color, s);
    }
    c.drawImage(s, x - r, y - r, r * 2, r * 2);
  }
  const fx = createEffects(glow);

  const grain = document.createElement('canvas'); grain.width = grain.height = 160;
  { const k = grain.getContext('2d'); k.fillStyle = '#262b47'; k.fillRect(0, 0, 160, 160); for (let i = 0; i < 1500; i++) { k.fillStyle = i % 2 ? '#30365722' : '#171b3233'; k.fillRect(Math.random() * 160, Math.random() * 160, 2, 2); } }
  const asphalt = c.createPattern(grain, 'repeat');

  const resize = () => {
    dpr = Math.min(sharp, devicePixelRatio || 1); w = innerWidth; h = innerHeight; canvas.width = w * dpr; canvas.height = h * dpr;
    vignette = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.56);
    vignette.addColorStop(0, '#05071600'); vignette.addColorStop(1, '#050716c0');
  };
  addEventListener('resize', resize); resize();
  const scale = () => (Math.max(w, h) / 1120) * cam.zoom;

  // What lies past the last street: sand, sea, snow or forest.
  const corner = [[ZONES.desert, 0, 0], [ZONES.coast, 1, 0], [ZONES.snow, 0, 1], [ZONES.jungle, 1, 1]], HALF = ((BLOCKS - 1) / 2) * CELL, FAR = 1400;
  function beyond(t) {
    c.fillStyle = ZONES.town.beyond; c.fillRect(-FAR, -FAR, SIZE + FAR * 2, SIZE + FAR * 2);
    for (const [z, x, y] of corner) { c.fillStyle = z.beyond; c.fillRect(x ? HALF + CELL : -FAR, y ? HALF + CELL : -FAR, HALF + FAR + 60, HALF + FAR); }
    if (cam.x < HALF || cam.y > HALF + CELL) return;
    c.strokeStyle = '#9fe8f066'; c.lineWidth = 4; c.beginPath(); // waves on the coast
    for (let k = 1; k < 9; k++) { const d = k * 62 + Math.sin(t + k) * 9; c.moveTo(HALF + CELL, -d); c.lineTo(SIZE + d, -d); c.lineTo(SIZE + d, HALF); }
    c.stroke();
  }

  function streets(view) {
    c.fillStyle = asphalt; c.fillRect(0, 0, SIZE, SIZE);
    for (const [z, x, y] of corner) { c.fillStyle = z.road; c.fillRect(x ? HALF + ROAD : 0, y ? HALF + ROAD : 0, x ? SIZE - HALF - ROAD : HALF, y ? SIZE - HALF - ROAD : HALF); }
    c.strokeStyle = '#f0c65fa0'; c.lineWidth = 3; c.setLineDash([20, 18]); c.beginPath();
    for (let i = view.i0; i <= view.i1; i++) for (let j = view.j0; j <= view.j1; j++) {
      const x = i * CELL, y = j * CELL, m = ROAD / 2;
      if (i < BLOCKS) { c.moveTo(x + ROAD + 24, y + m); c.lineTo(x + CELL - 24, y + m); }
      if (j < BLOCKS) { c.moveTo(x + m, y + ROAD + 24); c.lineTo(x + m, y + CELL - 24); }
    }
    c.stroke(); c.setLineDash([]);
    c.fillStyle = '#dfe4ff50';
    for (let i = view.i0; i <= view.i1; i++) for (let j = view.j0; j <= view.j1; j++) {
      const x = i * CELL, y = j * CELL;
      for (let k = 9; k < ROAD - 8; k += 15) {
        if (i < BLOCKS) c.fillRect(x + ROAD + 3, y + k, 15, 7);
        if (i > 0) c.fillRect(x - 18, y + k, 15, 7);
        if (j < BLOCKS) c.fillRect(x + k, y + ROAD + 3, 7, 15);
        if (j > 0) c.fillRect(x + k, y - 18, 7, 15);
      }
    }
  }

  function pavement(b) {
    const z = ZONES[b.zone];
    c.fillStyle = z.edge; c.beginPath(); c.roundRect(b.x - 2, b.y - 2, b.size + 4, b.size + 4, 15); c.fill();
    c.fillStyle = b.park ? z.park : z.walk; c.beginPath(); c.roundRect(b.x + 2, b.y + 2, b.size - 4, b.size - 4, 12); c.fill();
    if (!b.park) return;
    const m = b.size / 2;
    c.fillStyle = z.stripe; for (let k = 0; k < 6; k++) c.fillRect(b.x + 8 + k * 32, b.y + 6, 16, b.size - 12);
    if (b.zone !== 'town') { // a pond, frozen in the highlands
      if (b.zone === 'desert') return;
      c.fillStyle = b.zone === 'snow' ? '#a8d8f0' : '#3fa7c6'; c.beginPath(); c.ellipse(b.x + m, b.y + m, 48, 33, 0.4, 0, 7); c.fill();
      c.fillStyle = b.zone === 'snow' ? '#dff4ff' : '#7fd3e6'; c.beginPath(); c.ellipse(b.x + m - 8, b.y + m - 6, 24, 13, 0.4, 0, 7); c.fill(); return;
    }
    c.strokeStyle = '#b79f78'; c.lineWidth = 15; c.beginPath(); c.moveTo(b.x + 8, b.y + m); c.lineTo(b.x + b.size - 8, b.y + m); c.moveTo(b.x + m, b.y + 8); c.lineTo(b.x + m, b.y + b.size - 8); c.stroke();
    c.fillStyle = '#d8d3c4'; c.beginPath(); c.arc(b.x + m, b.y + m, 24, 0, 7); c.fill();
    c.fillStyle = '#3fa7d6'; c.beginPath(); c.arc(b.x + m, b.y + m, 18, 0, 7); c.fill();
    c.fillStyle = '#c9f1ff'; c.beginPath(); c.arc(b.x + m, b.y + m, 5, 0, 7); c.fill();
  }

  const corners = (b) => [[b.x + 3, b.y + 3], [b.x + b.size - 3, b.y + 3], [b.x + 3, b.y + b.size - 3], [b.x + b.size - 3, b.y + b.size - 3]];

  function arepa(x, y, r) {
    c.fillStyle = '#c98a35'; c.beginPath(); c.arc(x, y + r * 0.12, r, 0, 7); c.fill();
    c.fillStyle = '#f9dc83'; c.beginPath(); c.arc(x, y - r * 0.05, r * 0.94, 0, 7); c.fill();
    c.strokeStyle = '#8f5520'; c.lineWidth = r / 6; c.lineCap = 'round'; c.beginPath();
    for (const k of [-0.4, 0, 0.4]) { c.moveTo(x - r * 0.55, y + k * r); c.lineTo(x + r * 0.55, y + k * r); }
    c.stroke(); c.lineCap = 'butt';
  }

  function stop(order, t) {
    const { target: o, phase } = order, color = phase === 'pickup' ? '#ffc531' : '#5ef0b0', beat = (t * 0.9) % 1;
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.55; glow(color, o.x, o.y, 100); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.strokeStyle = color; c.lineWidth = 5; c.beginPath(); c.arc(o.x, o.y, 44, 0, 7); c.stroke();
    c.globalAlpha = 1 - beat; c.lineWidth = 3; c.beginPath(); c.arc(o.x, o.y, 44 + beat * 30, 0, 7); c.stroke(); c.globalAlpha = 1;
    const y = o.y - 4 + Math.sin(t * 4) * 4;
    if (phase === 'pickup') return arepa(o.x, y, 20);
    c.fillStyle = color; c.beginPath(); c.moveTo(o.x - 19, y + 1); c.lineTo(o.x, y - 19); c.lineTo(o.x + 19, y + 1); c.lineTo(o.x + 13, y + 1); c.lineTo(o.x + 13, y + 17); c.lineTo(o.x - 13, y + 17); c.lineTo(o.x - 13, y + 1); c.fill();
    c.fillStyle = '#0d3b2c'; c.fillRect(o.x - 4, y + 5, 8, 12);
  }

  function coin(k, t) {
    const turn = Math.abs(Math.cos(t * 3.4 + (k.x + k.y) * 0.02));
    c.fillStyle = '#a86a00'; c.beginPath(); c.ellipse(k.x, k.y + 2, 9 * turn + 2, 10, 0, 0, 7); c.fill();
    c.fillStyle = '#ffd23f'; c.beginPath(); c.ellipse(k.x, k.y, 9 * turn + 1.5, 10, 0, 0, 7); c.fill();
    if (turn > 0.4) { c.fillStyle = '#fff3b0'; c.beginPath(); c.ellipse(k.x - 1, k.y - 1, 4.5 * turn, 6, 0, 0, 7); c.fill(); }
  }

  const icons = {
    chili() { c.fillStyle = '#ff3b1f'; c.beginPath(); c.moveTo(-6, -8); c.quadraticCurveTo(12, -9, 11, 3); c.quadraticCurveTo(9, 12, -9, 12); c.quadraticCurveTo(3, 6, -6, -8); c.fill(); c.strokeStyle = '#52d273'; c.lineWidth = 4; c.beginPath(); c.moveTo(-3, -8); c.lineTo(-7, -14); c.stroke(); },
    coffee() { c.fillStyle = '#fff4dc'; c.fillRect(-9, -5, 15, 15); c.strokeStyle = '#fff4dc'; c.lineWidth = 3; c.beginPath(); c.arc(7, 2, 5, -1.5, 1.5); c.stroke(); c.fillStyle = '#5a2f12'; c.fillRect(-7, -5, 11, 4); c.strokeStyle = '#ffffffaa'; c.lineWidth = 2; c.beginPath(); c.moveTo(-4, -9); c.lineTo(-4, -14); c.moveTo(2, -9); c.lineTo(2, -14); c.stroke(); },
    magnet() { c.strokeStyle = '#ff3f6e'; c.lineWidth = 7; c.beginPath(); c.arc(0, 1, 9, Math.PI, 0, true); c.stroke(); c.fillStyle = '#fff'; c.fillRect(-12.5, -7, 7, 7); c.fillRect(5.5, -7, 7, 7); },
    smoke() { c.fillStyle = '#eef2ff'; for (const [x, y, r] of [[-6, 3, 7], [5, 4, 7], [0, -4, 8]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } },
    life() { c.fillStyle = '#ff5d8f'; c.beginPath(); c.moveTo(0, 12); c.bezierCurveTo(-20, -2, -9, -15, 0, -5); c.bezierCurveTo(9, -15, 20, -2, 0, 12); c.fill(); },
    wrench() { c.fillStyle = '#eafff6'; c.fillRect(-4, -12, 8, 24); c.fillRect(-12, -4, 24, 8); },
  };
  function item(it, t) {
    if (it.life < 5 && Math.floor(it.life * 6) % 2) return;
    const color = POWERS[it.kind].color;
    c.globalCompositeOperation = 'lighter'; glow(color, it.x, it.y, 66 + Math.sin(t * 6) * 8); c.globalCompositeOperation = 'source-over';
    c.save(); c.translate(it.x, it.y + Math.sin(t * 4) * 4);
    c.fillStyle = '#11152c'; c.strokeStyle = color; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 23, 0, 7); c.fill(); c.stroke();
    icons[it.kind](); c.restore();
  }

  function beam(length, spread, color = '#fff2b8') {
    const l = c.createLinearGradient(0, 0, length, 0); l.addColorStop(0, `${color}70`); l.addColorStop(1, `${color}00`);
    c.fillStyle = l; c.beginPath(); c.moveTo(0, -5); c.lineTo(length, -spread); c.lineTo(length, spread); c.lineTo(0, 5); c.fill();
  }

  function carBody(L, W, color) {
    c.fillStyle = '#04061499'; c.beginPath(); c.roundRect(-L + 3, -W + 5, L * 2, W * 2, 7); c.fill();
    c.fillStyle = '#0c0f1f'; for (const x of [-L + 6, L - 15]) { c.fillRect(x, -W - 1.5, 9, 4); c.fillRect(x, W - 2.5, 9, 4); }
    c.fillStyle = shade(color, 0.72); c.beginPath(); c.roundRect(-L, -W, L * 2, W * 2, 7); c.fill();
    c.fillStyle = color; c.beginPath(); c.roundRect(-L + 1.5, -W + 1.5, L * 2 - 3, W * 2 - 5, 6); c.fill();
    c.fillStyle = '#141a36'; c.beginPath(); c.roundRect(-14, -W + 3, 25, W * 2 - 7, 5); c.fill();
    c.fillStyle = shade(color, 1.18); c.beginPath(); c.roundRect(-9, -W + 4, 14, W * 2 - 9, 3); c.fill();
    c.fillStyle = '#9fc4ff66'; c.fillRect(7, -W + 5, 2.5, W * 2 - 11);
    c.fillStyle = '#fff6cf'; c.fillRect(L - 3, -W + 2, 3, 5); c.fillRect(L - 3, W - 8, 3, 5);
    c.fillStyle = '#ff3b3b'; c.fillRect(-L, -W + 2, 3, 5); c.fillRect(-L, W - 8, 3, 5);
  }

  function car(o) {
    const L = TRAFFIC.halfLength, W = TRAFFIC.halfWidth;
    c.save(); c.translate(o.x, o.y); c.rotate(Math.atan2(DIRS[o.dir][1], DIRS[o.dir][0]));
    c.save(); c.translate(L, 0); beam(105, 30); c.restore();
    carBody(L, W, o.taxi ? '#ffcc00' : o.color);
    if (o.taxi) { c.fillStyle = '#fffbe0'; c.fillRect(-5, -4, 7, 8); }
    c.restore();
  }

  function patrol(cop, t) {
    const b = cop.body, flip = Math.floor(t * 9 + cop.id) % 2;
    c.save(); c.translate(b.x, b.y); c.rotate(b.angle);
    c.save(); c.translate(23, 0); beam(150, 44, '#dbe8ff'); c.restore();
    carBody(24, 12.5, '#f1f4ff');
    c.fillStyle = '#1d2f7a'; c.fillRect(11, -11, 10, 19); c.fillRect(-22, -11, 7, 19);
    c.fillStyle = flip ? '#ff2d4a' : '#5a0f1c'; c.fillRect(-4, -9, 6, 8); c.fillStyle = flip ? '#0d1f66' : '#3b7bff'; c.fillRect(-4, 0, 6, 8);
    c.restore();
    c.globalCompositeOperation = 'lighter'; glow(flip ? '#ff2040' : '#2f6bff', b.x, b.y, 92); c.globalCompositeOperation = 'source-over';
    if (cop.hp < 2 && Math.random() < 0.4) fx.smoke(b.x, b.y);
  }

  function rider(p, carrying, t, v, chili) {
    if (chili) { c.globalCompositeOperation = 'lighter'; glow('#ff5a1f', p.x, p.y, 78 + Math.sin(t * 20) * 10); c.globalCompositeOperation = 'source-over'; }
    else if (p.safe > 0 && Math.floor(t * 14) % 2) return;
    c.save(); c.translate(p.x, p.y); c.rotate(p.angle);
    beam(230, 72);
    c.fillStyle = '#04061488'; c.beginPath(); c.ellipse(-1, 6, 23, 9, 0, 0, 7); c.fill();
    c.scale(1.15, 1.15);
    vehicle(c, v, shade(v.paint, 0.66), p.lean, carrying, arepa);
    c.restore();
  }

  // Roofs lean away from the camera, which gives flat boxes real height.
  function building(b, wet, t) {
    const up = (x, y, k = b.height) => [x + (x - cam.x) * k, y + (y - cam.y) * k];
    const base = [[b.x + 3, b.y + 3], [b.x + b.w - 3, b.y + 3], [b.x + b.w - 3, b.y + b.h - 3], [b.x + 3, b.y + b.h - 3]];
    const roof = base.map(([x, y]) => up(x, y));
    const quad = (pts, fill) => { c.fillStyle = fill; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
    const facing = [cam.y < base[0][1], cam.x > base[1][0], cam.y > base[2][1], cam.x < base[0][0]];
    for (let s = 0; s < 4; s++) {
      if (!facing[s]) continue;
      const n = (s + 1) % 4, at = (u, v) => [0, 1].map((k) => (base[s][k] * (1 - u) + base[n][k] * u) * (1 - v) + (roof[s][k] * (1 - u) + roof[n][k] * u) * v);
      quad([base[s], base[n], roof[n], roof[s]], shade(b.color, s % 2 ? 0.34 : 0.44));
      quad([at(0, 0), at(1, 0), at(1, 0.16), at(0, 0.16)], shade(b.color, 0.22)); // shopfront
      quad([at(0.1, 0.03), at(0.9, 0.03), at(0.9, 0.12), at(0.1, 0.12)], '#ffcf7a');
      for (let k = 0; k < 12; k++) {
        const u = 0.08 + (k % 4) * 0.23, v = 0.26 + Math.floor(k / 4) * 0.24, on = (b.lights >> ((k + s * 3) % 16)) & 1;
        quad([at(u, v), at(u + 0.14, v), at(u + 0.14, v + 0.14), at(u, v + 0.14)], on ? (k % 5 ? '#ffdc91' : '#a8e6ff') : shade(b.color, 0.2));
      }
    }
    quad(roof, shade(b.color, 0.62));
    const [x, y] = roof[0], rw = roof[1][0] - x, rh = roof[2][1] - y;
    c.fillStyle = shade(b.roof, 0.88); c.fillRect(x + 7, y + 7, rw - 14, rh - 14);
    c.fillStyle = shade(b.roof, 1.02); c.fillRect(x + 7, y + 7, rw - 14, 4);
    c.fillStyle = '#39415f'; c.fillRect(x + rw * 0.16, y + rh * 0.68, 20, 15); c.fillStyle = '#6d779c'; c.fillRect(x + rw * 0.16 + 3, y + rh * 0.68 + 3, 14, 7);
    if (b.tank) {
      c.fillStyle = '#0006'; c.beginPath(); c.arc(x + rw * 0.74 + 4, y + rh * 0.28 + 5, 12, 0, 7); c.fill();
      c.fillStyle = '#2c4f8f'; c.beginPath(); c.arc(x + rw * 0.74, y + rh * 0.28, 12, 0, 7); c.fill(); c.fillStyle = '#5d8ad6'; c.beginPath(); c.arc(x + rw * 0.74 - 2, y + rh * 0.28 - 2, 7, 0, 7); c.fill();
    }
    if (b.sign && b.lights % 3 === 0 && rw > 110) {
      const [word, color] = SIGNS[b.lights % SIGNS.length], sx = x + rw / 2, sy = y + rh * 0.52;
      c.font = `900 25px ${FONT}`; c.textAlign = 'center'; c.fillStyle = '#0d1126'; c.beginPath(); c.roundRect(sx - 57, sy - 21, 114, 32, 7); c.fill();
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = b.lights % 7 === 0 && Math.sin(t * 23) > 0.8 ? 0.25 : 0.7; glow(color, sx, sy - 5, 105); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      c.fillStyle = color; c.fillText(word, sx, sy + 4);
    } else if (b.height > 0.26 && Math.sin(t * 3 + b.x) > 0) { c.globalCompositeOperation = 'lighter'; glow('#ff2f2f', x + rw * 0.4, y + rh * 0.3, 24); c.globalCompositeOperation = 'source-over'; }
  }

  function weather(t) {
    c.fillStyle = '#0a144038'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c4d4ff70'; c.lineWidth = 1.5; c.beginPath();
    for (let i = 0; i < 150; i++) {
      const x = ((i * 137.5 + t * 160) % (w + 60)) - 30, y = ((i * 251.3 + t * (900 + (i % 5) * 110)) % (h + 60)) - 30;
      c.moveTo(x, y); c.lineTo(x + 4, y + 22);
    }
    c.stroke();
  }

  function overlay(g, t) {
    const p = g.player, o = g.order.target, chili = g.power === 'chili' && g.powerLeft > 0;
    if ((p.boosting || chili) && !still.matches) { // speed lines
      c.strokeStyle = chili ? '#ff9a4c66' : '#ffffff38'; c.lineWidth = 2; c.beginPath();
      for (let i = 0; i < 26; i++) { const a = i * 0.2417 * 4 + Math.floor(t * 24) * 1.3, r = Math.max(w, h) * (0.4 + ((i * 7) % 10) * 0.02); c.moveTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); c.lineTo(w / 2 + Math.cos(a) * r * 1.2, h / 2 + Math.sin(a) * r * 1.2); }
      c.stroke();
    }
    if (g.hp < DAMAGE.fire) { c.fillStyle = `rgba(255,40,20,${0.1 + 0.07 * Math.sin(t * 7)})`; c.fillRect(0, 0, w, h); }
    const narrow = w <= 620, s = Math.min(160, w * 0.3), k = s / SIZE, x = narrow ? 16 : w - s - 16, y = narrow ? h - s - 30 : 16;
    c.fillStyle = '#0b1026dd'; c.beginPath(); c.roundRect(x - 6, y - 6, s + 12, s + 12, 10); c.fill();
    for (const b of g.city.blocks) { c.fillStyle = b.park ? '#3b8a5f' : ZONES[b.zone].map; c.fillRect(x + b.x * k, y + b.y * k, b.size * k, b.size * k); }
    const dot = (q, color, r) => { c.fillStyle = color; c.beginPath(); c.arc(x + q.x * k, y + q.y * k, r, 0, 7); c.fill(); };
    const color = g.order.phase === 'pickup' ? '#ffc531' : '#5ef0b0';
    for (const i of g.loot.items) dot(i, '#ffffff', 3);
    for (const q of g.police.cops) dot(q.body, Math.floor(t * 6) % 2 ? '#ff2d4a' : '#4a86ff', 3.5);
    dot(g.rival.body, '#c792ff', 4); dot(o, color, 5); dot(p, '#ff5a3c', 4.5);
    if (Math.hypot(o.x - p.x, o.y - p.y) > 150) {
      c.save(); c.translate(w / 2 + (p.x - cam.x) * scale(), h / 2 + (p.y - cam.y) * scale()); c.rotate(Math.atan2(o.y - p.y, o.x - p.x));
      c.fillStyle = color; c.strokeStyle = '#0b1026'; c.lineWidth = 5; c.beginPath(); c.moveTo(98, 0); c.lineTo(70, -15); c.lineTo(77, 0); c.lineTo(70, 15); c.closePath(); c.stroke(); c.fill(); c.restore();
    }
  }

  return {
    fx,
    shake(n) { if (!still.matches) cam.shake = Math.max(cam.shake, n); },
    snap(p) { cam.x = p.x; cam.y = p.y; fx.clear(); },
    draw(g, dt, playing, paint) {
      // Slow computers get fewer pixels instead of a slower game.
      slow = playing && document.hasFocus() && dt > 0.024 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 90 && sharp > 0.7) { sharp = sharp > 1 ? 1 : 0.7; slow = 0; resize(); }
      const p = g.player, t = (sirens += dt), ease = 1 - Math.exp(-7 * dt), look = still.matches ? 0 : 0.3;
      cam.x += (p.x + p.vx * look - cam.x) * ease; cam.y += (p.y + p.vy * look - cam.y) * ease;
      cam.zoom += ((still.matches ? 1 : 1.06 - Math.min(0.16, p.speed / 3600)) - cam.zoom) * Math.min(1, dt * 2.5);
      cam.shake = Math.max(0, cam.shake - dt * 34);
      const z = scale() * dpr, jx = (Math.random() - 0.5) * cam.shake, jy = (Math.random() - 0.5) * cam.shake;
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0d1228'; c.fillRect(0, 0, canvas.width, canvas.height);
      c.setTransform(z, 0, 0, z, canvas.width / 2 - (cam.x + jx) * z, canvas.height / 2 - (cam.y + jy) * z);
      const hw = canvas.width / 2 / z, hh = canvas.height / 2 / z, near = (x, y, m = 90) => Math.abs(x - cam.x) < hw + m && Math.abs(y - cam.y) < hh + m;
      const clamp = (v) => Math.max(0, Math.min(BLOCKS, v));
      const view = { i0: clamp(Math.floor((cam.x - hw) / CELL)), i1: clamp(Math.ceil((cam.x + hw) / CELL)), j0: clamp(Math.floor((cam.y - hh) / CELL)), j1: clamp(Math.ceil((cam.y + hh) / CELL)) };
      const seen = g.city.blocks.filter((b) => near(b.x + b.size / 2, b.y + b.size / 2, b.size * 0.8));
      const chili = g.power === 'chili' && g.powerLeft > 0;

      const lit = seen.filter((b) => b.zone === 'town' || b.zone === 'coast');
      if (cam.x - hw < 0 || cam.y - hh < 0 || cam.x + hw > SIZE || cam.y + hh > SIZE) beyond(t);
      streets(view); seen.forEach(pavement);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = g.rain ? 0.26 : 0.18;
      for (const b of lit) for (const [x, y] of corners(b)) glow('#ffac4d', x, y, 105);
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      if (playing) { if (p.skid) fx.skid(p); for (const q of g.police.cops) if (q.body.skid) fx.skid(q.body); }
      fx.drawGround(c, g.rain);
      stop(g.order, t);
      for (const k of g.loot.coins) if (near(k.x, k.y, 12)) coin(k, t);
      for (const i of g.loot.items) if (near(i.x, i.y, 60)) item(i, t);
      for (const o of g.cars) if (near(o.x, o.y)) car(o);
      for (const q of g.police.cops) if (near(q.body.x, q.body.y)) patrol(q, t);
      const r = g.rival.body;
      if (near(r.x, r.y)) { rider(r, g.rival.order.phase === 'deliver', t, TITO); c.fillStyle = '#e2c8ff'; c.font = `800 16px ${FONT}`; c.textAlign = 'center'; c.fillText('Tito', r.x, r.y - 28); }
      if (g.cause !== 'wreck') rider(p, g.order.phase === 'deliver', t, paint, chili);
      if (playing) {
        const bx = p.x - Math.cos(p.angle) * 20, by = p.y - Math.sin(p.angle) * 20;
        if (p.boosting) fx.fire(bx, by, 2, 3);
        if (chili) fx.fire(p.x, p.y, 3, 14);
        if (g.hp < DAMAGE.fire) { fx.fire(p.x, p.y, 1, 9); if (Math.random() < 0.5) fx.smoke(p.x, p.y, true); }
        else if (g.hp < DAMAGE.smoke && Math.random() < 0.35) fx.smoke(p.x, p.y);
      }
      for (const b of seen) for (const k of b.trees) plant(c, cam, ZONES[b.zone].plant, k);
      for (const b of lit) for (const [x, y] of corners(b)) { c.fillStyle = '#1a2040'; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill(); c.fillStyle = '#ffe2a6'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
      const tall = seen.flatMap((b) => b.buildings).map((b) => ({ b, d: Math.hypot(b.x + b.w / 2 - cam.x, b.y + b.h / 2 - cam.y) })).sort((a, b) => b.d - a.d);
      for (const { b } of tall) if (b.kind === 'house') building(b, g.rain, t); else solid(c, cam, b);
      fx.drawAir(c, dt); fx.drawTexts(c, dt);

      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (g.rain) weather(still.matches ? 0 : t);
      if (g.power === 'coffee' && g.powerLeft > 0) { c.fillStyle = '#8a5a2a30'; c.fillRect(0, 0, w, h); }
      c.fillStyle = vignette; c.fillRect(0, 0, w, h);
      if (playing) overlay(g, t);
    },
  };
}
