import { SIDEWALK, SIZE } from '../config.js';
import { ZONES } from '../zones.js';

// Material numbers used by the shader.
export const M = { matte: 0, wall: 1, paint: 2, glow: 3, glass: 4, leaves: 5, rock: 6, snowRock: 7, ground: 8, walk: 9, park: 10, water: 11, sign: 12, lamp: 13 };
export const WORDS = [['AREPAS', '#ffb02e'], ['SALSA', '#ff4f8b'], ['CAFÉ', '#5fe3ff'], ['24 HORAS', '#8dff8a'], ['JUGOS', '#ff8a3d'], ['HOTEL', '#c08bff'], ['PANADERÍA', '#ffe08a'], ['MÚSICA', '#ff6bd0']];
const cache = new Map();
export function rgb(hex) { // screen colour to linear light
  let c = cache.get(hex);
  if (!c) { const n = parseInt(hex.slice(1), 16); c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255) ** 2.2); cache.set(hex, c); }
  return c;
}
const GREY = rgb('#8a90a0'), DARK = rgb('#1a1d28'), BLACK = rgb('#101218'), WHITE = rgb('#eef2fa');

function house(B, b) {
  const cx = b.x + b.w / 2, cz = b.y + b.h / 2, w = b.w - 3, d = b.h - 3, H = 40 + b.height * 175 + (b.zone === 'town' && b.lights % 5 === 0 ? 28 : 0), color = rgb(b.color), s = b.lights % 97;
  B.add('box', cx, 0, cz, w, H, d, 0, color, M.wall, s);
  if (b.zone === 'snow' || (b.zone === 'coast' && b.lights % 2)) { B.add('roof', cx, H, cz, w + 9, 24, d + 9, 0, b.zone === 'snow' ? WHITE : rgb('#c4553a'), M.matte); return; }
  const trim = color.map((v) => v * 1.25 + 0.02);
  for (const [x, z, sx, sz] of [[cx, cz - d / 2, w + 3, 4], [cx, cz + d / 2, w + 3, 4], [cx - w / 2, cz, 4, d + 3], [cx + w / 2, cz, 4, d + 3]]) B.add('box', x, H - 2, z, sx, 7, sz, 0, trim, M.matte);
  B.add('box', cx - w * 0.25, H, cz + d * 0.2, 17, 9, 13, 0, GREY, M.matte); B.add('tube', cx - w * 0.25, H + 9, cz + d * 0.2, 9, 1, 9, 0, DARK, M.matte);
  if (b.tank) { B.add('tube', cx + w * 0.22, H, cz - d * 0.2, 20, 18, 20, 0, rgb('#2f5fae'), M.paint); B.add('cone', cx + w * 0.22, H + 18, cz - d * 0.2, 21, 5, 21, 0, rgb('#26508f'), M.matte); }
  else if (H > 80) { B.add('box', cx + w * 0.2, H, cz, 1.5, 30, 1.5, 0, GREY, M.matte); B.add('ball', cx + w * 0.2, H + 31, cz, 4, 4, 4, 0, rgb('#ff2f2f'), M.glow); }
  if (b.sign && b.lights % 3 !== 1) { const k = Math.min(w * 0.86, 86); B.add('box', cx, 17, cz + d / 2 + 2, k, 15, 4, 0, DARK, M.sign, b.lights % 8); }
  B.add('box', cx, 13.5, cz + d / 2 + 4, w * 0.92, 2, 9, 0, rgb(WORDS[(b.lights >> 3) % 8][1]), M.matte);
}

function tree(B, x, z, r, seed = 0) {
  const g = [rgb('#2c6b38'), rgb('#3d8446'), rgb('#275c3a')][seed % 3], h = r * 1.7;
  B.add('tube', x, 0, z, r * 0.32, h, r * 0.32, 0, rgb('#5a3d28'), M.matte); B.add('ball', x, h + r * 0.35, z, r * 2.1, r * 1.7, r * 2.1, seed, g, M.leaves);
  B.add('ball', x + r * 0.45, h + r * 0.8, z - r * 0.3, r * 1.35, r * 1.2, r * 1.35, seed, g, M.leaves); B.add('ball', x - r * 0.5, h + r * 0.1, z + r * 0.4, r * 1.2, r * 1.1, r * 1.2, seed, g, M.leaves);
}
const PLANTS = {
  tree: (B, t) => tree(B, t.x, t.y, t.r, Math.round(t.x)),
  pine(B, t) { B.add('tube', t.x, 0, t.y, 5, 14, 5, 0, rgb('#4d3524'), M.matte); [[2.5, 8, 26], [1.95, 24, 23], [1.3, 39, 20]].forEach(([k, y, h], i) => { B.add('cone', t.x, y, t.y, t.r * k, h, t.r * k, i, rgb('#24564a'), M.leaves); B.add('cone', t.x, y + h * 0.42, t.y, t.r * k * 0.62, h * 0.62, t.r * k * 0.62, i, WHITE, M.matte); }); },
  palm(B, t) { const h = 40 + t.r; B.add('tube', t.x, 0, t.y, 5, h, 5, 0, rgb('#8a6440'), M.matte); for (let i = 0; i < 9; i++) B.add('leaf', t.x, h, t.y, t.r * 1.9, t.r * 1.6, t.r * 1.9, i * 0.698 + t.r, rgb(i % 2 ? '#2f8a4c' : '#46a55c'), M.leaves); B.add('ball', t.x, h - 2, t.y, 8, 7, 8, 0, rgb('#6b4423'), M.matte); },
  cactus(B, t) { const g = rgb('#3f8a58'), h = t.r * 2; B.add('tube', t.x, 0, t.y, 9, h, 9, 0, g, M.leaves); B.add('ball', t.x, h, t.y, 9, 9, 9, 0, g, M.leaves); for (const [d, y] of [[-10, 0.35], [10, 0.5]]) { B.add('box', t.x + d / 2, h * y, t.y, 10, 5, 5, 0, g, M.leaves); B.add('tube', t.x + d, h * y, t.y, 6, h * 0.42, 6, 0, g, M.leaves); B.add('ball', t.x + d, h * (y + 0.42), t.y, 6, 6, 6, 0, g, M.leaves); } },
};
const SOLIDS = {
  house,
  mesa(B, b) { B.add('mesa', b.x + b.w / 2, 0, b.y + b.h / 2, b.w, 50 + b.height * 190, b.h, 0, rgb(['#b9592f', '#c86d3a', '#a84e2c'][b.lights % 3]), M.rock); },
  peak(B, b) { B.add('peak', b.x + b.w / 2, 0, b.y + b.h / 2, b.w, 75 + b.height * 230, b.h, 0, rgb('#5b6478'), M.snowRock); },
  hut(B, b) { const cx = b.x + b.w / 2, cz = b.y + b.h / 2; B.add('box', cx, 0, cz, b.w * 0.8, 26, b.h * 0.8, 0, rgb('#e8d3a4'), M.wall, b.lights % 97); B.add('roof', cx, 22, cz, b.w, 44, b.h, 0, rgb('#b98a4a'), M.leaves); },
  grove(B, b) { const n = Math.max(1, Math.round(b.w / 58)), m = Math.max(1, Math.round(b.h / 58)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const s = (b.lights >> ((i * 3 + j) % 13)) & 7; tree(B, b.x + ((i + 0.5) * b.w) / n, b.y + ((j + 0.5) * b.h) / m, 21 + s * 1.3, s); } },
};

export function buildScene(B, city) {
  B.clear(); B.add('box', SIZE / 2, -1, SIZE / 2, SIZE + 5000, 1, SIZE + 5000, 0, GREY, M.ground);
  for (const b of city.blocks) {
    const z = ZONES[b.zone], cx = b.x + b.size / 2, cz = b.y + b.size / 2;
    B.add('box', cx, 0, cz, b.size, 2.5, b.size, 0, rgb(z.edge), M.walk);
    if (b.park) {
      B.add('box', cx, 0, cz, b.size - 12, 3.2, b.size - 12, 0, rgb(z.park), M.park);
      if (b.zone !== 'desert') { B.add('tube', cx, 0, cz, 92, 3.8, 64, 0.4, rgb('#b9ae98'), M.matte); B.add('tube', cx, 0, cz, 84, 4.2, 56, 0.4, rgb(b.zone === 'snow' ? '#9fcfe6' : '#1d6d86'), M.water); }
      for (const t of b.trees) PLANTS[z.plant](B, t);
    }
    for (const k of b.buildings) SOLIDS[k.kind](B, { ...k, zone: b.zone });
    for (const [x, y, a] of [[b.x + 1, b.y + 1, -2.36], [b.x + b.size - 1, b.y + 1, -0.78], [b.x + 1, b.y + b.size - 1, 2.36], [b.x + b.size - 1, b.y + b.size - 1, 0.78]]) {
      B.add('tube', x, 0, y, 2.6, 46, 2.6, 0, DARK, M.matte); B.add('box', x + Math.cos(a) * 6, 45, y + Math.sin(a) * 6, 14, 1.6, 2, a, DARK, M.matte); B.add('ball', x + Math.cos(a) * 11, 44, y + Math.sin(a) * 11, 6, 3.5, 6, 0, rgb('#ffcf8a'), M.lamp);
    }
    if (!b.park && b.zone === 'town') { B.add('tube', b.x + SIDEWALK / 2, 2, b.y + b.size * 0.3, 5, 8, 5, 0, rgb('#c23b2c'), M.paint); B.add('box', b.x + b.size * 0.7, 2, b.y + b.size - 5, 18, 5, 5, 0, rgb('#7a5233'), M.matte); }
  }
  B.upload();
}

// Parts are placed along the vehicle: forward, side, height.
function placer(B, x, y, angle, k = 1) {
  const c = Math.cos(angle) * k, s = Math.sin(angle) * k;
  return (mesh, f, side, h, sf, sh, ss, color, material, seed) => B.add(mesh, x + c * f - s * side, h * k, y + s * f + c * side, sf * k, sh * k, ss * k, angle, color, material, seed);
}
const HEAD = rgb('#fff3cf'), TAIL = rgb('#ff2a22');
export function car(B, x, y, angle, hex, kind = 'car', flip = 0) {
  const p = placer(B, x, y, angle), c = rgb(hex);
  for (const f of [-14, 14]) for (const s of [-11, 11]) { p('wheel', f, s, 4.5, 9.5, 9.5, 4, BLACK, M.matte); p('wheel', f, s, 4.5, 5, 5, 4.4, GREY, M.paint); }
  p('body', 0, 0, 2.5, 47, 10.5, 24, c, M.paint); p('cab', -3, 0, 12, 27, 8, 20, BLACK, M.glass); p('body', -3, 0, 18.6, 19, 2, 15.5, c, M.paint);
  p('box', 23, 0, 3, 2, 3, 20, DARK, M.matte); p('box', -23, 0, 3, 2, 3, 20, DARK, M.matte);
  for (const s of [-8, 8]) { p('box', 22.6, s, 7.4, 2, 2.6, 5, HEAD, M.glow); p('box', -22.8, s, 7.8, 1.5, 2.4, 5, TAIL, M.glow); p('box', 6, s * 1.55, 12, 3, 2, 3, c, M.paint); }
  if (kind === 'taxi') p('box', -3, 0, 20.4, 5, 4, 11, rgb('#fff0a0'), M.glow);
  if (kind === 'patrol') {
    const blue = rgb('#17307f'); p('box', 14, 0, 9.6, 15, 3, 20.5, blue, M.paint); p('box', 0, 0, 5.5, 18, 4, 24.6, blue, M.paint); p('box', 25, 0, 3, 3, 8, 16, BLACK, M.matte);
    p('box', -3, -5, 20.5, 5, 3.6, 9, flip ? rgb('#ff1530') : rgb('#40080f'), flip ? M.glow : M.glass); p('box', -3, 5, 20.5, 5, 3.6, 9, flip ? rgb('#081440') : rgb('#1f55ff'), flip ? M.glass : M.glow);
  }
}
export function helicopter(B, h, height, t) {
  const p = placer(B, h.x, h.y, h.angle), at = (v) => height + v, navy = rgb('#1c2f73');
  p('ball', 0, 0, at(0), 62, 32, 32, navy, M.paint); p('ball', 16, 0, at(1), 34, 26, 28, BLACK, M.glass); p('box', -48, 0, at(1), 56, 7, 7, navy, M.paint); p('box', -74, 0, at(3), 9, 22, 3, WHITE, M.paint); p('box', 0, 0, at(-3), 40, 4, 32.6, WHITE, M.paint);
  p('tube', 0, 0, at(14), 5, 9, 5, GREY, M.paint); for (const s of [-12, 12]) { p('box', 2, s, at(-24), 48, 2.4, 2.4, DARK, M.matte); for (const f of [-12, 14]) p('box', f, s, at(-23), 2, 12, 2, DARK, M.matte); }
  for (const a of [0, Math.PI / 2]) B.add('box', h.x, at(23), h.y, 136, 1.2, 7, t * 27 + a, GREY, M.matte);
  p('wheel', -76, 4, at(8), 18, 18, 1.4, GREY, M.paint); p('ball', 20, 0, at(-17), 9, 9, 9, HEAD, M.glow);
  p('ball', -78, 0, at(26), 4, 4, 4, Math.floor(t * 5) % 2 ? TAIL : DARK, M.glow);
}
export function arepa(B, x, y, h, r, turn = 0) {
  B.add('tube', x, h, y, r * 2, r * 0.42, r * 2, turn, rgb('#d9963a'), M.matte); B.add('ball', x, h + r * 0.4, y, r * 1.96, r * 0.5, r * 1.96, turn, rgb('#f7d277'), M.matte);
  for (const k of [-0.42, 0, 0.42]) B.add('box', x - Math.sin(turn) * k * r, h + r * 0.56, y + Math.cos(turn) * k * r, r * 1.2, r * 0.12, r * 0.14, turn, rgb('#6e3a14'), M.matte);
}
export function vehicle(B, b, v, carrying) {
  const K = v.kind === 'scooter' || v.kind === 'trike' ? 1.3 : 1.12, p = placer(B, b.x, b.y, b.angle, K), c = rgb(v.paint), j = rgb(v.jacket), lean = b.lean * 4;
  const wheel = (f, s, d, w) => { p('wheel', f, s, d / 2, d, d, w, BLACK, M.matte); p('wheel', f, s, d / 2, d * 0.5, d * 0.5, w + 0.6, GREY, M.paint); };
  const lamp = (f, s, h) => { p('ball', f, s, h, 4, 4, 5, HEAD, M.glow); };
  const rider = (f, h) => {
    p('ball', f, lean * 0.5, h + 6, 10, 14, 13, j, M.matte); p('ball', f + 1, lean, h + 17, 11, 11, 11, WHITE, M.paint); p('ball', f + 3.4, lean, h + 17, 8, 5, 9.4, BLACK, M.glass);
    for (const s of [-6, 6]) { p('box', f + 6, s * 1.1 + lean * 0.4, h + 7, 11, 3.4, 3.4, j, M.matte); p('box', f + 4, s * 0.8, h - 3, 12, 4.5, 4, DARK, M.matte); }
  };
  const load = (f, h) => { p('box', f, 0, h, 17, 14, 17, rgb('#b5402a'), M.matte); p('box', f, 0, h + 14, 18, 2, 18, rgb('#ffc531'), M.matte); if (carrying) arepa(B, b.x + Math.cos(b.angle) * f * K, b.y + Math.sin(b.angle) * f * K, (h + 16.5) * K, 7 * K, b.angle); };
  if (v.kind === 'trike') {
    for (const s of [-12, 12]) wheel(-15, s, 13, 4); wheel(17, 0, 13, 4); p('box', -13, 0, 6, 25, 4, 22, c, M.paint); load(-14, 10); p('body', 6, 0, 5, 20, 9, 9, c, M.paint); p('box', 14, 0, 18, 2, 2, 22, GREY, M.paint); lamp(20, 0, 13); rider(2, 14);
  } else if (v.kind === 'buggy') {
    for (const s of [-13, 13]) { wheel(-14, s, 16, 8); wheel(15, s, 14, 6); } p('body', 0, 0, 7, 43, 8, 18, c, M.paint); rider(1, 11);
    for (const s of [-8, 8]) { p('box', -7, s, 14, 2, 18, 2, GREY, M.paint); p('box', 8, s, 14, 2, 15, 2, GREY, M.paint); p('box', 0, s, 31, 17, 2, 2, GREY, M.paint); lamp(21, s * 0.8, 12); } load(-15, 14);
  } else if (v.kind === 'racer') {
    for (const s of [-10.5, 10.5]) { wheel(-14, s, 11, 5); wheel(14, s, 10.5, 5); } p('body', 0, 0, 2, 50, 8.5, 23, c, M.paint); p('cab', -3, 0, 9.5, 24, 6.5, 18, BLACK, M.glass); p('box', 0, 0, 9.7, 48, 1.2, 4, WHITE, M.paint);
    for (const s of [-9, 9]) { p('box', -22, s, 10, 2, 7, 2, DARK, M.matte); lamp(23, s * 0.85, 6.5); p('box', -24.6, s * 0.8, 6, 1.5, 2, 5, TAIL, M.glow); } p('box', -23, 0, 16, 7, 1.6, 25, c, M.paint); if (carrying) arepa(B, b.x, b.y, 19, 7, b.angle);
  } else if (v.kind === 'truck') {
    for (const f of [-15, 15]) for (const s of [-12, 12]) wheel(f, s, 11, 4.5); p('box', -7, 0, 5, 37, 27, 25, c, M.paint); p('body', 18, 0, 4, 17, 17, 24, j, M.paint); p('box', 25.4, 0, 12, 2, 7, 19, BLACK, M.glass);
    p('box', -7, 13, 16, 24, 10, 1.5, HEAD, M.glow); for (let i = 0; i < 5; i++) p('box', -17 + i * 5, 16, 26, 5, 1.6, 8, i % 2 ? WHITE : j, M.matte); for (const s of [-9, 9]) { lamp(26.5, s, 8); p('box', -26, s, 8, 1.5, 3, 4, TAIL, M.glow); } arepa(B, b.x - Math.cos(b.angle) * 8, b.y - Math.sin(b.angle) * 8, 37, carrying ? 12 : 9, b.angle);
  } else {
    wheel(-15, 0, 12, 4.5); wheel(16, 0, 12, 4.5); p('body', -5, 0, 7, 28, 8, 11, c, M.paint); p('body', 11, 0, 6, 7, 18, 12, c, M.paint); p('box', 11, 0, 23, 2, 2, 23, GREY, M.paint); p('box', 3, 0, 5, 16, 2, 10, DARK, M.matte); p('box', -20, 0, 9, 1.5, 3, 6, TAIL, M.glow);
    lamp(15, 0, 21); rider(0, 15); load(-16, 15);
  }
}
