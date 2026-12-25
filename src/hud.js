import { icon } from './icons.js';
import { POWERS } from './loot.js';

const $ = (id) => document.getElementById(id);
const say = (el, text) => { if (el.textContent !== String(text)) el.textContent = text; };
let toastTimer;

export function toast(text) {
  $('toast').textContent = text; $('toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 1300);
}

// Shows the state of a run. The page is only touched when a value changes.
export function drawHud(g) {
  const o = g.order, { stars, cops, hidden } = g.police, { now, count } = g.missions;
  say($('time'), Math.ceil(g.time)); $('time').classList.toggle('low', g.time < 10);
  say($('you'), g.deliveries); say($('tito'), g.rival.deliveries);
  say($('score'), g.score); say($('combo'), `x${g.combo}`); $('combo').classList.toggle('one', g.combo === 1);
  say($('order'), o.phase === 'pickup' ? `Pick up at ${o.kitchen}` : `${o.customer}: “${o.line}”`);
  say($('mission').lastElementChild, now.goal > 1 ? `${now.text} ${count}/${now.goal}` : now.text);
  $('boost').style.transform = `scaleX(${g.player.boost})`; $('hp').style.transform = `scaleX(${g.hp / 100})`;
  $('hp').className = g.hp < 28 ? 'low' : g.hp < 55 ? 'mid' : ''; say($('lives'), '♥'.repeat(g.lives));
  if ($('stars').dataset.n !== String(stars)) { $('stars').dataset.n = stars; $('stars').setAttribute('aria-label', `Police level ${stars}`); [...$('stars').children].forEach((s, i) => s.classList.toggle('on', i < stars)); }
  $('stars').classList.toggle('hot', cops.length > 0 && hidden === 0);
  $('power').hidden = g.powerLeft <= 0; if (g.powerLeft > 0) say($('power'), `${POWERS[g.power].name} ${Math.ceil(g.powerLeft)}`);
}

// A hint is a list of words and keys.
export function showHint(hint, touch) {
  $('coach').hidden = !hint;
  if (hint) $('coach').replaceChildren(...((touch && hint.touch) || hint.keys).map((part) => { const el = document.createElement(part.key ? 'kbd' : 'span'); el.textContent = part.key ?? part; return el; }));
}

export function showUpgrades(list, onPick) {
  $('cards').replaceChildren(...list.map((u, i) => {
    const b = document.createElement('button'), badge = document.createElement('i'), name = document.createElement('b'), text = document.createElement('span'), key = document.createElement('kbd');
    badge.append(icon(u.icon)); name.textContent = u.name; text.textContent = u.text; key.textContent = i + 1; b.append(badge, name, text, key);
    b.addEventListener('click', () => onPick(i)); return b;
  }));
  $('choice').hidden = false;
}
