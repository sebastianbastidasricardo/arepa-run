import { icon } from './icons.js';
import { buySpare, pick, ratings, SPARE_PRICE, VEHICLES } from './garage.js';
import { goalShare, nextGoal, verdict } from './ending.js';

const $ = (id) => document.getElementById(id);
const MAIN = { home: 'play', garage: 'ride', pause: 'resume', ending: 'again' };

// Shows one screen, or none while riding.
export function openScreen(name) { for (const id in MAIN) $(id).hidden = id !== name; }
// The Enter key presses the main button of the open screen.
export function pressMain() { for (const id in MAIN) if (!$(id).hidden) return $(MAIN[id]).click(); }

export const showWallet = (coins) => { for (const el of document.querySelectorAll('.wallet b')) el.textContent = coins; };

// One vehicle at a time, shown by the 3D engine behind this screen.
export function createGarageScreen(getGarage, saveGarage) {
  let at = 0;
  const label = (button, sign, text) => { const i = document.createElement('i'); i.append(icon(sign)); button.replaceChildren(i, text); };
  function show() {
    const garage = getGarage(), v = VEHICLES[at], mine = garage.owned.includes(v.id), short = v.price - garage.coins;
    $('ride-name').textContent = v.name; $('ride-text').textContent = v.text;
    $('ratings').replaceChildren(...ratings(v).map(([name, sign, value]) => {
      const box = document.createElement('div'), title = document.createElement('span'), i = document.createElement('i'), meter = document.createElement('div'), fill = document.createElement('u');
      i.append(icon(sign)); title.append(i, name); meter.className = 'meter'; fill.style.transform = `scaleX(${value})`; meter.append(fill); box.append(title, meter); return box;
    }));
    label($('ride'), mine ? 'play' : short > 0 ? 'lock' : 'coin', mine ? 'Ride it' : short > 0 ? `${short} more coins` : `Buy for ${v.price}`);
    $('ride').disabled = !mine && short > 0;
    label($('spare'), 'heart', garage.spare ? 'Extra life ready' : `Extra life: ${SPARE_PRICE} coins`); $('spare').disabled = Boolean(garage.spare) || garage.coins < SPARE_PRICE;
    $('dots').replaceChildren(...VEHICLES.map((_, i) => Object.assign(document.createElement('i'), { className: i === at ? 'on' : '' })));
    showWallet(garage.coins);
  }
  return {
    get vehicle() { return VEHICLES[at]; },
    open() { at = Math.max(0, VEHICLES.findIndex((v) => v.id === getGarage().ride)); show(); },
    turn(step) { at = (at + step + VEHICLES.length) % VEHICLES.length; show(); },
    buyLife() { const next = buySpare(getGarage()); if (next) { saveGarage(next); show(); } return Boolean(next); },
    // Returns 'ride', 'bought' or null.
    take() {
      const garage = getGarage(), mine = garage.owned.includes(VEHICLES[at].id), next = pick(garage, VEHICLES[at].id);
      if (!next) return null;
      saveGarage(next); show(); return mine ? 'ride' : 'bought';
    },
  };
}

export function showEnding(g, { best, record, daily, garage }) {
  const you = g.deliveries, tito = g.rival.deliveries, { title, lead } = verdict({ you, tito, wreck: g.cause === 'wreck' }), goal = nextGoal(garage), [mine, his] = $('versus').querySelectorAll('b');
  $('title').textContent = title; $('lead').textContent = lead; mine.textContent = you; his.textContent = tito;
  const facts = [['star', g.score, record ? 'New best!' : `${daily ? 'Today' : 'Best'}: ${best}`], ['shield', g.takedowns, 'Police wrecked'], ['flag', g.missions.done, 'Missions'], ['coin', `+${g.coins}`, 'Coins']];
  $('result').replaceChildren(...facts.map(([sign, value, name]) => { const box = document.createElement('div'), t = document.createElement('dt'), d = document.createElement('dd'), i = document.createElement('i'); i.append(icon(sign)); t.textContent = name; d.append(i, String(value)); box.append(t, d); return box; }));
  $('goal').hidden = !goal; $('goal').querySelector('p').textContent = goal; $('goal').querySelector('u').style.transform = `scaleX(${goalShare(garage)})`;
}
