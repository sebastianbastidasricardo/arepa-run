import { DAMAGE, HELI, SIZE } from '../config.js';
import { DIRS } from '../traffic.js';
import { POWERS } from '../loot.js';
import { drawOverlay, drawTexts } from '../overlay.js';
import { createGL, lookAt, mul, ortho, perspective, unit } from './gl.js';
import { blurFS, finalFS, MAX_LIGHTS, screenVS, shadowFS, shadowVS, solidFS, solidVS, spriteFS, spriteVS } from './shaders.js';
import { arepa, buildScene, car, helicopter, M, rgb, vehicle, WORDS } from './models.js';
import { createEffects } from './effects.js';
import { skyAt } from './sky.js';

const TITO = { kind: 'scooter', paint: '#8f4be0', jacket: '#f2f2f2' }, FOV = 0.62, PITCH = 0.94, SHADOW = 2048;

// Draws the same game state as the flat renderer, in 3D. Returns null when the browser has no WebGL2.
export function createRenderer3D(canvas, over) {
  const G = createGL(canvas); if (!G) return null;
  const { gl } = G, c = over.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const solid = G.program(solidVS, solidFS), cast = G.program(shadowVS, shadowFS), sprite = G.program(spriteVS, spriteFS), blur = G.program(screenVS, blurFS), final = G.program(screenVS, finalFS);
  const fixed = G.batch(gl.STATIC_DRAW), moving = G.batch(gl.STREAM_DRAW), quads = G.sprites(), shadow = G.shadowMap(SHADOW), fx = createEffects();
  const phone = matchMedia('(pointer: coarse)').matches;
  const cam = { x: SIZE / 2, y: SIZE / 2, zoom: 1, shake: 0 }, shot = { pitch: PITCH, tall: 300, x: 0, y: 0, yaw: 0, hold: 0 };
  let w = 0, h = 0, dpr = 1, sharp = phone ? 1 : 1.5, slow = 0, city = null, main, plain, b1, b1t, b2, b2t, W, H, time = 0, wet = 0, view, eye;

  const sheet = document.createElement('canvas'); sheet.width = 512; sheet.height = 512;
  { const s = sheet.getContext('2d'); s.fillStyle = '#05060c'; s.fillRect(0, 0, 512, 512); s.textAlign = 'center'; s.textBaseline = 'middle'; WORDS.forEach(([word, color], i) => { s.strokeStyle = s.fillStyle = color; s.lineWidth = 3; s.strokeRect(6, i * 64 + 6, 500, 52); s.font = '900 46px "Trebuchet MS","Segoe UI",sans-serif'; s.fillText(word, 256, i * 64 + 34, 470); }); }
  const signs = G.picture(sheet), grain = G.randomPicture();

  function resize() {
    dpr = Math.min(sharp, devicePixelRatio || 1); w = innerWidth; h = innerHeight; W = canvas.width = Math.max(1, Math.round(w * dpr)); H = canvas.height = Math.max(1, Math.round(h * dpr));
    const o = Math.min(2, devicePixelRatio || 1); over.width = w * o; over.height = h * o; c.setTransform(o, 0, 0, o, 0, 0);
    for (const t of [main, plain, b1, b1t, b2, b2t]) t?.free();
    main = G.scene(W, H, sharp >= 1 ? 4 : 0); plain = G.target(W, H); const q = (n) => G.target(Math.max(1, W >> n), Math.max(1, H >> n)); b1 = q(2); b1t = q(2); b2 = q(4); b2t = q(4);
  }
  addEventListener('resize', resize); resize();

  const project = (x, y, up = 0) => { const v = (i) => view[i] * x + view[4 + i] * up + view[8 + i] * y + view[12 + i], k = v(3); return [(v(0) / k * 0.5 + 0.5) * w, (0.5 - v(1) / k * 0.5) * h]; };

  // With a pose the camera sits still beside the player. When the pose ends it glides to the riding view.
  function camera(p, dt, pose) {
    const ease = 1 - Math.exp(-7 * dt), look = still.matches ? 0 : 0.3; cam.x += (p.x + p.vx * look - cam.x) * ease; cam.y += (p.y + p.vy * look - cam.y) * ease;
    cam.zoom += ((still.matches ? 1 : 1 + Math.min(0.17, p.speed / 3200)) - cam.zoom) * Math.min(1, dt * 2.5); cam.shake = Math.max(0, cam.shake - dt * 34);
    if (pose) Object.assign(shot, { yaw: 0 }, pose, { hold: 1 }); else shot.hold = still.matches || shot.hold < 0.004 ? 0 : shot.hold * Math.exp(-3.2 * dt);
    const k = shot.hold, blend = (a, b) => a + (b - a) * k, shake = () => (Math.random() - 0.5) * cam.shake;
    const pitch = blend(PITCH, shot.pitch), tall = blend(((960 * h) / Math.max(w, h)) * cam.zoom, shot.tall), yaw = shot.yaw * k, d = tall / 2 / Math.tan(FOV / 2);
    const at = [blend(cam.x, p.x + shot.x) + shake() * (1 - k), 0, blend(cam.y + 14, p.y + shot.y) + shake() * (1 - k)], back = d * Math.cos(pitch);
    eye = [at[0] + back * Math.sin(yaw), d * Math.sin(pitch), at[2] + back * Math.cos(yaw)];
    const l = lookAt(eye, at); view = mul(perspective(FOV, w / h, d * 0.2, d * (4 + 5 * k)), l.m);
    return { ...l, reach: Math.max(tall * 1.15, ((960 * w) / Math.max(w, h)) * 0.8, 1000 * k) };
  }

  // The brightest nearby things become real lights. The player's headlight always comes first.
  function gatherLights(g, night, t) {
    const list = [], p = g.player, near = (x, y, r = 850) => Math.hypot(x - cam.x, y - cam.y) < r, dusk = 0.35 + night * 0.65;
    const spot = (b, a, power, r) => list.push([b.x + Math.cos(a) * 20, 17, b.y + Math.sin(a) * 20, r, [1, 0.86, 0.6].map((v) => v * power * dusk), [Math.cos(a) * 0.985, -0.17, Math.sin(a) * 0.985, 0.8]]);
    const bulb = (x, y, up, r, color) => list.push([x, up, y, r, color, [0, 0, 0, -2]]);
    if (g.cause !== 'wreck') spot(p, p.angle, 6.5, 470);
    if (g.heli.on) { const { light } = g.heli, d = unit([light.x - g.heli.x, -HELI.height, light.y - g.heli.y]), far = Math.hypot(light.x - g.heli.x, HELI.height, light.y - g.heli.y); list.push([g.heli.x, HELI.height, g.heli.y, far * 3, [8, 7.4, 5.6], [...d, Math.cos(Math.atan(HELI.lightRadius / far)) - 0.03]]); }
    for (const f of g.heli.flares) bulb(f.x, f.y, 30 + f.left * 90, 240, [6, 1, 0.3]);
    for (const r of fx.rings) bulb(r.x, r.y, 45, 360 * r.size, [4.2, 2, 0.7].map((v) => (v * (1 - r.age / 0.6)) / fx.rings.length ** 0.7));
    if (g.power === 'chili' && g.powerLeft > 0) bulb(p.x, p.y, 30, 260, [4.5, 1.4, 0.3]); else if (g.hp < DAMAGE.fire || p.boosting) bulb(p.x, p.y, 26, 170, [2.6 + Math.sin(t * 31) * 0.6, 1.1, 0.25]);
    for (const q of g.police.cops) if (near(q.body.x, q.body.y)) { const flip = Math.floor(t * 9 + q.id) % 2; bulb(q.body.x, q.body.y, 30, 300, flip ? [4.6, 0.25, 0.4] : [0.3, 0.8, 5.2]); }
    if (near(g.order.target.x, g.order.target.y)) bulb(g.order.target.x, g.order.target.y, 30, 190, g.order.phase === 'pickup' ? [2.6, 1.6, 0.3] : [0.4, 2.5, 1.4]);
    for (const i of g.loot.items) if (near(i.x, i.y)) bulb(i.x, i.y, 24, 130, rgb(POWERS[i.kind].color).map((v) => v * 2.6));
    if (night > 0.15) { for (const q of g.police.cops) if (near(q.body.x, q.body.y)) spot(q.body, q.body.angle, 5, 330); for (const o of g.cars.filter((k) => near(k.x, k.y, 560)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))) { if (list.length >= MAX_LIGHTS) break; spot(o, Math.atan2(DIRS[o.dir][1], DIRS[o.dir][0]), 4.5, 240); } }
    return list.slice(0, sharp < 1 ? 8 : MAX_LIGHTS);
  }

  function placeMoving(g, reach, t, v) {
    const near = (x, y) => Math.abs(x - cam.x) < reach + 60 && Math.abs(y - cam.y) < reach + 60, gold = rgb('#ffc21f'), o = g.order.target;
    moving.clear();
    for (const k of g.cars) if (near(k.x, k.y)) car(moving, k.x, k.y, Math.atan2(DIRS[k.dir][1], DIRS[k.dir][0]), k.taxi ? '#ffc400' : k.color, k.taxi ? 'taxi' : 'car');
    for (const q of g.police.cops) if (near(q.body.x, q.body.y)) car(moving, q.body.x, q.body.y, q.body.angle, '#eef1f8', 'patrol', Math.floor(t * 9 + q.id) % 2);
    for (const k of g.loot.coins) if (near(k.x, k.y)) moving.add('wheel', k.x, 12 + Math.sin(t * 3 + k.x) * 2, k.y, 17, 17, 3.6, t * 3 + (k.x + k.y) * 0.02, gold, M.paint);
    for (const i of g.loot.items) if (near(i.x, i.y) && !(i.life < 5 && Math.floor(i.life * 6) % 2)) moving.add('ball', i.x, 24 + Math.sin(t * 4) * 4, i.y, 30, 30, 30, t, rgb(POWERS[i.kind].color), M.glass);
    if (g.order.phase === 'pickup') arepa(moving, o.x, o.y, 26 + Math.sin(t * 3) * 5, 20, t * 1.6);
    else { const y = 24 + Math.sin(t * 3) * 5, green = rgb('#3fe6a0'); moving.add('box', o.x, y, o.y, 24, 18, 24, t, green, M.paint); moving.add('roof', o.x, y + 18, o.y, 34, 17, 34, t, rgb('#fff4dc'), M.matte); }
    if (g.heli.on && near(g.heli.x, g.heli.y)) helicopter(moving, g.heli, HELI.height, t);
    for (const f of g.heli.flares) moving.add('ball', f.x, 6 + (f.left / HELI.fuse) * 130, f.y, 11, 15, 11, 0, rgb('#ff5a22'), M.glow);
    vehicle(moving, g.rival.body, TITO, g.rival.order.phase === 'deliver');
    if (g.cause !== 'wreck' && !(g.player.safe > 0 && Math.floor(t * 14) % 2)) vehicle(moving, g.player, v, g.order.phase === 'deliver');
    moving.upload();
  }

  function screenPass(prog, to, inputs, set) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fbo ?? null); gl.viewport(0, 0, to?.w ?? W, to?.h ?? H); gl.useProgram(prog.p); gl.bindVertexArray(G.empty);
    Object.entries(inputs).forEach(([name, tex], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(prog.u[name], i); }); set(prog.u); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return {
    fx,
    pose: null, // { pitch, tall, x, y, yaw }: a fixed camera for the menus and pictures
    shake(n) { if (!still.matches) cam.shake = Math.max(cam.shake, n); },
    snap(p) { cam.x = p.x; cam.y = p.y; fx.clear(); },
    draw(g, dt, playing, v, minds) {
      slow = playing && document.hasFocus() && dt > 0.026 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 80 && sharp > 0.6) { sharp = sharp > 1 ? 1 : sharp > 0.8 ? 0.75 : 0.55; slow = 0; resize(); } // fewer pixels instead of a slower game
      const p = g.player, t = (time += dt); wet += ((g.rain ? 1 : 0) - wet) * Math.min(1, dt * 1.5);
      if (city !== g.city) { city = g.city; buildScene(fixed, city); }
      const sky = skyAt(g.clock, wet), l = camera(p, dt, this.pose), chili = g.power === 'chili' && g.powerLeft > 0;

      if (playing) {
        if (p.skid) fx.skid(p); for (const q of g.police.cops) { if (q.body.skid) fx.skid(q.body); if (q.hp < 2 && Math.random() < 0.4) fx.smoke(q.body.x, q.body.y); }
        const bx = p.x - Math.cos(p.angle) * 22, by = p.y - Math.sin(p.angle) * 22;
        if (p.boosting) fx.fire(bx, by, 2, 2); if (chili) fx.fire(p.x, p.y, 3, 13);
        if (g.hp < DAMAGE.fire) { fx.fire(p.x, p.y, 1, 8); if (Math.random() < 0.6) fx.smoke(p.x, p.y, true); } else if (g.hp < DAMAGE.smoke && Math.random() < 0.35) fx.smoke(p.x, p.y);
        if (g.rain && p.speed > 200 && Math.random() < 0.5) fx.smoke(bx, by);
      }
      fx.step(dt); placeMoving(g, l.reach, t, v);

      // 1. What the sun or moon can see.
      const R = Math.min(1100, l.reach * 0.9), step = (2 * R) / SHADOW, sx = Math.round(cam.x / step) * step, sz = Math.round(cam.y / step) * step;
      const sunView = mul(ortho(R, 10, 3000), lookAt([sx + sky.sun[0] * 1500, sky.sun[1] * 1500, sz + sky.sun[2] * 1500], [sx, 0, sz]).m);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.fbo); gl.viewport(0, 0, SHADOW, SHADOW); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(cast.p); gl.uniformMatrix4fv(cast.u.uView, false, sunView); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4); fixed.draw(); moving.draw(); gl.disable(gl.POLYGON_OFFSET_FILL);

      // 2. The city with all its lights.
      const u = solid.u, lights = gatherLights(g, sky.night, t), hole = project(p.x, p.y, 10);
      gl.bindFramebuffer(gl.FRAMEBUFFER, main.fbo); gl.viewport(0, 0, W, H); gl.clearColor(...sky.sky, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(solid.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shadow.tex); gl.uniform1i(u.uShadow, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, signs); gl.uniform1i(u.uSigns, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, grain); gl.uniform1i(u.uNoise, 2);
      gl.uniformMatrix4fv(u.uView, false, view); gl.uniformMatrix4fv(u.uShadowMat, false, sunView); gl.uniform3fv(u.uCam, eye); gl.uniform3fv(u.uSun, sky.sun); gl.uniform3fv(u.uSunCol, sky.sunCol); gl.uniform3fv(u.uSky, sky.sky); gl.uniform3fv(u.uEarth, sky.earth);
      gl.uniform1f(u.uNight, sky.night); gl.uniform1f(u.uWet, wet); gl.uniform1f(u.uTime, t); gl.uniform3f(u.uHole, hole[0] * dpr, H - hole[1] * dpr, Math.max(W, H) * 0.12); gl.uniform1f(u.uHoleZ, p.y + 14);
      gl.uniform1i(u.uN, lights.length);
      if (lights.length) { gl.uniform4fv(u.uLP, lights.flatMap((k) => k.slice(0, 4))); gl.uniform3fv(u.uLC, lights.flatMap((k) => k[4])); gl.uniform4fv(u.uLD, lights.flatMap((k) => k[5])); }
      fixed.draw(); gl.uniform3f(u.uHole, 0, 0, 0); moving.draw(); // only the city fades, never a vehicle

      // 3. Fire, smoke and glows.
      const list = [], o = g.order.target, tone = g.order.phase === 'pickup' ? [2.2, 1.3, 0.2] : [0.25, 2, 1.1], beat = (t * 0.9) % 1;
      fx.sprites(list, sky.sky.map((k, i) => k * 1.6 + sky.sunCol[i] * 0.5));
      list.push(o.x, 1.2, o.y, 50, 50, 0, ...tone, 0.8, 3, o.x, 1.2, o.y, 50 + beat * 34, 50 + beat * 34, 0, ...tone, (1 - beat) * 0.6, 3, o.x, 0, o.y, 30, 110, 0, ...tone, 0.42, 4);
      if (g.heli.on) { const { light, locked } = g.heli, k = 1 - locked / HELI.lockTime; list.push(light.x, 1.4, light.y, HELI.lightRadius, HELI.lightRadius, 0, 2.4, 0.4 + 1.8 * k, 0.2 + 1.2 * k, 0.75, 3); }
      for (const f of g.heli.flares) { const k = HELI.blast * (1 - f.left / HELI.fuse); list.push(f.x, 1.6, f.y, HELI.blast, HELI.blast, 0, 6, 0.08, 0.04, 1, 3, f.x, 1.7, f.y, k, k, 0, 6, 0.08, 0.04, 1, 3); }
      if (playing) list.push(p.x, 1, p.y, 34, 34, 0, 1.6, 1.5, 1.2, 0.5, 3);
      for (const i of g.loot.items) { const k = rgb(POWERS[i.kind].color); list.push(i.x, 26, i.y, 42, 42, 0, k[0] * 1.6, k[1] * 1.6, k[2] * 1.6, 0.7, 0); }
      for (const q of g.police.cops) { const flip = Math.floor(t * 9 + q.id) % 2; list.push(q.body.x, 25, q.body.y, 46, 46, 0, ...(flip ? [3, 0.15, 0.3] : [0.2, 0.6, 3.4]), 0.7, 0); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.useProgram(sprite.p); gl.uniformMatrix4fv(sprite.u.uView, false, view); gl.uniform3fv(sprite.u.uRight, l.right); gl.uniform3fv(sprite.u.uUp, l.up); quads.draw(list); gl.depthMask(true); gl.disable(gl.BLEND);

      // 4. Glow around bright things, then film-like colours.
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, main.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, plain.fbo); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.disable(gl.DEPTH_TEST);
      const smear = (from, to, x, y, cut = 0) => screenPass(blur, to, { uTex: from.tex }, (k) => { gl.uniform2f(k.uStep, x / to.w, y / to.h); gl.uniform1f(k.uCut, cut); });
      smear(plain, b1t, 1, 0, 1); smear(b1t, b1, 0, 1); smear(b1, b2t, 1, 0); smear(b2t, b2, 0, 1); smear(b2, b2t, 1.6, 0); smear(b2t, b2, 0, 1.6);
      screenPass(final, null, { uTex: plain.tex, uB1: b1.tex, uB2: b2.tex }, (k) => { gl.uniform1f(k.uTime, t); gl.uniform1f(k.uExp, 1.05 + sky.night * 0.12); });

      c.clearRect(0, 0, w, h);
      if (playing) { drawTexts(c, fx.texts, project); drawOverlay(c, w, h, g, t, still.matches, project, minds); }
    },
  };
}
