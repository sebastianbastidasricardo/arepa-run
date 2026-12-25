import { createGame } from './game.js';
import { createRenderer } from './render.js';
import { createRenderer3D } from './three-d/render3d.js';
import { think } from './brain.js';
import { WEIGHTS } from './brain-weights.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createCoach } from './coach.js';
import { createShowroom } from './showroom.js';
import { createGarageScreen, openScreen, pressMain, showEnding, showWallet } from './screens.js';
import { drawHud, showHint, showUpgrades, toast } from './hud.js';
import { fillIcons, icon } from './icons.js';
import { store } from './store.js';
import { POWERS } from './loot.js';
import { VEHICLES } from './garage.js';
import { ZONES } from './zones.js';

const $ = (id) => document.getElementById(id);
const STEP = 1 / 60, PEEK = 9;
const params = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches;
// 3D when the browser can, the flat version when it cannot or with ?flat.
const renderer = (!params.has('flat') && createRenderer3D($('view'), $('over'))) || createRenderer($('over'));
const input = createInput($('over'), $('nitro')), audio = createAudio();
fillIcons();

// state: home, garage, playing, paused or over. waiting: the run is ready and the clock starts when the rider moves.
let state = 'home', waiting = false, daily = false, last = performance.now(), pending = 0, freeze = 0;
let garage = store.garage(), coach = createCoach(), hint = null, mind = false, peek = null;
const saveGarage = (g) => { garage = g; store.saveGarage(g); };
const shop = createGarageScreen(() => garage, saveGarage), today = new Date().toISOString().slice(0, 10); // everyone gets the same city on the same day (UTC)

// Behind the home screen, Tito's network rides your vehicle through the real game.
const demoEvent = (name, data) => { if (name === 'explosion') renderer.fx.explode(data.x, data.y, data.size); };
const newDemo = () => createGame(Math.floor(Math.random() * 1e9), demoEvent);
let showroom = null, game = newDemo();
function playDemo() {
  if (game.over || game.clock > 70) { game = newDemo(); renderer.snap(game.player); }
  if (game.choice) game.choose(0);
  game.update(think(WEIGHTS, game.player, game.order.target, game.cars), STEP);
}

const yours = () => VEHICLES.find((v) => v.id === garage.ride) ?? VEHICLES[0];
// The city of the day gives everyone the same scooter and no bought life.
const riding = () => (state === 'garage' ? shop.vehicle : state !== 'home' && daily ? VEHICLES[0] : yours());

// Camera for the menus. Tall screens need a wider shot to fit the vehicle between the logo and the buttons.
function frameShot(now) {
  const tallScreen = innerHeight > innerWidth;
  if (state === 'home') return { pitch: 0.6, tall: tallScreen ? 500 : 300, x: 0, y: tallScreen ? 0 : -30, yaw: Math.sin(now / 9000) * 0.5 };
  if (state === 'garage') return { pitch: 0.34, tall: tallScreen ? 260 : 165, x: 0, y: tallScreen ? 34 : 26, yaw: 0.25 };
  return null;
}

function onEvent(name, data) {
  audio.play(name);
  const p = game.player, fx = renderer.fx;
  if (name === 'pickup') { toast('Hot and ready!'); fx.burst(p.x, p.y, '#ffc531', 20); }
  if (name === 'deliver') { toast(`+${data.bonus.toFixed(1)} seconds`); fx.burst(p.x, p.y, '#5ef0b0', 40); fx.text(p.x, p.y, `+${data.points}`, '#5ef0b0'); }
  if (name === 'nearmiss') fx.text(p.x, p.y, 'Close!', '#ffffff');
  if (name === 'crash') { toast(`Crash! ${data} s lost`); fx.burst(p.x, p.y, '#ffb347', 34); renderer.shake(17); freeze = 0.06; }
  if (name === 'ram') { fx.burst(data.x, data.y, '#9fc4ff', 26); fx.text(p.x, p.y, 'Rammed!', '#ff6b6b'); renderer.shake(13); freeze = 0.04; }
  if (name === 'coin') fx.burst(data.x, data.y, '#ffd23f', 5);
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
  if (name === 'upgrade') showUpgrades(data, choose);
  if (name === 'over') finish();
}
function choose(i) {
  if (state === 'playing' && game.choose(i)) { $('choice').hidden = true; toast(`${game.taken.at(-1)} fitted`); }
}

// The riding controls belong to the playing state only.
function setState(next) {
  state = next; const on = next === 'playing';
  for (const id of ['hud', 'mind', 'hold']) $(id).hidden = !on;
  $('nitro').hidden = !(on && touch); $('choice').hidden = !(on && game.choice);
  if (!on) { showHint(null); hint = null; $('toast').classList.remove('on'); }
  openScreen({ home: 'home', garage: 'garage', paused: 'pause', over: 'ending' }[next] ?? null);
  if (on) document.activeElement?.blur();
}
function goHome() { audio.play('click'); game = newDemo(); renderer.snap(game.player); showWallet(garage.coins); setState('home'); }
function goGarage() { audio.start(); audio.play('click'); showroom ??= createShowroom(); game = showroom.game; renderer.snap(game.player); shop.open(); setState('garage'); }
function start(isDaily) {
  audio.start(); daily = isDaily;
  const lives = daily ? 0 : garage.spare, seed = daily ? Number(today.replaceAll('-', '')) : params.has('seed') ? Number(params.get('seed')) || 1 : Math.floor(Math.random() * 1e9);
  game = createGame(seed, onEvent, { vehicle: daily ? VEHICLES[0] : yours(), lives });
  if (lives) saveGarage({ ...garage, spare: 0 });
  coach = createCoach(store.lessons()); waiting = true; peek = null; pending = freeze = 0;
  renderer.snap(game.player); setState('playing');
}
function finish() {
  const day = daily && today, record = game.score > store.best(day);
  if (record) store.saveBest(day, game.score);
  saveGarage({ ...garage, coins: garage.coins + game.coins });
  showEnding(game, { best: store.best(day), record, daily, garage }); showWallet(garage.coins); setState('over');
}
const pause = () => { if (state === 'playing') setState('paused'); };
const resume = () => { audio.start(); setState('playing'); };
function setMind(on) { mind = on; peek = 0; $('mind').setAttribute('aria-pressed', String(on)); }
function sound() {
  const muted = audio.toggle();
  for (const i of document.querySelectorAll('.sound i')) i.replaceChildren(icon(muted ? 'mute' : 'sound'));
  if (state === 'playing') toast(muted ? 'Sound off' : 'Sound on');
}
async function share() {
  const text = `Arepa Run${daily ? ` ${today}` : ''}: I delivered ${game.deliveries}, Tito ${game.rival.deliveries}. ${game.score} points.`, url = location.origin + location.pathname, words = $('share').lastElementChild;
  try { if (touch && navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); words.textContent = 'Copied'; } } catch (e) { if (e.name !== 'AbortError') words.textContent = 'Could not copy'; }
  setTimeout(() => { words.textContent = 'Share'; }, 1600);
}
function takeRide() {
  const done = shop.take();
  if (done === 'bought') { audio.play('mission'); renderer.fx.burst(game.player.x, game.player.y, '#ffd23f', 60); }
  if (done === 'ride') goHome();
}

const on = (id, run) => $(id).addEventListener('click', run);
on('play', () => start(false)); on('daily', () => start(true)); on('again', () => start(daily)); on('resume', resume); on('hold', pause); on('share', share);
on('open-garage', goGarage); on('end-garage', goGarage); on('ride', takeRide); on('spare', () => { if (shop.buyLife()) audio.play('mission'); });
const turn = (step) => { shop.turn(step); audio.play('click'); };
on('prev', () => turn(-1)); on('next', () => turn(1));
on('mind', () => { setMind(!(mind || peek > 0)); $('mind').blur(); });
for (const b of document.querySelectorAll('.to-home')) b.addEventListener('click', goHome);
for (const b of document.querySelectorAll('.sound')) b.addEventListener('click', sound);
let swipe = null; // turn the garage with a finger
$('garage').addEventListener('pointerdown', (e) => { swipe = e.clientX; });
$('garage').addEventListener('pointerup', (e) => { if (swipe !== null && Math.abs(e.clientX - swipe) > 60) turn(e.clientX < swipe ? 1 : -1); swipe = null; });
addEventListener('keydown', (e) => {
  if (e.repeat) { if (e.target.tagName === 'BUTTON') e.preventDefault(); return; } // a held boost key must not press "Ride again"
  if (e.code === 'Enter' && e.target.tagName !== 'BUTTON') return pressMain();
  if (e.code === 'Escape' && state === 'garage') return goHome();
  if (state === 'garage' && /^(Arrow(Left|Right)|Key[AD])$/.test(e.code)) turn(e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 1);
  if (e.code === 'KeyP' || e.code === 'Escape') state === 'paused' ? resume() : pause();
  if (/^Digit[1-3]$/.test(e.code)) choose(Number(e.code.at(-1)) - 1);
  if (e.code === 'KeyV' && state === 'playing') setMind(!(mind || peek > 0));
  if (e.code === 'KeyM') sound();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function teach(dt) {
  const now = coach.next(game, dt);
  if (now === hint) return;
  if (hint && hint.id !== 'move') store.saveLessons(coach.learned);
  hint = now; showHint(now, touch);
}
// The AI view opens by itself for a moment when the first patrol arrives.
function showMind(dt) {
  if (peek === null && game.police.cops.length) { peek = PEEK; toast('Police! They learned to chase you'); }
  if (peek > 0) peek = Math.max(0, peek - dt);
  return mind || peek > 0;
}

const nearness = (k, reach) => Math.max(0, 1 - Math.hypot(k.x - game.player.x, k.y - game.player.y) / reach);

// Fixed 60 Hz rules, drawn at whatever rate the screen has.
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); let view = false; last = now;
  if (state === 'playing') {
    if (waiting) { const k = input.read(); waiting = !(k.throttle || k.steer || k.boost); }
    else if (freeze > 0) freeze -= dt; else pending += dt; // a tiny pause gives hits their weight
    while (pending >= STEP && state === 'playing') { game.update(input.read(), STEP); pending -= STEP; }
    if (state === 'playing') { drawHud(game); teach(dt); view = showMind(dt); }
  } else if (state === 'home') { pending += dt; while (pending >= STEP) { playDemo(); pending -= STEP; } } else if (state === 'garage') showroom.turn(dt);
  const playing = state === 'playing';
  audio.frame(playing && !game.choice, game.player.speed, game.player.boosting, game.time < 10, Math.max(0, ...game.police.cops.map((k) => nearness(k.body, 1400))), game.heli.on ? nearness(game.heli, 900) : 0);
  renderer.pose = frameShot(now);
  renderer.draw(game, dt, playing, riding(), view);
  requestAnimationFrame(frame);
}
renderer.snap(game.player); showWallet(garage.coins); setState('home');
if (params.has('debug')) window.arepaRun = { renderer, audio, start, goGarage, goHome, get garage() { return garage; }, get game() { return game; }, get state() { return state; } };
requestAnimationFrame(frame);
