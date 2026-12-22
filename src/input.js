// Keyboard and touch, reduced to one small state object that the rules understand.
export function createInput(canvas, nitro) {
  const keys = new Set();
  let finger = null, touchBoost = false;
  const used = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
  addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (used.includes(e.code) && e.target.tagName !== 'BUTTON') e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); finger = null; touchBoost = false; });

  const track = (e) => { finger = { id: e.pointerId, x: e.clientX - innerWidth / 2, y: e.clientY - innerHeight / 2 }; };
  canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { nitro.dataset.touch = '1'; track(e); } });
  canvas.addEventListener('pointermove', (e) => { if (finger?.id === e.pointerId) track(e); });
  const lift = (e) => { if (finger?.id === e.pointerId) finger = null; };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  nitro.addEventListener('pointerdown', () => { touchBoost = true; });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) nitro.addEventListener(n, () => { touchBoost = false; });

  const down = (...codes) => codes.some((c) => keys.has(c));
  return {
    read: () => ({
      throttle: finger ? 1 : +down('KeyW', 'ArrowUp') - +down('KeyS', 'ArrowDown'),
      steer: +down('KeyD', 'ArrowRight') - +down('KeyA', 'ArrowLeft'),
      boost: touchBoost || down('Space', 'ShiftLeft'),
      heading: finger ? Math.atan2(finger.y, finger.x) : null,
    }),
  };
}
