// All sound is synthesised here. There are no audio files.
export function createAudio() {
  let ctx, master, engine, engineGain, siren, sirenGain, rotorGain, noise, step = 0, nextStep = 0, muted = false;

  function start() {
    if (ctx) return ctx.resume();
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; 
    const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -14; limit.ratio.value = 14; limit.attack.value = 0.002; limit.release.value = 0.18; // explosions must not distort
    const out = ctx.createGain(); out.gain.value = 0.7; master.connect(limit).connect(out).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    engine = ctx.createOscillator(); engine.type = 'sawtooth';
    const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(soft).connect(engineGain).connect(master); engine.start();
    siren = ctx.createOscillator(); siren.type = 'triangle'; siren.frequency.value = 700;
    const wail = ctx.createOscillator(), depth = ctx.createGain(); wail.frequency.value = 0.55; depth.gain.value = 260; wail.connect(depth).connect(siren.frequency); wail.start();
    sirenGain = ctx.createGain(); sirenGain.gain.value = 0; siren.connect(sirenGain).connect(master); siren.start();
    const blades = ctx.createBufferSource(), low = ctx.createBiquadFilter(), chop = ctx.createGain(), beat = ctx.createOscillator(), swing = ctx.createGain();
    blades.buffer = noise; blades.loop = true; low.type = 'lowpass'; low.frequency.value = 260; beat.frequency.value = 12; swing.gain.value = 0.5; chop.gain.value = 0.5; beat.connect(swing).connect(chop.gain); beat.start();
    rotorGain = ctx.createGain(); rotorGain.gain.value = 0; blades.connect(low).connect(chop).connect(rotorGain).connect(master); blades.start();
    nextStep = ctx.currentTime + 0.1;
  }

  function tone(freq, at, length, gain, type = 'triangle', to = freq) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, at); o.frequency.exponentialRampToValueAtTime(to, at + length);
    g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.001, at + length);
    o.connect(g).connect(master); o.start(at); o.stop(at + length);
  }
  function hit(at, length, gain, freq) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.001, at + length);
    s.connect(f).connect(g).connect(master); s.start(at); s.stop(at + length);
  }

  // Sixteen steps: a clave, a shaker, a syncopated bass and off-beat chords.
  const CLAVE = [0, 3, 6, 10, 12], BASS = [0, 6, 8, 14], CHORD = [4, 7, 12, 15];
  const ROOTS = [110, 146.83, 164.81, 146.83];
  function schedule(hurry) {
    const length = hurry ? 0.105 : 0.125;
    if (nextStep < ctx.currentTime - 0.5) nextStep = ctx.currentTime;
    while (nextStep < ctx.currentTime + 0.12) {
      const s = step % 16, root = ROOTS[Math.floor(step / 16) % 4];
      if (CLAVE.includes(s)) tone(1900, nextStep, 0.05, 0.1, 'square');
      hit(nextStep, 0.04, s % 4 === 2 ? 0.16 : 0.07, 7000);
      if (BASS.includes(s)) tone(s === 14 ? root * 1.5 : root, nextStep, 0.26, 0.34);
      if (CHORD.includes(s)) for (const m of [2, 2.378, 3]) tone(root * m, nextStep, 0.13, 0.06, 'square');
      step++; nextStep += length;
    }
  }

  return {
    start,
    toggle() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    frame(playing, speed, boosting, hurry, danger = 0, rotor = 0) {
      if (!ctx) return;
      engine.frequency.setTargetAtTime(48 + speed * 0.24 + (boosting ? 40 : 0), ctx.currentTime, 0.05);
      engineGain.gain.setTargetAtTime(playing ? 0.07 + speed / 6000 : 0, ctx.currentTime, 0.05);
      sirenGain.gain.setTargetAtTime(playing ? danger * 0.09 : 0, ctx.currentTime, 0.15);
      rotorGain.gain.setTargetAtTime(playing ? rotor * 1.1 : 0, ctx.currentTime, 0.2);
      if (playing) schedule(hurry);
    },
    play(name) {
      if (!ctx) return;
      const t = ctx.currentTime;
      if (name === 'click') tone(660, t, 0.07, 0.16, 'square', 880);
      if (name === 'pickup') [523, 784].forEach((f, i) => tone(f, t + i * 0.08, 0.18, 0.25));
      if (name === 'deliver') [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.07, 0.24, 0.28));
      if (name === 'upgrade') [440, 554, 659].forEach((f) => tone(f, t, 0.5, 0.16));
      if (name === 'coin') { tone(1180, t, 0.07, 0.12, 'square'); tone(1570, t + 0.05, 0.12, 0.12, 'square'); }
      if (name === 'power') [440, 660, 880, 1320].forEach((f, i) => tone(f, t + i * 0.05, 0.16, 0.22, 'square'));
      if (name === 'explosion') { hit(t, 0.9, 1.6, 130); hit(t, 0.35, 0.9, 900); tone(120, t, 0.7, 0.8, 'sine', 28); }
      if (name === 'ram') { hit(t, 0.25, 0.9, 520); tone(150, t, 0.2, 0.4, 'sawtooth', 60); }
      if (name === 'mission') [659, 784, 988, 1319].forEach((f, i) => tone(f, t + i * 0.09, 0.3, 0.26));
      if (name === 'nearmiss') hit(t, 0.22, 0.4, 1500);
      if (name === 'crash') { hit(t, 0.45, 1, 380); tone(190, t, 0.4, 0.5, 'sawtooth', 45); }
      if (name === 'bump') hit(t, 0.12, 0.5, 260);
      if (name === 'over') [392, 330, 262].forEach((f, i) => tone(f, t + i * 0.2, 0.4, 0.3));
    },
  };
}
