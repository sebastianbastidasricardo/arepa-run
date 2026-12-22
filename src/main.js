import { createGame } from './game.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const STEP = 1 / 60;
const renderer = createRenderer($('view')), input = createInput($('view'), $('nitro')), audio = createAudio();
const params = new URLSearchParams(location.search);

// Everyone gets the same city on the same day (UTC).
const today = new Date().toISOString().slice(0, 10);
let daily = false;

const best = {
  key: () => (daily ? `arepa-run-${today}` : 'arepa-run-best'),
  read() { try { return Number(localStorage.getItem(best.key())) || 0; } catch { return 0; } },
  save(n) { try { localStorage.setItem(best.key(), String(n)); } catch { /* private window: keep playing */ } },
};
const newSeed = () => (daily ? Number(today.replaceAll('-', '')) : params.has('seed') ? Number(params.get('seed')) || 1 : Math.floor(Math.random() * 1e9));

let game = createGame(newSeed()), state = 'menu', last = performance.now(), pending = 0, toastTimer;
renderer.snap(game.player);

function toast(text) {
  $('toast').textContent = text; $('toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 1300);
}

function onEvent(name, data) {
  audio.play(name);
  const p = game.player;
  if (name === 'pickup') { toast('Hot and ready!'); renderer.burst(p.x, p.y, '#ffc531'); }
  if (name === 'deliver') { toast(`+${data.points} points, +${data.bonus.toFixed(1)} s`); renderer.burst(p.x, p.y, '#5ef0b0', 24); }
  if (name === 'nearmiss') toast('Close one! Boost up');
  if (name === 'crash') { toast(`Crash! ${data} s lost`); renderer.burst(p.x, p.y, '#ff5a3c', 22); renderer.shake(16); }
  if (name === 'bump') renderer.shake(5);
  if (name === 'rain') toast(data ? 'Rain! The streets are slippery' : 'The rain stopped');
  if (name === 'rival' && data > game.deliveries) toast(`Tito leads with ${data}`);
  if (name === 'upgrade') offer(data);
  if (name === 'over') finish();
}

function offer(list) {
  $('cards').replaceChildren(...list.map((u, i) => {
    const b = document.createElement('button'), text = document.createElement('span');
    b.textContent = `${i + 1}. ${u.name}`; text.textContent = u.text; b.append(text);
    b.addEventListener('click', () => choose(i));
    return b;
  }));
  $('choice').hidden = false;
}
function choose(i) {
  if (state === 'playing' && game.choose(i)) { $('choice').hidden = true; toast(`${game.taken.at(-1)} fitted`); }
}

function showMenu(title, lead, button) {
  $('menu').querySelector('h1').textContent = title; $('lead').textContent = lead; $('play').textContent = button;
  $('menu').hidden = false; $('hud').hidden = true; $('choice').hidden = true; $('nitro').hidden = true; $('play').focus();
}
function resume() {
  audio.start(); state = 'playing';
  $('menu').hidden = true; $('hud').hidden = false; $('choice').hidden = !game.choice; $('nitro').hidden = !matchMedia('(pointer: coarse)').matches;
  $('play').blur();
}
function start(isDaily) {
  daily = isDaily;
  game = createGame(newSeed(), onEvent); renderer.snap(game.player); $('result').hidden = true; pending = 0; resume();
}
function finish() {
  state = 'over';
  const record = game.score > best.read();
  if (record) best.save(game.score);
  const you = game.deliveries, tito = game.rival.deliveries;
  const rows = [['Score', game.score], ['Your deliveries', you], ['Tito’s deliveries', tito], ['Close passes', game.nearMisses]];
  $('result').replaceChildren(...rows.flatMap(([k, v]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = k; d.textContent = v; return [t, d]; }));
  $('result').hidden = false;
  $('best').textContent = `${daily ? 'Best today' : 'Best score'}: ${best.read()}`;
  $('copy').hidden = false;
  const lead = you > tito ? `You beat Tito ${you} to ${tito}. He wants a rematch.` : you === tito ? `A draw, ${you} all. Settle it.` : `Tito won ${tito} to ${you}. He will not stop talking about it.`;
  showMenu(you > tito ? 'You win!' : record ? 'New best!' : 'Kitchen closed', lead, 'Ride again');
}
function pause() {
  if (state !== 'playing') return;
  state = 'paused'; $('result').hidden = true; showMenu('Paused', 'The arepas are getting cold.', 'Keep riding');
}

$('play').addEventListener('click', () => (state === 'paused' ? resume() : start(daily && state === 'over')));
$('daily').addEventListener('click', () => start(true));
$('copy').addEventListener('click', async () => {
  const text = `Arepa Run${daily ? ` ${today}` : ''}: ${game.score} points. Me ${game.deliveries}, Tito ${game.rival.deliveries}. ${location.origin}${location.pathname}`;
  try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Could not copy'; }
  setTimeout(() => { $('copy').textContent = 'Copy result'; }, 1500);
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyP' || e.code === 'Escape') state === 'paused' ? resume() : pause();
  if (/^Digit[1-3]$/.test(e.code)) choose(Number(e.code.at(-1)) - 1);
  if (e.code === 'KeyM') toast(audio.toggle() ? 'Sound off' : 'Sound on');
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function hud() {
  const o = game.order;
  $('time').textContent = Math.ceil(game.time); $('time').classList.toggle('low', game.time < 10);
  $('score').textContent = game.score; $('combo').textContent = `x${game.combo}`;
  $('race').textContent = `${game.deliveries} / ${game.rival.deliveries}`;
  const text = o.phase === 'pickup' ? `Pick up at ${o.kitchen}` : `${o.customer}: “${o.line}”`;
  if ($('order').textContent !== text) $('order').textContent = text;
  $('boost').style.transform = `scaleX(${game.player.boost})`;
}

// Fixed 60 Hz rules, drawn at whatever rate the screen has.
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (state === 'playing') {
    pending += dt;
    while (pending >= STEP && state === 'playing') { game.update(input.read(), STEP); pending -= STEP; }
    hud();
  }
  audio.frame(state === 'playing' && !game.choice, game.player.speed, game.player.boosting, game.time < 10);
  renderer.draw(game, dt, state === 'playing');
  requestAnimationFrame(frame);
}
if (best.read()) $('best').textContent = `Best score: ${best.read()}`;
if (params.has('debug')) window.arepaRun = { renderer, get game() { return game; }, get state() { return state; } };
requestAnimationFrame(frame);
