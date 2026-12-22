// Rocks, mountains, huts, trees and the player's vehicles. Everything is drawn with shapes.
const oval = (c, color, x, y, rx, ry = rx) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
const box = (c, color, x, y, w, h, r = 2) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };

// Height comes from stacked slices, each one a bit further from the camera and often smaller.
const SLICES = {
  mesa: { colors: ['#6e3320', '#8f4427', '#a9532f', '#8f4427', '#bd6638', '#a9532f', '#cf7a45', '#e09a62'], size: (t) => 1 - Math.floor(t * 4) * 0.09, rise: 1 },
  peak: { colors: ['#3d4a66', '#4a5977', '#586a8b', '#67799b', '#8093b5', '#b9c9e2', '#dfe9f7', '#ffffff'], size: (t) => 1 - t * 0.86, rise: 1.25 },
  hut: { colors: ['#5b3a22', '#6d4629', '#a87a3d', '#b98a48', '#c99a55', '#d8ab63', '#e5bd76', '#f0cf8d'], size: (t) => (t < 0.25 ? 0.72 : 1.08 - t), rise: 0.6 },
};
export function solid(c, cam, b) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, at = (k) => [cx + (cx - cam.x) * k, cy + (cy - cam.y) * k];
  if (b.kind === 'grove') {
    box(c, '#16331f', b.x + 2, b.y + 2, b.w - 4, b.h - 4, 12);
    const n = Math.max(1, Math.round(b.w / 62)), m = Math.max(1, Math.round(b.h / 62));
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const x = b.x + ((i + 0.5) * b.w) / n, y = b.y + ((j + 0.5) * b.h) / m, k = 0.09 + ((b.lights >> ((i * 3 + j) % 14)) & 3) * 0.035, r = Math.min(b.w / n, b.h / m) * 0.56;
      const X = x + (x - cam.x) * k, Y = y + (y - cam.y) * k;
      c.strokeStyle = '#4a3220'; c.lineWidth = 8; c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke();
      for (let l = 0; l < 5; l++) { const a = l * 1.257 + b.lights; oval(c, '#1b5a31', X + Math.cos(a) * r * 0.5, Y + Math.sin(a) * r * 0.5, r * 0.62); }
      oval(c, '#2b8045', X - 3, Y - 4, r * 0.72); oval(c, '#4eb060', X - 6, Y - 8, r * 0.36);
    }
    return;
  }
  const { colors, size, rise } = SLICES[b.kind];
  colors.forEach((color, n) => {
    const t = n / (colors.length - 1), [x, y] = at(b.height * rise * t), s = size(t) * 0.53;
    c.fillStyle = color; c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3, wide = b.kind === 'hut' ? 1 : 0.88 + ((b.lights >> i) & 1) * 0.12;
      // A rounded square fills its solid block, so what you see is what you hit.
      const k = wide / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.7;
      c.lineTo(x + Math.cos(a) * b.w * s * k, y + Math.sin(a) * b.h * s * k);
    }
    c.fill();
  });
}

export function plant(c, cam, kind, t) {
  if (kind === 'cactus') {
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [color, wide, o] of [['#5a3a2466', 12, 5], ['#245c3c', 12, 0], ['#3f9460', 6, -1]]) {
      c.strokeStyle = color; c.lineWidth = wide; c.beginPath(); c.moveTo(t.x + o, t.y + t.r + o); c.lineTo(t.x + o, t.y - t.r + o);
      c.moveTo(t.x + o, t.y + 5 + o); c.lineTo(t.x - 14 + o, t.y + 3 + o); c.lineTo(t.x - 14 + o, t.y - 8 + o); c.moveTo(t.x + o, t.y - 1 + o); c.lineTo(t.x + 13 + o, t.y - 2 + o); c.lineTo(t.x + 13 + o, t.y - 12 + o); c.stroke();
    }
    c.lineCap = 'butt'; return;
  }
  const lift = kind === 'palm' ? 0.13 : 0.09, x = t.x + (t.x - cam.x) * lift, y = t.y + (t.y - cam.y) * lift;
  oval(c, '#0a1f1955', t.x + 5, t.y + 7, t.r);
  c.strokeStyle = kind === 'palm' ? '#a9794a' : '#5b3b22'; c.lineWidth = 5; c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(x, y); c.stroke();
  if (kind === 'palm') {
    c.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785 + t.r, r = t.r * 1.45; c.strokeStyle = i % 2 ? '#2f9a5d' : '#46bd72'; c.lineWidth = 6;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, x + Math.cos(a + 0.35) * r, y + Math.sin(a + 0.35) * r); c.stroke();
    }
    c.lineCap = 'butt'; oval(c, '#7a4b24', x, y, 4); return;
  }
  if (kind === 'pine') {
    ['#1c4a43', '#2c6a5c', '#8fb5c0', '#f4f9ff'].forEach((color, n) => {
      const r = t.r * (1.15 - n * 0.3), k = lift * (0.6 + n * 0.45), X = t.x + (t.x - cam.x) * k, Y = t.y + (t.y - cam.y) * k;
      c.fillStyle = color; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * 0.3927, q = i % 2 ? r * 0.68 : r; c.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); } c.fill();
    });
    return;
  }
  for (const [k, d, color] of [[1.1, 0, '#1d5f41'], [0.82, -2, '#2f8a58'], [0.46, -5, '#5cc07c']]) oval(c, color, x + d, y + d, t.r * k);
}

// Vehicles face right. arepa() draws the order in the box when there is one.
export function vehicle(c, v, dark, lean, carrying, arepa) {
  const wheels = (list) => { for (const [x, y, w = 11, h = 6] of list) box(c, '#0c0f1f', x - w / 2, y - h / 2, w, h); };
  const lamps = (x, y) => { box(c, '#fffbe0', x - 3, -y - 2.5, 4, 5, 1); box(c, '#fffbe0', x - 3, y - 2.5, 4, 5, 1); };
  const person = (x) => { oval(c, v.jacket, x, lean * 3, 7, 9); oval(c, '#fff4dc', x + 2, lean * 3, 6.4); c.fillStyle = '#20264a'; c.beginPath(); c.arc(x + 4, lean * 3, 4.6, -1, 1); c.fill(); };
  const load = (x) => { box(c, '#6d2413', x - 8, -9, 15, 18, 3); box(c, '#b5452a', x - 7, -8, 13, 14); if (carrying) arepa(x, -1, 5.5); };
  if (v.kind === 'trike') {
    wheels([[-15, -13], [-15, 13], [17, 0, 12, 6]]);
    box(c, dark, -23, -11, 24, 23, 4); box(c, v.paint, -22, -11, 22, 20, 3); load(-11);
    box(c, v.paint, 0, -4, 18, 8, 4); c.strokeStyle = '#dfe4f5'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(13, -10); c.lineTo(13, 10); c.stroke(); lamps(20, 1); person(4);
  } else if (v.kind === 'buggy') {
    wheels([[-14, -13, 14, 9], [-14, 13, 14, 9], [14, -12, 12, 8], [14, 12, 12, 8]]);
    box(c, dark, -21, -9, 42, 19, 6); box(c, v.paint, -20, -9, 40, 16, 5); load(-12); person(3);
    c.strokeStyle = '#e8edf8'; c.lineWidth = 2.4; c.strokeRect(-4, -9, 15, 18); lamps(21, 6);
  } else if (v.kind === 'racer') {
    wheels([[-14, -11, 11, 5], [-14, 11, 11, 5], [13, -11, 11, 5], [13, 11, 11, 5]]);
    c.fillStyle = dark; c.beginPath(); c.moveTo(-23, -11); c.lineTo(10, -11); c.quadraticCurveTo(26, -8, 26, 0); c.quadraticCurveTo(26, 8, 10, 11); c.lineTo(-23, 11); c.fill();
    c.fillStyle = v.paint; c.beginPath(); c.moveTo(-22, -10); c.lineTo(9, -10); c.quadraticCurveTo(24, -7, 24, -1); c.quadraticCurveTo(24, 6, 9, 8.5); c.lineTo(-22, 8.5); c.fill();
    box(c, '#ffffffcc', -22, -3, 45, 1.8, 0); box(c, '#ffffffcc', -22, 1, 45, 1.8, 0);
    box(c, '#141a36', -9, -8, 19, 15, 6); box(c, dark, -25, -12, 5, 24); lamps(20, 7); if (carrying) arepa(-2, 0, 6);
  } else if (v.kind === 'truck') {
    wheels([[-14, -14], [-14, 14], [14, -14], [14, 14]]);
    box(c, dark, -26, -13, 52, 27, 4); box(c, v.paint, -25, -13, 34, 24, 3); box(c, v.jacket, 10, -12, 15, 22, 5); box(c, '#141a36', 15, -9, 6, 16, 2);
    for (let i = 0; i < 5; i++) box(c, i % 2 ? '#ffffff' : v.jacket, -24 + i * 6.4, 9, 6.4, 6, 1); // awning
    arepa(-9, -2, carrying ? 9 : 6); lamps(26, 8);
  } else {
    wheels([[-15.5, 0, 9, 5], [16.5, 0, 9, 5]]);
    box(c, dark, -18, -5.5, 36, 11, 5); box(c, v.paint, -17, -5, 34, 8, 4);
    c.strokeStyle = '#dfe4f5'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(11, -11); c.quadraticCurveTo(14, 0, 11, 11); c.stroke(); oval(c, '#fffbe0', 17, 0, 3);
    c.strokeStyle = v.jacket; c.lineWidth = 4.5; c.beginPath(); c.moveTo(0, -7); c.lineTo(10, -9); c.moveTo(0, 7); c.lineTo(10, 9); c.stroke(); person(0); load(-14);
  }
}
