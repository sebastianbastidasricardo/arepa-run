import { createGame } from './game.js';
import { createRenderer } from './render.js';
import { createRenderer3D } from './three-d/render3d.js';
import { think } from './brain.js';
import { WEIGHTS } from './brain-weights.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { POWERS } from './loot.js';
import { buySpare, emptyGarage, pick, SPARE_PRICE, VEHICLES } from './garage.js';
import { ZONES } from './zones.js';
import { createCoach } from './coach.js';
import { nextGoal, verdict } from './ending.js';

const $ = (id) => document.getElementById(id);
const STEP = 1 / 60;
const params = new URLSearchParams(location.search);
// 3D when the browser can, the flat version when it cannot or with ?flat.
const renderer = (!params.has('flat') && createRenderer3D($('view'), $('over'))) || createRenderer($('over'));
const input = createInput($('over'), $('nitro')), audio = createAudio();

// Everyone gets the same city on the same day (UTC).
const today = new Date().toISOString().slice(0, 10);
let daily = false;

const best = {
  key: () => (daily ? `arepa-run-${today}` : 'arepa-run-best'),
  read() { try { return Number(localStorage.getItem(best.key())) || 0; } catch { return 0; } },
  save(n) { try { localStorage.setItem(best.key(), String(n)); } catch { /* private window: keep playing */ } },
};
const garage = {
  data: emptyGarage(),
  load() { try { const g = JSON.parse(localStorage.getItem('arepa-run-garage')); if (Array.isArray(g?.owned) && Number.isFinite(g.coins)) garage.data = { ...emptyGarage(), ...g }; } catch { /* start with an empty garage */ } },
  save(g) { garage.data = g; try { localStorage.setItem('arepa-run-garage', JSON.stringify(g)); } catch { /* not saved in a private window */ } },
  get vehicle() { return daily ? VEHICLES[0] : VEHICLES.find((v) => v.id === garage.data.ride) ?? VEHICLES[0]; },
  show() {
    const { coins, owned, ride, spare } = garage.data;
    const option = (color, title, text, pressed, disabled, next) => {
      const b = document.createElement('button'), dot = document.createElement('i'), name = document.createElement('b'), note = document.createElement('small');
      dot.style.background = color; name.textContent = title; note.textContent = text; b.append(dot, name, note);
      b.setAttribute('aria-pressed', String(pressed)); b.disabled = disabled;
      b.addEventListener('click', () => { const g = next(); if (g) { garage.save(g); garage.show(); } });
      return b;
    };
    $('wallet').textContent = `${coins} coins`;
    $('rides').replaceChildren(
      ...VEHICLES.map((v) => { const mine = owned.includes(v.id); return option(v.paint, mine ? v.name : `${v.name}, ${v.price}`, v.text, ride === v.id, !mine && coins < v.price, () => pick(garage.data, v.id)); }),
      option('#ff5d8f', spare ? 'Extra life ready' : `Extra life, ${SPARE_PRICE}`, 'For your next run', Boolean(spare), !spare && coins < SPARE_PRICE, () => buySpare(garage.data)),
    );
  },
};
garage.load(); garage.show();

const touch = matchMedia('(pointer: coarse)').matches;
const lessons = {
  read() { try { return JSON.parse(localStorage.getItem('arepa-run-lessons')) ?? []; } catch { return []; } },
  save(list) { try { localStorage.setItem('arepa-run-lessons', JSON.stringify(list)); } catch { /* the hints come back next time */ } },
};
let coach = createCoach(), hint = null;
function teach(dt) {
  const now = coach.next(game, dt);
  if (now === hint) return;
  if (hint && hint.id !== 'move') lessons.save(coach.learned);
  hint = now; $('coach').hidden = !now;
  if (now) $('coach').replaceChildren(...((touch && now.touch) || now.keys).map((part) => { const el = document.createElement(part.key ? 'kbd' : 'span'); el.textContent = part.key ?? part; return el; }));
}

// The AI view draws what each patrol's network decides. It opens by itself for a moment when the first patrol arrives.
const PEEK = 9;
let mind = false, peek = null;
function setMind(on) { mind = on; peek = 0; $('mind').setAttribute('aria-pressed', String(on)); }
function showMind(dt) {
  if (peek === null && game.police.cops.length) { peek = PEEK; toast('Police! They learned to chase you by playing'); }
  if (peek > 0) peek = Math.max(0, peek - dt);
  return mind || peek > 0;
}

const newSeed = () => (daily ? Number(today.replaceAll('-', '')) : params.has('seed') ? Number(params.get('seed')) || 1 : Math.floor(Math.random() * 1e9));

// Behind the menu, Tito's network plays the real game by itself.
const demoEvent = (name, data) => { if (name === 'explosion') renderer.fx.explode(data.x, data.y, data.size); };
const newDemo = () => createGame(Math.floor(Math.random() * 1e9), demoEvent);
function playDemo() {
  if (game.over) { game = newDemo(); renderer.snap(game.player); }
  if (game.choice) game.choose(0);
  game.update(think(WEIGHTS, game.player, game.order.target, game.cars), STEP);
}

let view = false;
let game = newDemo(), state = 'menu', waiting = false, last = performance.now(), pending = 0, freeze = 0, toastTimer;
renderer.snap(game.player);

function toast(text) {
  $('toast').textContent = text; $('toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 1300);
}

function onEvent(name, data) {
  audio.play(name);
  const p = game.player, fx = renderer.fx;
  if (name === 'pickup') { toast('Hot and ready!'); fx.burst(p.x, p.y, '#ffc531', 20); }
  if (name === 'deliver') { toast(`+${data.points} points, +${data.bonus.toFixed(1)} s`); fx.burst(p.x, p.y, '#5ef0b0', 40); fx.text(p.x, p.y, `+${data.points}`, '#5ef0b0'); }
  if (name === 'nearmiss') fx.text(p.x, p.y, 'Close!', '#ffffff');
  if (name === 'crash') { toast(`Crash! ${data} s lost`); fx.burst(p.x, p.y, '#ffb347', 34); renderer.shake(17); freeze = 0.06; }
  if (name === 'ram') { fx.burst(data.x, data.y, '#9fc4ff', 26); fx.text(p.x, p.y, 'Rammed!', '#ff6b6b'); renderer.shake(13); freeze = 0.04; }
  if (name === 'coin') { fx.burst(data.x, data.y, '#ffd23f', 5); }
  if (name === 'power') { toast(`${POWERS[data].name}! ${POWERS[data].text}`); fx.burst(p.x, p.y, POWERS[data].color, 36); if (data === 'smoke') for (let i = 0; i < 40; i++) fx.smoke(p.x + (Math.random() - 0.5) * 130, p.y + (Math.random() - 0.5) * 130); }
  if (name === 'explosion') { fx.explode(data.x, data.y, data.size); renderer.shake(24 * data.size * Math.max(0.15, 1 - Math.hypot(data.x - p.x, data.y - p.y) / 900)); freeze = 0.05; }
  if (name === 'takedown') { toast('Police wrecked!'); fx.text(data.x, data.y, `+${data.points}`, '#6ea0ff'); }
  if (name === 'smash') fx.text(data.x, data.y, `+${data.points}`, '#ff9a4c');
  if (name === 'revive') { toast('Extra life! Go, go, go!'); freeze = 0.15; }
  if (name === 'mission') { toast(`Mission done! +${data.prize.coins} coins, +${data.prize.seconds} s`); fx.burst(p.x, p.y, '#6fe0ff', 46); }
  if (name === 'heli') toast('Helicopter! Stay out of the light');
  if (name === 'zone') toast(ZONES[data].name);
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
  $('menu').hidden = false; $('hud').hidden = true; $('choice').hidden = true; garage.show(); $('garage').hidden = state === 'paused'; $('nitro').hidden = $('mind').hidden = $('coach').hidden = true; hint = null; $('copy').hidden = state !== 'over'; $('play').focus();
}
function resume() {
  audio.start(); state = 'playing';
  $('menu').hidden = true; $('hud').hidden = false; $('choice').hidden = !game.choice; $('nitro').hidden = !touch; $('mind').hidden = false;
  $('play').blur();
}
function start(isDaily) {
  daily = isDaily;
  // The city of the day gives everyone the same scooter and no bought life.
  const lives = daily ? 0 : garage.data.spare;
  game = createGame(newSeed(), onEvent, { vehicle: garage.vehicle, lives });
  if (lives) garage.save({ ...garage.data, spare: 0 });
  coach = createCoach(lessons.read()); waiting = true; peek = null;
  renderer.snap(game.player); $('result').hidden = $('next').hidden = true; pending = 0; resume();
}
function finish() {
  state = 'over';
  const record = game.score > best.read();
  if (record) best.save(game.score);
  garage.save({ ...garage.data, coins: garage.data.coins + game.coins });
  const you = game.deliveries, tito = game.rival.deliveries;
  const rows = [['Score', game.score], ['Your deliveries', you], ['Tito’s deliveries', tito], ['Police wrecked', game.takedowns], ['Missions', game.missions.done], ['Coins', game.coins]];
  $('result').replaceChildren(...rows.flatMap(([k, v]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = k; d.textContent = v; return [t, d]; }));
  $('result').hidden = false;
  $('best').textContent = `${daily ? 'Best today' : 'Best score'}: ${best.read()}`;
  const { title, lead } = verdict({ you, tito, record, wreck: game.cause === 'wreck' }), goal = nextGoal(garage.data);
  $('next').textContent = goal; $('next').hidden = !goal;
  showMenu(title, lead, 'Ride again');
}
function pause() {
  if (state !== 'playing') return;
  state = 'paused'; $('result').hidden = $('next').hidden = true; showMenu('Paused', 'The arepas are getting cold.', 'Keep riding');
}

$('play').addEventListener('click', () => (state === 'paused' ? resume() : start(daily && state === 'over')));
$('mind').addEventListener('click', () => { setMind(!(mind || peek > 0)); $('mind').blur(); });
$('daily').addEventListener('click', () => start(true));
$('copy').addEventListener('click', async () => {
  const text = `Arepa Run${daily ? ` ${today}` : ''}: ${game.score} points. Me ${game.deliveries}, Tito ${game.rival.deliveries}. ${location.origin}${location.pathname}`;
  try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Copied'; } catch { $('copy').textContent = 'Could not copy'; }
  setTimeout(() => { $('copy').textContent = 'Copy result'; }, 1500);
});
addEventListener('keydown', (e) => {
  if (e.repeat) { if (e.target.tagName === 'BUTTON') e.preventDefault(); return; } // a held boost key must not press "Ride again"
  if (e.code === 'KeyP' || e.code === 'Escape') state === 'paused' ? resume() : pause();
  if (/^Digit[1-3]$/.test(e.code)) choose(Number(e.code.at(-1)) - 1);
  if (e.code === 'KeyV' && state === 'playing') setMind(!(mind || peek > 0));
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
  $('hp').style.transform = `scaleX(${game.hp / 100})`; $('hp').className = game.hp < 28 ? 'low' : game.hp < 55 ? 'mid' : '';
  if ($('lives').textContent.length !== game.lives) $('lives').textContent = '♥'.repeat(game.lives);
  const { now, count } = game.missions, task = `${now.text}${now.goal > 1 ? ` ${count}/${now.goal}` : ''}`;
  if ($('mission').textContent !== task) $('mission').textContent = task;
  $('coins').textContent = game.coins;
  const stars = game.police.stars;
  if ($('stars').dataset.n !== String(stars)) { $('stars').dataset.n = stars; $('stars').setAttribute('aria-label', `Police level ${stars}`); [...$('stars').children].forEach((s, i) => s.classList.toggle('on', i < stars)); }
  $('stars').classList.toggle('hot', game.police.cops.length > 0 && game.police.hidden === 0);
  $('power').hidden = game.powerLeft <= 0; if (game.powerLeft > 0) $('power').textContent = `${POWERS[game.power].name} ${Math.ceil(game.powerLeft)}`;
}

// Louder when the closest patrol is near.
function siren() {
  const near = Math.min(...game.police.cops.map((k) => Math.hypot(k.body.x - game.player.x, k.body.y - game.player.y)), 1400);
  return 1 - near / 1400;
}

// Fixed 60 Hz rules, drawn at whatever rate the screen has.
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (state === 'playing') {
    if (waiting) { const k = input.read(); waiting = !(k.throttle || k.steer || k.boost); } // the clock starts with the rider
    else if (freeze > 0) freeze -= dt; else pending += dt; // a tiny pause gives hits their weight
    while (pending >= STEP && state === 'playing') { game.update(input.read(), STEP); pending -= STEP; }
    if (state === 'playing') { hud(); teach(dt); view = showMind(dt); }
  } else if (state === 'menu') { pending += dt; while (pending >= STEP) { playDemo(); pending -= STEP; } }
  audio.frame(state === 'playing' && !game.choice, game.player.speed, game.player.boosting, game.time < 10, siren(), game.heli.on ? Math.max(0, 1 - Math.hypot(game.heli.x - game.player.x, game.heli.y - game.player.y) / 900) : 0);
  renderer.draw(game, dt, state === 'playing', garage.vehicle, view);
  requestAnimationFrame(frame);
}
if (best.read()) $('best').textContent = `Best score: ${best.read()}`;
if (params.has('debug')) window.arepaRun = { renderer, garage, audio, get game() { return game; }, get state() { return state; } };
requestAnimationFrame(frame);
