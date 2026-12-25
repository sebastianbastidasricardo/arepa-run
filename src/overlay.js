import { DAMAGE, SIZE } from './config.js';
import { POWERS } from './loot.js';
import { ZONES, zoneAt } from './zones.js';

// Flat drawings on top of the city, shared by both renderers. at(x, y, height) gives the screen position of a place.
const FONT = '"Trebuchet MS","Segoe UI",sans-serif';

export function arepa(c, x, y, r) {
  c.fillStyle = '#c98a35'; c.beginPath(); c.arc(x, y + r * 0.12, r, 0, 7); c.fill();
  c.fillStyle = '#f9dc83'; c.beginPath(); c.arc(x, y - r * 0.05, r * 0.94, 0, 7); c.fill();
  c.strokeStyle = '#8f5520'; c.lineWidth = r / 6; c.lineCap = 'round'; c.beginPath();
  for (const k of [-0.4, 0, 0.4]) { c.moveTo(x - r * 0.55, y + k * r); c.lineTo(x + r * 0.55, y + k * r); }
  c.stroke(); c.lineCap = 'butt';
}

export const icons = {
  chili(c) { c.fillStyle = '#ff3b1f'; c.beginPath(); c.moveTo(-6, -8); c.quadraticCurveTo(12, -9, 11, 3); c.quadraticCurveTo(9, 12, -9, 12); c.quadraticCurveTo(3, 6, -6, -8); c.fill(); c.strokeStyle = '#52d273'; c.lineWidth = 4; c.beginPath(); c.moveTo(-3, -8); c.lineTo(-7, -14); c.stroke(); },
  coffee(c) { c.fillStyle = '#fff4dc'; c.fillRect(-9, -5, 15, 15); c.strokeStyle = '#fff4dc'; c.lineWidth = 3; c.beginPath(); c.arc(7, 2, 5, -1.5, 1.5); c.stroke(); c.fillStyle = '#5a2f12'; c.fillRect(-7, -5, 11, 4); c.strokeStyle = '#ffffffaa'; c.lineWidth = 2; c.beginPath(); c.moveTo(-4, -9); c.lineTo(-4, -14); c.moveTo(2, -9); c.lineTo(2, -14); c.stroke(); },
  magnet(c) { c.strokeStyle = '#ff3f6e'; c.lineWidth = 7; c.beginPath(); c.arc(0, 1, 9, Math.PI, 0, true); c.stroke(); c.fillStyle = '#fff'; c.fillRect(-12.5, -7, 7, 7); c.fillRect(5.5, -7, 7, 7); },
  smoke(c) { c.fillStyle = '#eef2ff'; for (const [x, y, r] of [[-6, 3, 7], [5, 4, 7], [0, -4, 8]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } },
  life(c) { c.fillStyle = '#ff5d8f'; c.beginPath(); c.moveTo(0, 12); c.bezierCurveTo(-20, -2, -9, -15, 0, -5); c.bezierCurveTo(9, -15, 20, -2, 0, 12); c.fill(); },
  wrench(c) { c.fillStyle = '#eafff6'; c.fillRect(-4, -12, 8, 24); c.fillRect(-12, -4, 24, 8); },
};
function weather(c, w, h, t) {
  c.fillStyle = '#0a144038'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c4d4ff70'; c.lineWidth = 1.5; c.beginPath();
  for (let i = 0; i < 150; i++) {
    const x = ((i * 137.5 + t * 160) % (w + 60)) - 30, y = ((i * 251.3 + t * (900 + (i % 5) * 110)) % (h + 60)) - 30;
    c.moveTo(x, y); c.lineTo(x + 4, y + 22);
  }
  c.stroke();
}

function snow(c, w, h, t) {
  c.fillStyle = '#ffffffb0'; c.beginPath();
  for (let i = 0; i < 90; i++) { const x = (i * 137.5 + Math.sin(t + i) * 26 + t * 30) % (w + 20), y = (i * 251.3 + t * (60 + (i % 5) * 18)) % (h + 20), r = 1.2 + (i % 3) * 0.7; c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); }
  c.fill();
}

export function drawTexts(c, texts, at) {
  c.textAlign = 'center'; c.font = `800 23px ${FONT}`; c.lineJoin = 'round';
  for (const t of texts) { const [x, y] = at(t.x, t.y, 40 + t.age * 45); c.globalAlpha = Math.min(1, (1 - t.age) * 2.5); c.strokeStyle = '#0b0e20'; c.lineWidth = 6; c.strokeText(t.words, x, y); c.fillStyle = t.color; c.fillText(t.words, x, y); }
  c.globalAlpha = 1;
}

// What a patrol's network is doing, in words. The numbers come straight from its three outputs.
export const thought = ({ lead, swerve, brake }) => (brake ? 'Braking' : Math.abs(swerve) > 0.45 ? 'Swerving' : lead > 1.4 ? 'Cutting you off' : lead < 0.6 ? 'Right behind you' : 'Chasing');

function drawMinds(c, cops, at) {
  c.textAlign = 'center'; c.lineJoin = 'round'; c.lineCap = 'round';
  for (const { body: b, mind: m, stun } of cops) {
    const [x, y] = at(b.x, b.y, 12), [tx, ty] = at(b.x, b.y, 62);
    c.font = `800 14px ${FONT}`; c.strokeStyle = '#0b1026'; c.lineWidth = 4;
    const words = m ? thought(m) : stun > 0 ? 'Stunned' : 'Lost you';
    c.strokeText(words, tx, ty); c.fillStyle = '#9fe0ff'; c.fillText(words, tx, ty);
    if (!m) continue;
    const reach = Math.min(170, m.far), [ax, ay] = at(b.x + Math.cos(m.heading) * reach, b.y + Math.sin(m.heading) * reach, 12);
    c.strokeStyle = '#9fe0ff'; c.lineWidth = 3; c.setLineDash([9, 8]); c.beginPath(); c.moveTo(x, y); c.lineTo(ax, ay); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.arc(ax, ay, 8, 0, 7); c.stroke();
  }
  c.lineCap = 'butt';
}

export function drawOverlay(c, w, h, g, t, still, at, minds = false) {
  if (g.rain) weather(c, w, h, still ? 0 : t);
  if (!still && zoneAt(g.player.x, g.player.y) === 'snow') snow(c, w, h, t);
  if (g.power === 'coffee' && g.powerLeft > 0) { c.fillStyle = '#8a5a2a30'; c.fillRect(0, 0, w, h); }
  const p = g.player, o = g.order.target, chili = g.power === 'chili' && g.powerLeft > 0;
  if ((p.boosting || chili) && !still) { // speed lines
    c.strokeStyle = chili ? '#ff9a4c66' : '#ffffff38'; c.lineWidth = 2; c.beginPath();
    for (let i = 0; i < 26; i++) { const a = i * 0.2417 * 4 + Math.floor(t * 24) * 1.3, r = Math.max(w, h) * (0.4 + ((i * 7) % 10) * 0.02); c.moveTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); c.lineTo(w / 2 + Math.cos(a) * r * 1.2, h / 2 + Math.sin(a) * r * 1.2); }
    c.stroke();
  }
  if (g.hp < DAMAGE.fire) { c.fillStyle = `rgba(255,40,20,${0.1 + 0.07 * Math.sin(t * 7)})`; c.fillRect(0, 0, w, h); }
  for (const i of g.loot.items) { // what each power-up is
    const [x, y] = at(i.x, i.y, 28); if (x < -40 || y < -40 || x > w + 40 || y > h + 40 || (i.life < 5 && Math.floor(i.life * 6) % 2)) continue;
    c.save(); c.translate(x, y); c.fillStyle = '#11152cd0'; c.strokeStyle = POWERS[i.kind].color; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 21, 0, 7); c.fill(); c.stroke(); icons[i.kind](c); c.restore();
  }
  if (minds) drawMinds(c, g.police.cops, at);
  const [rx, ry] = at(g.rival.body.x, g.rival.body.y, 46); c.fillStyle = '#e8d4ff'; c.strokeStyle = '#1a1030'; c.lineWidth = 4; c.font = `800 15px ${FONT}`; c.textAlign = 'center'; c.strokeText('Tito', rx, ry); c.fillText('Tito', rx, ry);
  const narrow = w <= 620, s = Math.min(160, w * 0.3), k = s / SIZE, x = narrow ? 16 : w - s - 16, y = narrow ? h - s - 30 : 16;
  c.fillStyle = '#0b1026dd'; c.beginPath(); c.roundRect(x - 6, y - 6, s + 12, s + 12, 10); c.fill();
  for (const b of g.city.blocks) { c.fillStyle = b.park ? '#3b8a5f' : ZONES[b.zone].map; c.fillRect(x + b.x * k, y + b.y * k, b.size * k, b.size * k); }
  const dot = (q, color, r) => { c.fillStyle = color; c.beginPath(); c.arc(x + q.x * k, y + q.y * k, r, 0, 7); c.fill(); };
  const color = g.order.phase === 'pickup' ? '#ffc531' : '#5ef0b0';
  for (const i of g.loot.items) dot(i, '#ffffff', 3);
  if (g.heli.on) { c.strokeStyle = '#fff6c8'; c.lineWidth = 1.5; c.beginPath(); c.arc(x + g.heli.light.x * k, y + g.heli.light.y * k, 5, 0, 7); c.stroke(); dot(g.heli, '#ffffff', 2.5); }
  for (const q of g.police.cops) dot(q.body, Math.floor(t * 6) % 2 ? '#ff2d4a' : '#4a86ff', 3.5);
  dot(g.rival.body, '#c792ff', 4); dot(o, color, 5); dot(p, '#ff5a3c', 4.5);
  if (Math.hypot(o.x - p.x, o.y - p.y) > 150) {
    c.save(); c.translate(...at(p.x, p.y)); c.rotate(Math.atan2(o.y - p.y, o.x - p.x));
    c.fillStyle = color; c.strokeStyle = '#0b1026'; c.lineWidth = 5; c.beginPath(); c.moveTo(98, 0); c.lineTo(70, -15); c.lineTo(77, 0); c.lineTo(70, 15); c.closePath(); c.stroke(); c.fill(); c.restore();
  }
}

