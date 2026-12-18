// The Legend of Yasuke: first playable board of the design guide (Burning Terraces and the Shiori fight).
(() => {
'use strict';
const W = 480, H = 270, SC = 2;
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;

// ---------------------------------------------------------------- helpers
function R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = (a, b) => a + Math.random() * (b - a);
const overlap = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];
function text(s, x, y, c, size, align) {
  ctx.font = 'bold ' + (size || 8) + 'px "Courier New", monospace';
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillText(s, x + 1, y + 1);
  ctx.fillStyle = c || '#fff'; ctx.fillText(s, x, y);
}
function grad(c1, c2, y0, y1, c3) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, c1); if (c3) { g.addColorStop(0.6, c2); g.addColorStop(1, c3); } else g.addColorStop(1, c2); return g; }

// ---------------------------------------------------------------- sprites (cut from the supplied sheets)
const ATLAS = /*ATLAS*/null;
const IMG = {};
for (const k in ATLAS) { const im = new Image(); im.src = ATLAS[k].src; IMG[k] = im; }
// environment art (cut from the supplied pack, pre-scaled to screen pixels; one world unit = 2 screen pixels)
const ENV = /*ENV*/null;
const EIMG = {};
for (const k in ENV) { const im = new Image(); im.src = ENV[k].src; EIMG[k] = im; }
function env(k, x, y, sx, sy, sw, sh) {
  const im = EIMG[k]; if (!im) return;
  if (sx === undefined) { sx = 0; sy = 0; sw = ENV[k].w; sh = ENV[k].h; }
  sw = Math.round(sw); if (sw <= 0) return;
  ctx.drawImage(im, sx, sy, sw, sh, Math.round(x * 2) / 2, Math.round(y * 2) / 2, sw / 2, sh / 2);
}
function envTile(k, sx, sy, sw, sh, x, y, w, x0, x1) { // repeat a source strip across [x, x+w), drawing only [x0, x1)
  const tw = sw / 2, end = Math.min(x + w, x1 === undefined ? x + w : x1);
  let xx = x; if (x0 !== undefined && x0 > x) xx = x + Math.floor((x0 - x) / tw) * tw;
  for (; xx < end; xx += tw) env(k, xx, y, sx, sy, Math.min(tw, x + w - xx) * 2, sh);
}
function mossLedge(x, y, w, x0, x1) { // stone ledge: walkable top sits 0.9 below the art's top edge
  const t = y - 0.9;
  if (w < 30) { envTile('moss', 28, 0, 124, 55, x, t, w); return; }
  env('moss', x, t, 0, 0, 28, 55);
  envTile('moss', 28, 0, 124, 55, x + 14, t, w - 28, x0, x1);
  env('moss', x + w - 14, t, 152, 0, 28, 55);
}
// a counterweight post: rope x, ground y and art scale k (art pixels to screen pixels)
function cwRope(x, ground, k, lift) {
  const a = k / 2;
  return { x, ground, lift, img: k < 0.8 ? 'cwS' : 'cwL', a,
    fx: x - 197 * a, fy: ground - 328 * a, top: ground - 231 * a, bot: ground - 151 * a,
    wx: x - 45 * a, wy0: ground - 153 * a, wh: 143 * a };
}
const NATIVE = { yasuke: 1, shiori: -1, hana: 1, ren: 1, seals: 1, guard: 1, pilgrim: 1, nami: -1 }; // which way each sheet's art faces
function spr(a, f, x, y, face, o) {
  const fr = ATLAS[a].f[f], im = IMG[a];
  if (!fr || !im) return;
  const s = (o && o.s) || 0.5;
  ctx.save();
  ctx.translate(Math.round(x * 2) / 2, Math.round(y * 2) / 2);
  if (face !== NATIVE[a]) ctx.scale(-1, 1);
  if (o && o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  ctx.drawImage(im, fr[0], fr[1], fr[2], fr[3], -fr[4] * s, -fr[5] * s, fr[2] * s, fr[3] * s);
  if (o && o.flash) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = o.flash; ctx.drawImage(im, fr[0], fr[1], fr[2], fr[3], -fr[4] * s, -fr[5] * s, fr[2] * s, fr[3] * s); }
  ctx.restore();
}

// ---------------------------------------------------------------- input
// A = jump, B = sword. Up + B throws a bronze seal, Down + B in the air is the descending slash.
const KEYS = ['left', 'right', 'up', 'down', 'jump', 'sword', 'star', 'start'];
const held = {}, prev = {}, press = {}, kb = {}, latch = {}, tc = {};
KEYS.forEach(k => { held[k] = prev[k] = press[k] = kb[k] = latch[k] = tc[k] = 0; });
const keymap = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', KeyX: 'jump', KeyK: 'jump', KeyZ: 'sword', KeyJ: 'sword', KeyC: 'star', KeyL: 'star', Enter: 'start' };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = keymap[e.code];
  if (k) { e.preventDefault(); if (!kb[k]) latch[k] = 1; kb[k] = 1; }
  if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  if (e.code === 'KeyM') toggleMute();
  audioInit();
});
addEventListener('keyup', e => { const k = keymap[e.code]; if (k) kb[k] = 0; });
addEventListener('blur', () => { KEYS.forEach(k => { kb[k] = 0; tc[k] = 0; }); if (G.state === 'play') G.paused = true; });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') G.paused = true; });
function pollGamepad() {
  const gp = navigator.getGamepads ? Array.from(navigator.getGamepads()).find(g => g) : null;
  const o = { left: 0, right: 0, up: 0, down: 0, jump: 0, sword: 0, star: 0, start: 0 };
  if (!gp) return o;
  const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, b = i => gp.buttons[i] && gp.buttons[i].pressed;
  o.left = ax < -0.4 || b(14); o.right = ax > 0.4 || b(15); o.up = ay < -0.5 || b(12); o.down = ay > 0.5 || b(13);
  o.jump = b(0); o.sword = b(2) || b(1); o.star = b(3); o.start = b(9);
  return o;
}
function pollInput() {
  const gp = pollGamepad();
  KEYS.forEach(k => {
    prev[k] = held[k];
    held[k] = (kb[k] || tc[k] || latch[k] || gp[k]) ? 1 : 0;
    press[k] = held[k] && !prev[k] ? 1 : (latch[k] && prev[k] ? 1 : 0);
    latch[k] = 0;
  });
}
const anyPress = () => press.jump || press.sword || press.star || press.start;

// ---------------------------------------------------------------- audio
let AC = null, master, musicGain, sfxGain, noiseBuf;
function audioInit() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = G.muted ? 0 : 0.5; master.connect(AC.destination);
    musicGain = AC.createGain(); musicGain.gain.value = 0.3; musicGain.connect(master);
    sfxGain = AC.createGain(); sfxGain.gain.value = 0.7; sfxGain.connect(master);
    noiseBuf = AC.createBuffer(1, AC.sampleRate * 0.5, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    mus.next = AC.currentTime + 0.05;
  } catch (e) { AC = null; }
}
function tone(f, t0, dur, type, vol, dest, slide) {
  if (!AC) return;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.03);
}
function noise(t0, dur, vol, hp, dest) {
  if (!AC) return;
  const s = AC.createBufferSource(); s.buffer = noiseBuf;
  const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  s.connect(f); f.connect(g); g.connect(dest || sfxGain); s.start(t0); s.stop(t0 + dur + 0.02);
}
function sfx(n) {
  if (!AC || G.muted) return;
  const t = AC.currentTime;
  switch (n) {
    case 'jump': tone(220, t, 0.16, 'square', 0.08, sfxGain, 520); break;
    case 'slash': noise(t, 0.12, 0.35, 2500); tone(900, t, 0.08, 'sawtooth', 0.04, sfxGain, 300); break;
    case 'seal': tone(700, t, 0.1, 'triangle', 0.1, sfxGain, 1100); tone(1400, t, 0.06, 'square', 0.03, sfxGain); break;
    case 'clink': tone(2400, t, 0.1, 'square', 0.08, sfxGain, 1800); tone(3100, t + 0.03, 0.08, 'triangle', 0.06, sfxGain); break;
    case 'kill': noise(t, 0.2, 0.3, 600); tone(300, t, 0.2, 'square', 0.08, sfxGain, 80); break;
    case 'hurt': tone(400, t, 0.3, 'sawtooth', 0.12, sfxGain, 100); break;
    case 'die': [0, 1, 2, 3, 4].forEach(i => tone(500 - i * 70, t + i * 0.12, 0.14, 'square', 0.1, sfxGain)); break;
    case 'pick': [0, 1, 2].forEach(i => tone(660 * Math.pow(1.26, i), t + i * 0.06, 0.12, 'square', 0.08, sfxGain)); break;
    case 'life': [0, 2, 4, 7, 12].forEach((s, i) => tone(523 * Math.pow(2, s / 12), t + i * 0.08, 0.15, 'square', 0.09, sfxGain)); break;
    case 'rope': noise(t, 0.08, 0.4, 1500); tone(180, t, 0.25, 'square', 0.08, sfxGain, 90); break;
    case 'thud': noise(t, 0.3, 0.4, 120); tone(70, t, 0.3, 'sine', 0.3, sfxGain, 40); break;
    case 'gong': [196, 294, 392].forEach((f, i) => tone(f, t, 1.6, 'sine', 0.16 / (i + 1), sfxGain, f * 0.98)); noise(t, 0.2, 0.15, 3000); break;
    case 'bounce': tone(120, t, 0.18, 'sine', 0.3, sfxGain, 300); tone(240, t, 0.12, 'square', 0.06, sfxGain, 600); break;
    case 'brace': tone(160, t, 0.06, 'square', 0.06, sfxGain); break;
    case 'dart': noise(t, 0.18, 0.18, 1800); tone(1200, t, 0.18, 'sawtooth', 0.03, sfxGain, 500); break;
    case 'fire': noise(t, 0.45, 0.16, 200); break;
    case 'boss': tone(80, t, 0.6, 'sawtooth', 0.15, sfxGain, 50); break;
    case 'thunder': noise(t, 0.08, 0.6, 5000); noise(t + 0.05, 1.1, 0.5, 160); tone(60, t + 0.04, 1.0, 'sawtooth', 0.2, sfxGain, 30); tone(1800, t, 0.12, 'square', 0.05, sfxGain, 300); break;
    case 'seal-get': [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(392 * Math.pow(2, s / 12), t + i * 0.07, 0.3, 'triangle', 0.12, sfxGain)); break;
  }
}
// ---------------------------------------------------------------- music (all original, synthesised live)
// Arcade themes: fast square-wave leads in Japanese scales with a harmony voice, bouncing bass and drums.
// Burning Terraces: a slow, swung hip-hop beat with dusty drums, electric piano, strings and vinyl crackle.
function vox(f, t0, dur, type, vol, o) {
  if (!AC) return;
  o = o || {};
  const g = AC.createGain(), a = o.a || 0.005, out = o.dest || musicGain;
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + a);
  g.gain.setValueAtTime(vol, t0 + Math.max(a, dur * (o.hold || 0.3))); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  let node = g;
  if (o.lp) { const fl = AC.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; fl.Q.value = o.q || 0.7; fl.connect(g); node = fl; }
  for (const dt of (o.det || [0])) {
    const os = AC.createOscillator(); os.type = type; os.frequency.setValueAtTime(f, t0); os.detune.value = dt;
    if (o.vib) { const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = 5.5; lg.gain.setValueAtTime(0, t0); lg.gain.linearRampToValueAtTime(f * o.vib, t0 + Math.min(0.25, dur)); l.connect(lg); lg.connect(os.frequency); l.start(t0); l.stop(t0 + dur + 0.05); }
    if (o.bend) os.frequency.exponentialRampToValueAtTime(f * o.bend, t0 + dur);
    os.connect(node); os.start(t0); os.stop(t0 + dur + 0.05);
  }
  g.connect(out);
}
function nz(t0, dur, vol, type, freq, q) {
  if (!AC) return;
  const s = AC.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.8;
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  s.connect(f); f.connect(g); g.connect(musicGain); s.start(t0, Math.random() * 0.3); s.stop(t0 + dur + 0.02);
}
const kick = (t, v, len) => { vox(140, t, len || 0.32, 'sine', v, { bend: 0.3, hold: 0.1 }); nz(t, 0.02, v * 0.3, 'lowpass', 900); };
const snare = (t, v) => { nz(t, 0.16, v, 'bandpass', 1900, 0.6); vox(190, t, 0.09, 'triangle', v * 0.5, { bend: 0.7, hold: 0.1 }); };
const hat = (t, v, open) => nz(t, open ? 0.16 : 0.035, v, 'highpass', 7500);
const nf = m => 440 * Math.pow(2, (m - 69) / 12);
// a phrase: one entry per step, a scale degree, -1 rest, -2 hold the note before
function phraseNote(arr, st) {
  const d = arr[st % arr.length]; if (d < 0) return null;
  let n = 1; while (arr[(st + n) % arr.length] === -2 && n < 16) n++;
  return { d, n };
}
const sc = (scale, d) => Math.floor(d / scale.length) * 12 + scale[((d % scale.length) + scale.length) % scale.length];
const MINP = [0, 3, 5, 7, 10], INS = [0, 1, 5, 7, 8];
const TRACKS = {
  // heroic arcade theme in D minor pentatonic (title, story, cards, ending)
  story: { bpm: 138, div: 2, swing: 0, root: 62, scale: MINP,
    lead: [4, -2, 5, 6, 7, -2, 6, 5, 4, -2, 2, 3, 4, -2, -1, -1, 4, -2, 5, 6, 7, -2, 9, 8, 7, -2, 6, 5, 6, -2, -2, -1,
      8, -2, 7, 8, 9, -2, 8, 7, 6, -2, 5, 6, 7, -2, 5, 4, 5, -2, 4, 3, 2, -2, 3, 4, 0, -2, -2, -2, -1, -1, 2, 3],
    prog: [0, 4, 2, 3, 0, 4, 2, 0],
    tick(st, t, sp) {
      const n = phraseNote(this.lead, st);
      if (n) { const f = nf(this.root + sc(this.scale, n.d)); vox(f, t, sp * n.n * 0.95, 'square', 0.07, { vib: n.n > 2 ? 0.012 : 0, lp: 3500 });
        vox(nf(this.root + sc(this.scale, n.d - 2)), t, sp * n.n * 0.9, 'square', 0.035, { lp: 2200 }); }
      const bar = Math.floor(st / 8), r = this.root - 24 + sc(this.scale, this.prog[bar % 8]);
      vox(nf(r + (st % 2 ? 12 : 0)), t, sp * 0.9, 'triangle', 0.24);
      if (st % 4 === 0) kick(t, 0.5, 0.18); if (st % 4 === 2) snare(t, 0.16); hat(t, st % 2 ? 0.03 : 0.05);
    } },
  // Shiori: fast and tense, in the Japanese "in" scale on B
  boss: { bpm: 172, div: 2, swing: 0, root: 59, scale: INS,
    lead: [5, -2, 6, 5, 8, -2, 9, 8, 10, -2, 9, 8, 6, -2, 5, -1, 5, -2, 6, 5, 8, -2, 9, 10, 11, -2, 10, 9, 10, -2, -2, -1,
      12, -2, 11, 10, 11, -2, 10, 9, 10, -2, 9, 8, 9, -2, 8, 6, 5, -2, 6, 8, 9, 8, 6, 5, 5, -2, -2, -2, -1, -1, 5, -1],
    prog: [0, 0, 3, 2, 0, 0, 1, 0],
    tick(st, t, sp) {
      const n = phraseNote(this.lead, st);
      if (n) { vox(nf(this.root + sc(this.scale, n.d)), t, sp * n.n * 0.95, 'square', 0.065, { vib: n.n > 2 ? 0.015 : 0, lp: 4000 });
        vox(nf(this.root + sc(this.scale, n.d - 3)), t, sp * n.n * 0.9, 'sawtooth', 0.022, { lp: 1600 }); }
      const bar = Math.floor(st / 8), r = this.root - 24 + sc(this.scale, this.prog[bar % 8]);
      vox(nf(r + (st % 2 ? 12 : 0)), t, sp * 0.85, 'sawtooth', 0.09, { lp: 700 });
      if (st % 2 === 0) kick(t, 0.45, 0.14); if (st % 4 === 2) snare(t, 0.2); hat(t, 0.04, st % 8 === 7);
      if (st % 32 === 0) vox(nf(this.root + 12), t, sp * 6, 'triangle', 0.05, { a: 0.02 });
    } },
  // Burning Terraces: 90 bpm boom-bap, swung sixteenths. A koto-style loop in D (in scale), filtered so it
  // sounds sampled, over hard dusty drums, deep bass, a breathy flute and vinyl crackle.
  board: { bpm: 90, div: 4, swing: 0.16,
    // two-bar koto loop: [step, midi, length in steps]
    loop: [[0, 74, 3], [3, 75, 1], [4, 79, 2], [6, 81, 2], [8, 82, 3], [11, 81, 1], [12, 79, 4],
      [16, 74, 2], [18, 70, 2], [20, 69, 3], [23, 70, 1], [24, 74, 2], [26, 75, 2], [28, 69, 4]],
    roots: [38, 38, 34, 33],
    flute: [-1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1,
      86, -2, -2, -2, -2, -2, 87, -2, 86, -2, 82, -2, -2, -2, -2, -2, 81, -2, -2, -2, 82, -2, 81, -2, 79, -2, -2, -2, -2, -2, -2, -1],
    tick(st, t, sp) {
      const s16 = st % 16, bar = Math.floor(st / 16) % 4, cyc = Math.floor(st / 64), lp = st % 32;
      // drums: heavy kick on 1, the "a" of 2 and the "and" of 3; cracking snare on 2 and 4; ghost notes
      if (s16 === 0 || s16 === 7 || s16 === 10 || (s16 === 13 && bar === 3)) kick(t, s16 === 0 ? 0.85 : 0.65, 0.4);
      if (s16 === 4 || s16 === 12) { snare(t, 0.34); nz(t, 0.05, 0.12, 'highpass', 4000); }
      if ((s16 === 9 || s16 === 15) && Math.random() < 0.6) snare(t, 0.05);
      if (s16 % 2 === 0) hat(t, s16 % 4 === 2 ? 0.055 : 0.035, s16 === 14 && bar === 1);
      else if (Math.random() < 0.35) hat(t, 0.015);
      // the koto loop, plucked and dulled like an old record (drops out for the first bar of every fourth cycle)
      if (!(cyc % 4 === 3 && st % 64 < 16)) for (const n of this.loop) if (n[0] === lp) {
        const f = nf(n[1] - 12) * (1 + (Math.random() - 0.5) * 0.004);
        vox(f, t, sp * n[2] + 0.5, 'sawtooth', 0.05, { lp: 1700, q: 2, hold: 0.02, bend: 0.998 });
        vox(f * 2, t, 0.25, 'triangle', 0.02, { hold: 0.01 });
      }
      // deep bass under the kick
      const r = this.roots[bar];
      if (s16 === 0) vox(nf(r), t, sp * 5, 'sine', 0.38, { hold: 0.6 });
      if (s16 === 10) vox(nf(r), t, sp * 3, 'sine', 0.3, { hold: 0.6 });
      if (s16 === 7 && bar % 2) vox(nf(r + 7), t, sp * 2, 'sine', 0.25, { hold: 0.5 });
      // breathy flute on every other cycle
      if (cyc % 2 === 1) { const m = this.flute[st % 64]; if (m > 0) { let n = 1; while (this.flute[(st + n) % 64] === -2) n++; const d = sp * n;
        vox(nf(m - 12), t, d, 'sine', 0.06, { a: 0.06, vib: 0.008, hold: 0.7, bend: m % 2 ? 1 : 0.995 }); nz(t, Math.min(d, 0.4), 0.015, 'bandpass', 1400, 1.5); } }
      // vinyl crackle
      if (Math.random() < 0.45) nz(t + Math.random() * sp, 0.006, 0.025 + Math.random() * 0.035, 'highpass', 2500);
    } },
};
const mus = { track: null, step: 0, next: 0 };
function playMusic(k) { const tr = TRACKS[k] || null; if (mus.track === tr) return; mus.track = tr; mus.step = 0; if (AC) mus.next = AC.currentTime + 0.08; }
setInterval(() => {
  if (!AC || !mus.track || G.paused || G.muted) return;
  const tr = mus.track, sp = 60 / tr.bpm / tr.div;
  if (mus.next < AC.currentTime - 0.3) mus.next = AC.currentTime + 0.05;
  while (mus.next < AC.currentTime + 0.2) {
    tr.tick(mus.step, mus.next + (mus.step % 2 ? tr.swing * sp : 0), sp);
    mus.next += sp; mus.step++;
  }
}, 40);

// ---------------------------------------------------------------- game state
let hi = 0; try { hi = +localStorage.getItem('yasuke_hi') || 0; } catch (e) {}
const G = { board: 1, state: 'title', t: 0, timer: 0, score: 0, lives: 3, hp: 4, shield: false, seals: [false, false, false], paused: false, muted: false, flash: 0, shake: 0, hitstop: 0, banner: null };
let S = null, P = null, E = [], B = [], PART = [], FX = [], CORPSE = [], BOLT = [];
const cam = { x: 0, y: 0 };
function addScore(n, x, y) {
  G.score += n;
  if (x !== undefined) FX.push({ x, y, txt: '' + n, life: 50 });
  if (G.score > hi) { hi = G.score; try { localStorage.setItem('yasuke_hi', hi); } catch (e) {} }
}

// ---------------------------------------------------------------- board 1: Burning Terraces
// World units: 1 unit = 2 screen pixels. The ground is at y 230, the first ledge at -30, the summit at -290.
// Each climb is 260 high, more than the tallest leap (about 242), so the lifted terraces are the way up.
const BUILD = {}, BOSS = {}, SOLID = {}, PLAT = {}, SFX2 = {};
function buildBoard() { return (BUILD[G.board] || (G.board === 2 ? buildBoard2 : buildBoard1))(); }
function buildBoard1() {
  const s = { id: 1, bg: 'bg1', name: 'BURNING TERRACES', seal: 'ember', w: 3440, climbs: [], sluices: [], arenaY: -200, makeBoss: makeShiori,
    card: ['CUT THE TWO COUNTERWEIGHT ROPES, RIDE THE TERRACES UP,', 'AND STEAL THE EMBER SEAL FROM THE HILLSIDE SHRINE.'], color: '#ff9a4a', solids: [], plats: [], lifts: [], ropes: [], vents: [], hazards: [], items: [], cps: [], placed: [], hints: [],
    camTop: -660, arenaX: 2960, killY: 440 };
  const sol = (x, y, w, h, k) => { const o = { x, y, w, h, k: k || 'earth' }; s.solids.push(o); return o; };
  const plat = (x, y, w, k) => { const o = { x, y, w, k: k || 'wood' }; s.plats.push(o); return o; };
  // --- foot of the hill
  sol(-40, -140, 60, 370, 'mark');            // marked cliff at the far left
  sol(80, -140, 16, 290, 'mark');             // marked hanging post: brace between the two to climb
  plat(20, -140, 60, 'wood');
  s.items.push({ type: 'ivory', x: 52, y: -158 });
  sol(-40, 230, 1220, 200, 'earth');
  sol(300, 200, 220, 30, 'terrace');
  sol(620, 176, 140, 54, 'terrace');
  plat(220, 160, 70); plat(430, 120, 80); plat(560, 92, 56);
  s.items.push({ type: 'rice', x: 470, y: 104 });
  s.items.push({ type: 'scroll', x: 255, y: 144 });
  s.vents.push({ x: 570, y: 230, ph: 0 });
  s.placed.push(['guard', 380, 200, 310, 510], ['pilgrim', 690, 176], ['guard', 900, 230, 800, 1020], ['pilgrim', 588, 92]);
  // --- the counterweight cliff
  sol(1180, -30, 320, 460, 'earth');
  const lift1 = { x: 1100, w: 72, y0: 222, y1: -30, y: 222, k: 'lift', st: 'locked', t: 0 };
  s.lifts.push(lift1); s.plats.push(lift1);
  s.ropes.push(cwRope(1070, 230, 0.56, lift1));
  s.hints.push({ x0: 960, x1: 1180, y0: 120, y1: 240, txt: 'SLASH THE ROPE (B) TO DROP THE COUNTERWEIGHT' });
  s.hints.push({ x0: 8, x1: 170, y0: -200, y1: 240, txt: 'MARKED WALLS: HOLD TOWARD ONE IN THE AIR TO BRACE, THEN JUMP' });
  const lift2 = { x: 1508, w: 72, y0: -30, y1: -290, y: -30, k: 'lift', st: 'locked', t: 0 };
  s.lifts.push(lift2); s.plats.push(lift2);
  s.ropes.push(cwRope(1446, -30, 1.0, lift2));
  s.hints.push({ x0: 1380, x1: 1505, y0: -60, y1: -20, txt: 'JUMP AND SLASH THE HIGH ROPE' });
  s.placed.push(['guard', 1300, -30, 1200, 1400]);
  s.vents.push({ x: 1300, y: -30, ph: 50 });
  // --- the summit path
  sol(1580, -290, 680, 720, 'earth');
  sol(1800, -308, 26, 18, 'drum');
  plat(1780, -566, 64, 'wood');
  s.items.push({ type: 'crest', x: 1812, y: -582 });
  s.hints.push({ x0: 1700, x1: 1880, y0: -340, y1: -280, txt: 'DOWN + B IN THE AIR: DESCENDING SLASH. BOUNCE OFF THE DRUM' });
  sol(2000, -320, 120, 30, 'terrace');
  s.items.push({ type: 'scroll', x: 2100, y: -336 });
  s.placed.push(['guard', 1950, -290, 1880, 1990], ['pilgrim', 2070, -320], ['guard', 2180, -290, 2130, 2250]);
  s.vents.push({ x: 2150, y: -290, ph: 30 });
  // fire pit under a low rock overhang: too wide to glide across, so ring the far gong to lower the bridge
  sol(2240, -760, 340, 400, 'rock');
  s.hazards.push({ x: 2260, y: -282, w: 300, h: 300, k: 'pitfire' });
  s.gong = { x: 2574, y: -318, r: 9, rung: false, ring: 0 };
  s.bridge = { x: 2260, y: -290, w: 0, full: 300, k: 'bridge' };
  s.plats.push(s.bridge);
  s.hints.push({ x0: 2150, x1: 2262, y0: -340, y1: -280, txt: 'UP + B: THROW A BRONZE SEAL AT THE GONG' });
  sol(2560, -290, 900, 720, 'earth');
  // --- the hillside shrine
  plat(2716, -350, 60);
  s.items.push({ type: 'rice', x: 2746, y: -366 });
  s.placed.push(['pilgrim', 2660, -290], ['guard', 2840, -290, 2780, 2900]);
  plat(3044, -366, 70); plat(3290, -366, 70);
  s.cps.push({ x: 140, y: 230 }, { x: 1214, y: -30 }, { x: 1620, y: -290 }, { x: 2205, y: -290 }, { x: 2920, y: -290 });
  s.altar = { x: 3378, y: -290 };
  // where fresh enemies keep arriving: walking in from the screen edge or dropping from above
  s.zones = [{ x0: 140, x1: 1040, y: 230 }, { x0: 1200, x1: 1490, y: -30 }, { x0: 1600, x1: 2240, y: -290 }, { x0: 2580, x1: 2900, y: -290 }];
  s.waveT = 360;
  s.hints.push({ x0: 560, x1: 800, y0: 60, y1: 240, txt: 'SLASH A THROWN CHARM TO KNOCK IT BACK' });
  return s;
}

// ---------------------------------------------------------------- board 2: Flooded Foundry
// Quays at y 220 over dark water, iron gantries above, chains to climb. Two sluice wheels:
// the first raises the hall gate, both together power the freight lift up to Nami's vault.
function buildBoard2() {
  const s = { id: 2, bg: 'bg2', name: 'FLOODED FOUNDRY', seal: 'tide', w: 3800, solids: [], plats: [], lifts: [], ropes: [], vents: [], hazards: [], items: [], cps: [], placed: [], hints: [],
    climbs: [], sluices: [], camTop: -560, arenaX: 3200, arenaY: -250, arenaCamY: -550, killY: 440, makeBoss: makeNami,
    card: ['OPEN BOTH SLUICES, RIDE THE FREIGHT LIFT,', 'AND STEAL THE TIDE SEAL FROM THE VAULT ABOVE THE SPILLWAY.'], color: '#7fe0d0' };
  const sol = (x, y, w, h, k) => { const o = { x, y, w, h, k: k || 'quay' }; s.solids.push(o); return o; };
  const plat = (x, y, w, k, post) => { const o = { x, y, w, k: k || 'plank', post }; s.plats.push(o); return o; };
  const gantry = (x, y, post) => plat(x, y, 120, 'gantry', post);
  const chain = (x, top, bot) => s.climbs.push({ x, top, bot, k: 'chain' });
  const water = (x, w) => s.hazards.push({ x, y: 236, w, h: 210, k: 'water' });
  s.gong = { x: -999, y: -999, r: 0, rung: true, ring: 0 };
  s.bridge = { x: -999, y: 9999, w: 0, full: 0, k: 'bridge' };
  // --- the loading quay
  sol(-40, 220, 700, 220);
  gantry(260, 110, 220); chain(286, 110, 220);
  s.items.push({ type: 'rice', x: 350, y: 94 });
  s.placed.push(['guard', 520, 220, 430, 640]);
  // --- flooded channel: stepping posts, or the gantry above
  water(660, 260);
  sol(722, 198, 22, 242, 'post'); sol(796, 188, 22, 252, 'post'); sol(868, 202, 22, 238, 'post');
  gantry(720, 60, 236);
  s.items.push({ type: 'scroll', x: 780, y: 44 });
  // --- the long quay to the hall gate
  sol(920, 220, 800, 220);
  gantry(1060, 90, 220); gantry(1300, 10, 220); chain(1326, 10, 220);
  s.items.push({ type: 'crest', x: 1360, y: -6 });
  s.placed.push(['pilgrim', 1120, 90], ['guard', 1180, 220, 1000, 1290], ['guard', 1520, 220, 1420, 1640]);
  s.sluices.push({ x: 1672, y: 220, open: false, rot: 0, id: 1 });
  s.gate = sol(1720, 100, 40, 120, 'gate'); s.gate.y1 = -40;
  sol(1720, -470, 40, 570, 'rock'); sol(1720, 220, 40, 220);
  // --- the great hall: low quays over the water, gantries climbing to the second sluice
  sol(1760, 220, 300, 220); water(2060, 150); plat(2110, 214, 50);
  sol(2210, 220, 400, 220); water(2610, 160);
  sol(2770, 220, 352, 220);
  gantry(1840, 60, 220); chain(1866, 60, 220);
  gantry(2020, -60, 236); plat(2160, -180, 56);
  s.items.push({ type: 'ivory', x: 2188, y: -196 });
  gantry(2300, 60, 220);
  s.items.push({ type: 'rice', x: 2360, y: 44 });
  gantry(2480, -60, 220); chain(2506, -60, 220);
  gantry(2660, -170, 236); gantry(2780, -170, 220); chain(2806, -170, 220);
  s.sluices.push({ x: 2870, y: -170, open: false, rot: 0, id: 2 });
  s.items.push({ type: 'scroll', x: 2420, y: 204 });
  s.placed.push(['guard', 1900, 220, 1780, 2050], ['pilgrim', 2080, -60], ['guard', 2400, 220, 2230, 2600], ['guard', 2520, -60, 2486, 2594], ['guard', 2900, 220, 2790, 3040], ['pilgrim', 2810, -170]);
  // --- the freight lift and Nami's vault
  const lift = { x: 3050, w: 72, y0: 212, y1: -300, y: 212, k: 'lift', st: 'locked', t: 0 };
  s.lifts.push(lift); s.plats.push(lift); s.freight = lift;
  sol(3122, -260, 620, 700, 'rock');
  sol(3122, -300, 620, 40);
  sol(3742, -820, 80, 1260, 'rock');
  gantry(3240, -390, -300); gantry(3520, -390, -300); gantry(3380, -475, -300); chain(3440, -475, -300);
  s.altar = { x: 3636, y: -300 };
  s.cps.push({ x: 140, y: 220 }, { x: 960, y: 220, any: true }, { x: 1800, y: 220, any: true }, { x: 2800, y: 220, any: true }, { x: 3160, y: -300 });
  s.zones = [{ x0: 150, x1: 650, y: 220 }, { x0: 950, x1: 1700, y: 220 }, { x0: 1780, x1: 3040, y: 220 }, { x0: 1820, x1: 2920, y: -60, air: true }];
  s.waveT = 360;
  s.hints.push({ x0: 180, x1: 420, y0: 60, y1: 240, txt: 'HOLD UP AT A CHAIN TO CLIMB. JUMP TO LEAP OFF' });
  s.hints.push({ x0: 1540, x1: 1722, y0: 120, y1: 240, txt: 'SLASH THE SLUICE WHEEL TO OPEN THE GATE', need: 1 });
  s.hints.push({ x0: 2900, x1: 3122, y0: 120, y1: 240, txt: 'OPEN BOTH SLUICES TO POWER THE FREIGHT LIFT', need: 2 });
  s.hints.push({ x0: 2640, x1: 2960, y0: -280, y1: -100, txt: 'SLASH THE WHEEL OR THROW A SEAL AT IT', need: 2 });
  return s;
}

// ---------------------------------------------------------------- bodies and collision
function moveBody(o, grav, maxFall) {
  const hw = o.hw, hh = o.crouch ? 22 : o.hh;
  if (o.onGround && o.ground && (o.ground.dx || o.ground.dy)) { o.x += o.ground.dx || 0; o.y += o.ground.dy || 0; }
  o.vy = Math.min(o.vy + grav, Math.max(maxFall || 8, o.vy));
  o.x += o.vx;
  for (const s of S.solids) {
    if (o.x + hw > s.x && o.x - hw < s.x + s.w && o.y - hh < s.y + s.h && o.y > s.y + 0.5) {
      o.x = o.x < s.x + s.w / 2 ? s.x - hw : s.x + s.w + hw;
      o.vx = 0;
    }
  }
  const oy = o.y;
  o.y += o.vy;
  o.onGround = false; o.ground = null; o.bump = false;
  for (const s of S.solids) {
    if (o.x + hw > s.x && o.x - hw < s.x + s.w && o.y - hh < s.y + s.h && o.y > s.y) {
      if (o.vy >= 0 && oy <= s.y + 1) { o.y = s.y; o.vy = 0; o.onGround = true; o.ground = s; }
      else if (o.vy < 0) { o.y = s.y + s.h + hh; o.vy = 0; o.bump = true; }
    }
  }
  if (o.vy >= 0 && !o.onGround) {
    let best = null;
    for (const p of S.plats) {
      if (!p.w || o.drop > 0) continue;
      const py0 = p.py !== undefined ? p.py : p.y;
      if (o.x > p.x - 2 && o.x < p.x + p.w + 2 && oy <= py0 + 1 && o.y >= p.y) { if (!best || p.y < best.y) best = p; }
    }
    if (best) { o.y = best.y; o.vy = 0; o.onGround = true; o.ground = best; }
  }
  if (o.drop > 0) o.drop--;
  // marked walls next to the body, for the brace
  o.wallL = o.wallR = false;
  for (const s of S.solids) {
    if (s.k !== 'mark' || o.y - hh + 6 >= s.y + s.h || o.y - 6 <= s.y) continue;
    if (Math.abs(o.x - hw - (s.x + s.w)) < 1.5) o.wallL = true;
    if (Math.abs(o.x + hw - s.x) < 1.5) o.wallR = true;
  }
}
function solidHit(x, y, w, h) { for (const s of S.solids) if (x < s.x + s.w && x + w > s.x && y < s.y + s.h && y + h > s.y) return s; return null; }
function bounds() { return S.locked ? [S.arenaX + 8, S.arenaX + W - 8] : [8, S.w - 8]; }
function onScreen(x, y, m) { m = m || 0; return x > cam.x - m && x < cam.x + W + m && y > cam.y - m && y < cam.y + H + m; }

// ---------------------------------------------------------------- flow
function newPlayer(x, y) {
  return { x, y, vx: 0, vy: 0, hw: 7, hh: 34, face: 1, onGround: false, ground: null, jumpHold: 0, slash: 0, slashCd: 0, inv: 90, anim: 0, drop: 0, dead: 0, crouch: false,
    coyote: 0, buffer: 0, glide: false, leaping: false, air: false, brace: 0, braceCd: 0, lockX: 0, dive: false, throwT: 0, throwCd: 0, hurtT: 0, swordBuf: 0, climb: null, climbCd: 0 };
}
function makeEnemy(p) {
  const e = { type: p[0], x: p[1], y: p[2], sx: p[1], sy: p[2], l: p[3], r: p[4], vx: 0, vy: 0, hw: 7, hh: 38, face: -1, onGround: false, ground: null, drop: 0, hp: 1,
    st: 'walk', t: 40 + Math.random() * 60, anim: Math.random() * 100, flash: 0, dead: false };
  if (e.type === 'pilgrim') { e.hh = 29; e.st = 'stand'; e.t = 60 + Math.random() * 60; }
  return e;
}
function reach() { try { return Math.max(+localStorage.getItem('yasuke_reach') || 1, localStorage.getItem('yasuke_b2') === '1' ? 2 : 1); } catch (e) { return 1; } }
function b2Open() { return reach() > 1; }
function setReach(n) { try { if (n > reach()) localStorage.setItem('yasuke_reach', n); } catch (e) {} }
function newGame(board) { board = board || 1; G.score = 0; G.lives = 3; G.seals = board >= 4 ? [true, true, true] : [board > 1, board > 2, false]; G.board = board; G.storm = 0; startBoard(); }
function startBoard() {
  S = buildBoard();
  S.cp = 0; S.locked = false;
  E = S.placed.map(makeEnemy);
  S.boss = S.makeBoss();
  B = []; PART = []; FX = []; CORPSE = []; BOLT = []; G.banner = null; G.storm = 0; G.clearTxt = null;
  if (S.init) S.init();
  G.hp = 4; G.shield = false;
  P = newPlayer(S.cps[0].x, S.cps[0].y);
  snapCam();
  G.state = 'card'; G.timer = 220;
  playMusic('story');
}
function snapCam() { cam.x = camTargetX(); cam.y = camTargetY(); }
function camTargetX() { return S.locked ? S.arenaX : clamp(P.x - W * 0.42 + P.face * 18, 0, S.w - W); }
function camTargetY() { return S.locked && S.arenaCamY !== undefined ? S.arenaCamY : clamp(P.y - 172, S.camTop, 0); }
function respawn() {
  G.lives--;
  if (G.lives <= 0) { G.state = 'gameover'; G.timer = 0; playMusic(null); return; }
  const c = S.cps[S.cp];
  P = newPlayer(c.x, c.y);
  G.hp = 4;
  E = E.filter(e => !e.spawned);
  for (const e of E) if (!e.dead) Object.assign(e, makeEnemy([e.type, e.sx, e.sy, e.l, e.r]));
  S.waveT = 300;
  B = []; G.banner = null; S.gust = null;
  if (!S.boss.beaten) { S.boss = S.makeBoss(); S.locked = false; }
  if (S.onRespawn) S.onRespawn();
  snapCam();
  G.state = 'play';
  playMusic('board');
}

// ---------------------------------------------------------------- player
// Leaps are tall and floaty: hold A to rise higher, keep holding while falling to glide.
const MOVE = {
  run: 3.0, accel: 0.75, decel: 1.0, airAccel: 0.42, airMax: 1.12,
  jumpV: -8.8, holdGrav: 0.13, holdFrames: 32, rise: 0.34, fall: 0.3, maxFall: 7,
  cut: 0.62, glideGrav: 0.07, glideMax: 1.5, coyote: 7, buffer: 8,
  braceSlide: 0.8, pushVX: 3.0, pushVY: -8.4, diveV: 6.5, drumV: -10.6, bounceV: -7.4,
};
function updatePlayer() {
  const p = P;
  p.anim++;
  if (p.inv > 0) p.inv--;
  if (p.hurtT > 0) p.hurtT--;
  if (p.braceCd > 0) p.braceCd--;
  if (p.lockX > 0) p.lockX--;
  const ctl = p.hurtT <= 0;
  const ax = ctl ? held.right - held.left : 0;
  if (p.climbCd > 0) p.climbCd--;
  if (!p.climb && ctl && held.up && !p.dive && p.climbCd <= 0 && p.swordBuf <= 0 && !press.sword && S.climbs.length) {
    const c = S.climbs.find(c => Math.abs(p.x - c.x) < 12 && p.y > c.top + 26 && p.y - 30 < c.bot);
    if (c) { p.climb = c; p.x = c.x; p.vx = 0; p.vy = 0; p.brace = 0; p.glide = false; p.leaping = false; p.jumpHold = 0; p.crouch = false; p.onGround = false; p.ground = null; p.slash = 0; sfx('brace'); }
  }
  if (p.climb) { climbPlayer(p, ax, ctl); playerTail(p, ctl); return; }
  const wasCrouch = p.crouch;
  p.crouch = ctl && p.onGround && held.down && !p.dive;
  if (wasCrouch && !p.crouch && p.onGround && solidHit(p.x - p.hw, p.y - 34, p.hw * 2, 12)) p.crouch = true;
  // run and steer
  if (p.onGround) {
    const tv = p.crouch || p.throwT > 0 ? 0 : ax * MOVE.run;
    const a = ax && Math.sign(tv) === Math.sign(p.vx || tv) ? MOVE.accel : MOVE.decel;
    p.vx += clamp(tv - p.vx, -a, a);
  } else if (p.lockX <= 0 && !p.dive) {
    const am = MOVE.run * MOVE.airMax;
    if (ax) p.vx = clamp(p.vx + ax * MOVE.airAccel * (Math.sign(p.vx) !== ax ? 1.6 : 1), -am, am);
    else p.vx *= 0.985;
  }
  if (ax && !p.brace && p.slash <= 0) p.face = ax;
  // jump, with forgiving timing
  const jp = ctl && press.jump, jh = ctl && held.jump;
  if (p.onGround) p.coyote = MOVE.coyote; else if (p.coyote > 0) p.coyote--;
  if (jp) p.buffer = MOVE.buffer; else if (p.buffer > 0) p.buffer--;
  const canJump = p.onGround || (p.coyote > 0 && p.vy >= 0);
  if (p.brace && p.buffer > 0) {
    // push off a braced wall
    p.buffer = 0; p.vx = -p.brace * MOVE.pushVX; p.vy = MOVE.pushVY; p.jumpHold = 20; p.leaping = true; p.face = -p.brace;
    p.brace = 0; p.braceCd = 10; p.lockX = 9; sfx('jump');
    for (let i = 0; i < 5; i++) PART.push({ x: p.x - p.face * 7, y: p.y - 20 + rnd(-6, 6), vx: p.face * rnd(0.5, 1.5), vy: rnd(-0.5, 0.5), life: 14, c: 'rgba(230,220,200,0.8)', s: 2 });
  } else if (canJump && p.buffer > 0 && !p.dive) {
    p.buffer = 0; p.coyote = 0;
    if (held.down && p.onGround && p.ground && !p.ground.h) { p.drop = 12; p.vy = 1; p.crouch = false; }
    else {
      p.vy = MOVE.jumpV; p.jumpHold = MOVE.holdFrames; p.leaping = true; p.crouch = false; sfx('jump');
      for (let i = 0; i < 6; i++) PART.push({ x: p.x, y: p.y, vx: rnd(-1.2, 1.2), vy: rnd(-1, 0), life: 18, c: 'rgba(230,220,200,0.8)', s: 2 });
    }
  }
  // gravity: tall held leap, short tap, glide on the way down
  let g;
  p.glide = false;
  if (p.brace) g = MOVE.fall * 0.5;
  else if (p.dive) g = 0;
  else if (p.vy < 0) {
    if (jh && p.jumpHold > 0) { g = MOVE.holdGrav; p.jumpHold--; }
    else { g = MOVE.rise; if (!jh && p.leaping && p.jumpHold > 0) p.vy *= MOVE.cut; p.jumpHold = 0; }
  } else {
    g = MOVE.fall;
    if (held.down && !p.onGround && ctl) g = MOVE.fall * 1.6;
    else if (jh && !p.onGround && !p.drop) { p.glide = true; g = MOVE.glideGrav; }
  }
  if (!jh) p.jumpHold = 0;
  if (p.dive) { p.vy = MOVE.diveV; p.vx *= 0.9; }
  const wasGround = p.onGround, fv = p.vy;
  moveBody(p, g, p.glide ? MOVE.glideMax : MOVE.maxFall);
  if (p.glide && p.vy > MOVE.glideMax) p.vy = Math.max(MOVE.glideMax, p.vy - 0.6);
  if (p.bump) p.jumpHold = 0;
  // brace on a marked wall: hold toward it while in the air
  if (p.brace && (p.onGround || (p.brace > 0 ? !p.wallR : !p.wallL) || (p.brace > 0 ? !held.right : !held.left))) p.brace = 0;
  if (!p.brace && !p.onGround && !p.dive && p.braceCd <= 0 && ctl && p.vy > -2.5) {
    if (p.wallR && held.right) p.brace = 1; else if (p.wallL && held.left) p.brace = -1;
    if (p.brace) { p.face = p.brace; p.vx = 0; p.jumpHold = 0; sfx('brace'); }
  }
  if (p.brace) { p.vy = Math.min(p.vy, MOVE.braceSlide); p.vx = 0; }
  // landing
  if (p.onGround) {
    if (p.dive) {
      p.dive = false;
      if (p.ground && p.ground.k === 'drum') { p.vy = MOVE.drumV; p.jumpHold = 24; p.leaping = true; p.onGround = false; p.ground = null; sfx('bounce'); S.drumHit = 12; G.shake = 3; burst(p.x, p.y, '#ffd08a', 10); }
      else { G.shake = 3; for (let i = 0; i < 8; i++) PART.push({ x: p.x + rnd(-8, 8), y: p.y, vx: rnd(-2, 2), vy: rnd(-1.2, 0), life: 16, c: 'rgba(230,220,200,0.8)', s: 2 }); }
    }
    if (p.onGround) p.leaping = false;
  }
  if (p.onGround && !wasGround && fv > 3.5) for (let i = 0; i < 6; i++) PART.push({ x: p.x + rnd(-6, 6), y: p.y, vx: rnd(-1.5, 1.5), vy: rnd(-0.8, 0), life: 14, c: 'rgba(230,220,200,0.7)', s: 2 });
  if (p.glide && G.t % 4 === 0) PART.push({ x: p.x - p.face * 8 + rnd(-3, 3), y: p.y - rnd(6, 26), vx: -p.vx * 0.3, vy: -0.6, life: 14, c: 'rgba(255,255,255,0.55)', s: 1 });
  playerTail(p, ctl);
}
function playerTail(p, ctl) {
  const bd = bounds(); p.x = clamp(p.x, bd[0], bd[1]);
  // attacks: B slashes, Up + B throws a seal, Down + B in the air dives
  if (ctl && press.sword) p.swordBuf = 6; else if (p.swordBuf > 0) p.swordBuf--;
  if (ctl && (press.star || (held.star && p.throwCd <= 0))) { p.swordBuf = 0; throwSeal(); }
  else if (p.swordBuf > 0 && held.up && ctl) { p.swordBuf = 0; throwSeal(); }
  else if (p.swordBuf > 0 && held.down && !p.onGround && !p.brace && !p.dive && !p.climb && ctl) { p.swordBuf = 0; p.dive = true; p.slash = 0; p.glide = false; p.vx *= 0.5; sfx('slash'); }
  else if (p.swordBuf > 0 && p.slashCd <= 0 && !p.dive && ctl) {
    p.swordBuf = 0; p.slash = 16; p.slashCd = 13; p.air = !p.onGround; sfx('slash');
    if (p.air && p.vy > 0) p.vy *= 0.5;
  }
  if (p.slash > 0) p.slash--;
  if (p.slashCd > 0) p.slashCd--;
  if (p.throwT > 0) p.throwT--;
  if (p.throwCd > 0) p.throwCd--;
  // hazards and falls
  for (const hz of S.hazards) if (overlap(pbox(), [hz.x, hz.y, hz.w, hz.h])) { killPlayer(true); return; }
  if (p.y > S.killY) { killPlayer(true); return; }
  // checkpoints
  for (let i = S.cp + 1; i < S.cps.length; i++) { const c = S.cps[i]; if (p.x >= c.x && (c.any || Math.abs(p.y - c.y) < 70)) { S.cp = i; sfx('pick'); FX.push({ x: c.x, y: c.y - 40, txt: 'CHECKPOINT', life: 70, c: '#ffd34a' }); } }
  // the arena
  if (!S.locked && !S.boss.beaten && (S.lockAt ? S.lockAt(p) : p.x > S.arenaX + 40 && p.y < S.arenaY)) lockArena();
}
// On a chain, pipe or trunk: up and down climb, left and right turn to strike, jump leaps off.
function climbPlayer(p, ax, ctl) {
  const c = p.climb;
  p.glide = false; p.dive = false; p.crouch = false; p.onGround = false; p.ground = null; p.vx = 0; p.vy = 0;
  if (ax) p.face = ax;
  p.x = c.x;
  if (ctl && press.jump) {
    p.climb = null; p.climbCd = 12;
    if (held.down) { p.vy = 1; return; }
    const d = ax || p.face; p.face = d;
    p.vy = MOVE.jumpV * 0.95; p.jumpHold = MOVE.holdFrames; p.leaping = true; p.vx = d * MOVE.run * 1.05; p.lockX = 5; sfx('jump');
    for (let i = 0; i < 5; i++) PART.push({ x: p.x, y: p.y - 18 + rnd(-6, 6), vx: -d * rnd(0.5, 1.5), vy: rnd(-0.5, 0.5), life: 14, c: 'rgba(230,220,200,0.8)', s: 2 });
    return;
  }
  const v = !ctl || p.slash > 0 || p.throwT > 0 ? 0 : held.up ? -2.4 : held.down ? 3 : 0;
  p.y = Math.max(c.top + 34, p.y + v);
  p.climbStep = (p.climbStep || 0) + Math.abs(v);
  if (p.y >= c.bot) { p.y = c.bot; p.climb = null; p.climbCd = 10; }
}
function pbox() { const p = P, h = p.crouch ? 22 : 34; return [p.x - 6, p.y - h + 2, 12, h - 2]; }
function slashBox() {
  const p = P, k = p.slash;
  if (k < 6 || k > 12) return null;
  if (p.air) return p.face > 0 ? [p.x - 4, p.y - 46, 40, 50] : [p.x - 36, p.y - 46, 40, 50];
  if (p.crouch) return p.face > 0 ? [p.x, p.y - 24, 36, 22] : [p.x - 36, p.y - 24, 36, 22];
  return p.face > 0 ? [p.x, p.y - 38, 36, 36] : [p.x - 36, p.y - 38, 36, 36];
}
function diveBox() { const p = P; return p.dive ? [p.x - 10, p.y - 10, 20, 18] : null; }
function throwSeal() {
  const p = P;
  if (p.throwCd > 0 || p.brace || B.filter(b => b.own === 'p' && b.kind === 'seal').length >= 4) return;
  p.throwT = 8; p.throwCd = 7; p.slash = 0;
  B.push({ own: 'p', kind: 'seal', x: p.x + p.face * 12, y: p.y - (p.crouch ? 14 : 22), vx: p.face * 7.6, vy: 0, life: 90 });
  sfx('seal');
}
function hurtPlayer(fromX) {
  const p = P;
  if (p.inv > 0 || p.dead || G.state !== 'play' || S.noHurt) return;
  p.inv = 75; p.hurtT = 18; p.climb = null; p.climbCd = 20; p.brace = 0; p.dive = false; p.slash = 0; p.leaping = false; p.jumpHold = 0;
  p.vy = -3.6; p.vx = (p.x < fromX ? -1 : 1) * 2.2; G.hitstop = 5; G.shake = 6;
  if (G.shield) { G.shield = false; sfx('clink'); burst(p.x, p.y - 18, '#e0a050', 14); return; }
  G.hp--; sfx('hurt'); burst(p.x, p.y - 18, '#c0262e', 10);
  if (G.hp <= 0) killPlayer(false);
}
function killPlayer(fell) {
  const p = P;
  if (p.dead) return;
  p.dead = 1; p.climb = null; G.hp = 0; p.vx = 0; p.vy = fell ? 0 : -2; p.fell = fell; p.brace = 0; p.dive = false; p.slash = 0;
  G.state = 'dying'; G.timer = 110; G.shake = 10; sfx('die');
  if (fell) burst(p.x, Math.min(p.y, cam.y + H), '#ff9a3a', 24);
}

// ---------------------------------------------------------------- world objects
function updateLifts() {
  for (const L of S.lifts) {
    L.py = L.y; let v = 0;
    const riding = P && !P.dead && P.onGround && P.ground === L;
    if (L.st === 'up') { v = -1.7; if (L.y + v <= L.y1) { v = L.y1 - L.y; L.st = 'top'; L.t = 0; } }
    else if (L.st === 'down') { v = 2.2; if (riding) L.st = 'up'; else if (L.y + v >= L.y0) { v = L.y0 - L.y; L.st = 'bottom'; L.t = 0; } }
    else if (L.st === 'top') { if (riding) L.t = 0; else if (++L.t > 70) L.st = 'down'; }
    else if (L.st === 'bottom') { if (riding) { if (++L.t > 12) L.st = 'up'; } else L.t = 0; }
    L.y += v; L.dy = v;
  }
  if (S.gate && S.gateOpen && S.gate.y > S.gate.y1) { S.gate.y = Math.max(S.gate.y1, S.gate.y - 1.6); if (G.t % 8 === 0) sfx('brace'); G.shake = Math.max(G.shake, 1); }
  for (const w of S.sluices) if (w.open && w.spin > 0) { w.rot += w.spin * 0.02; w.spin--; }
  if (S.bridge.w < S.bridge.full && S.gong.rung) { S.bridge.w = Math.min(S.bridge.full, S.bridge.w + 5); if (G.t % 6 === 0) sfx('brace'); }
  if (S.gong.ring > 0) S.gong.ring--;
  if (S.drumHit > 0) S.drumHit--;
  for (const r of S.ropes) if (r.cut && r.wy < r.ground - r.wh) { r.wvy = (r.wvy || 0) + 0.4; r.wy = Math.min(r.ground - r.wh, r.wy + r.wvy); if (r.wy >= r.ground - r.wh) { sfx('thud'); G.shake = 6; burst(r.x, r.ground, '#9a8a70', 12); } }
  for (const v of S.vents) {
    const c = (G.t + v.ph) % 160;
    v.st = c < 50 ? 'off' : c < 95 ? 'warn' : 'fire';
    if (c === 95 && onScreen(v.x, v.y, 40)) sfx('fire');
  }
}
function cutRope(r) {
  if (r.cut) return;
  r.cut = true; r.wy = r.wy0;
  r.lift.st = 'up'; sfx('rope'); G.hitstop = 3;
  for (let i = 0; i < 10; i++) PART.push({ x: r.x, y: (r.top + r.bot) / 2, vx: rnd(-1.5, 1.5), vy: rnd(-2, 0), life: 24, c: '#c8a46a', s: 1, g: 0.15 });
  FX.push({ x: r.lift.x + r.lift.w / 2, y: r.lift.y - 30, txt: 'THE TERRACE RISES', life: 80, c: '#ffd34a' });
}
function openSluice(w) {
  if (w.open) return;
  w.open = true; w.spin = 90; sfx('rope'); G.hitstop = 3; G.shake = 4;
  for (let i = 0; i < 14; i++) PART.push({ x: w.x, y: w.y - 26, vx: rnd(-2, 2), vy: rnd(-2.5, 0.5), life: 30, c: i % 2 ? '#9fe0d8' : '#e8f8f4', s: 2, g: 0.12 });
  if (w.id === 1) { S.gateOpen = true; FX.push({ x: w.x - 40, y: w.y - 60, txt: 'THE HALL GATE RISES', life: 90, c: '#9fe0d8' }); }
  if (S.sluices.every(v => v.open)) { S.powered = true; S.freight.st = 'bottom'; G.banner = { txt: 'BOTH SLUICES OPEN. THE FREIGHT LIFT HAS POWER', t: 160 }; sfx('gong'); }
  else if (w.id === 2) FX.push({ x: w.x, y: w.y - 60, txt: 'ONE SLUICE LEFT', life: 90, c: '#9fe0d8' });
}
function sluiceBox(w) { return [w.x - 12, w.y - 44, 24, 32]; }
function ventBox(v) { return [v.x - 7, v.y - 46, 14, 46]; }

// ---------------------------------------------------------------- enemies
function ebox(e) { return [e.x - 7, e.y - e.hh, 14, e.hh]; }
function updateWaves() {
  if (S.locked || P.dead || S.boss.beaten) return;
  const z = S.zones.find(z => P.x >= z.x0 - 30 && P.x <= z.x1 + 30 && Math.abs(P.y - z.y) < 70);
  if (!z || --S.waveT > 0) return;
  S.waveT = (190 + Math.random() * 130) * (G.trial ? 0.55 : 1);
  if (E.filter(e => e.spawned && !e.dead).length >= (G.trial ? 5 : 3)) return;
  const side = Math.random() < 0.5 ? -1 : 1, type = Math.random() < 0.7 ? 'guard' : 'pilgrim';
  const ex = side < 0 ? cam.x - 14 : cam.x + W + 14;
  let e;
  if (type === 'guard' && !z.air && ex > z.x0 && ex < z.x1 && Math.random() < 0.6) { // marches in from the edge
    e = makeEnemy(['guard', ex, z.y, z.x0, z.x1]); e.face = -side;
  } else { // drops in from the treetops above
    const x = clamp(P.x + side * rnd(60, 150), z.x0, z.x1);
    e = makeEnemy([type, x, cam.y - 24, Math.max(z.x0, x - 130), Math.min(z.x1, x + 130)]);
    e.face = x < P.x ? 1 : -1; e.vy = 1;
    for (let i = 0; i < 6; i++) PART.push({ x: x + rnd(-8, 8), y: cam.y + 2, vx: rnd(-0.5, 0.5), vy: rnd(0.5, 1.5), life: 40, c: i % 2 ? '#b3262e' : '#d8703a', s: 2, g: 0.02 });
  }
  e.spawned = true;
  E.push(e);
}
function updateEnemy(e) {
  if (e.dead) return;
  e.anim++;
  if (e.flash > 0) e.flash--;
  if (!onScreen(e.x, e.y, 120)) return;
  const dx = P.x - e.x, dy = P.y - e.y;
  if (e.type === 'guard') {
    if (e.st === 'walk') {
      e.vx = e.face * 0.6;
      if ((e.face < 0 && e.x < e.l) || (e.face > 0 && e.x > e.r)) e.face = -e.face;
      if (!P.dead && Math.abs(dx) < 78 && Math.abs(dy) < 26) { e.face = Math.sign(dx) || 1; e.st = 'ready'; e.t = 20; e.vx = 0; }
    } else if (e.st === 'ready') { e.vx = 0; if (--e.t <= 0) { e.st = 'thrust'; e.t = 14; e.vx = e.face * 1.8; } }
    else if (e.st === 'thrust') { e.vx *= 0.85; if (--e.t <= 0) { e.st = 'rest'; e.t = 34; } }
    else if (e.st === 'rest') { e.vx = 0; if (--e.t <= 0) e.st = 'walk'; }
    moveBody(e, 0.4, 8);
    e.x = clamp(e.x, e.l - 4, e.r + 4);
    if (e.st === 'thrust' && !P.dead && overlap(spearBox(e), pbox())) hurtPlayer(e.x);
  } else if (e.type === 'pilgrim') {
    e.vx = 0; moveBody(e, 0.4, 8);
    if (!P.dead) e.face = Math.sign(dx) || e.face;
    if (e.st === 'stand') { if (--e.t <= 0 && Math.abs(dx) < 300 && Math.abs(dy) < 160) { e.st = 'cast'; e.t = 22; } }
    else if (e.st === 'cast') {
      if (--e.t <= 0) {
        e.st = 'stand'; e.t = 110 + Math.random() * 50;
        const sx = e.x + e.face * 8, sy = e.y - 22, tx = P.x, ty = P.y - 20, l = Math.hypot(tx - sx, ty - sy) || 1;
        B.push({ own: 'e', kind: 'charm', x: sx, y: sy, vx: (tx - sx) / l * 2.3, vy: (ty - sy) / l * 2.3, life: 240 });
      }
    }
  }
  if (!P.dead && overlap(ebox(e), pbox())) hurtPlayer(e.x);
}
function spearBox(e) { return e.face > 0 ? [e.x, e.y - 31, 38, 7] : [e.x - 38, e.y - 31, 38, 7]; } // matches the spear tip in the thrust art
function hitEnemy(e) {
  if (e.dead || e.flash > 0) return false;
  e.hp--; e.flash = 10;
  if (e.hp > 0) { sfx('clink'); return true; }
  e.dead = true; sfx('kill'); G.hitstop = 3; G.shake = 3;
  addScore(200, e.x, e.y - 34);
  burst(e.x, e.y - 14, e.type === 'pilgrim' ? '#d8b850' : '#c08a3a', 14);
  CORPSE.push({ type: e.type, x: e.x, y: e.y, face: e.face, vx: -e.face * 1.2, t: 0 });
  return true;
}

// ---------------------------------------------------------------- Shiori, guardian of the Ember Seal
// She throws her rope dart along the floor (jump it), then reels it in: that is the opening to strike.
// Below half health she also leaps to the shrine walls and throws down at an angle.
function makeShiori() { return { kind: 'shiori', name: 'SHIORI', title: 'SHIORI, GUARDIAN OF THE EMBER SEAL', x: 0, y: -290, vx: 0, vy: 0, hw: 7, hh: 31, face: -1, hp: 8, max: 8, st: 'wait', t: 0, inv: 0, dart: null, onGround: false, ground: null, drop: 0, anim: 0, beaten: false, gone: false, guardT: 0 }; }
function lockArena() {
  S.locked = true; S.cp = S.cps.length - 1;
  const b = S.boss;
  b.st = 'intro'; b.t = 80; b.x = S.arenaX + W - 70; b.y = -470; b.vy = 0; b.face = -1;
  if (b.kind === 'nami') { b.x = 3440; b.y = -640; b.t = 90; }
  if (BOSS[b.kind] && BOSS[b.kind].enter) BOSS[b.kind].enter(b);
  E.forEach(e => { if (!e.dead && e.x > S.arenaX - 40) e.dead = true; });
  B = B.filter(b => b.own === 'p');
  sfx('boss'); playMusic('boss');
  G.banner = { txt: b.title, t: 150 };
}
function bossBox(b) { return BOSS[b.kind] && BOSS[b.kind].box ? BOSS[b.kind].box(b) : [b.x - 8, b.y - 31, 16, 31]; }
function bossVulnerable(b) { if (BOSS[b.kind]) return BOSS[b.kind].vuln(b); if (b.kind === 'nami') return b.st === 'fold'; return b.st === 'reel' || b.st === 'hold' || (b.st === 'recoil' && b.inv <= 0); }
function hitBoss(src) {
  const b = S.boss;
  if (b.st === 'wait' || b.st === 'intro' || b.st === 'defeat' || b.gone || b.inv > 0) return 'none';
  if (BOSS[b.kind] && BOSS[b.kind].hit) return BOSS[b.kind].hit(b, src || 'sword');
  if (!bossVulnerable(b)) {
    if (b.guardT <= 0) { sfx('clink'); sparks(b.x - b.face * 4, b.y - 20); b.guardT = 14; FX.push({ x: b.x, y: b.y - 44, txt: 'BLOCKED', life: 30, c: '#9fd8ff' }); }
    return 'block';
  }
  b.hp--; b.inv = 18; b.dart = null; G.hitstop = 4; G.shake = 4; sfx('kill');
  burst(b.x, b.y - 20, '#3ab0a0', 10);
  if (b.hp <= 0) { b.st = 'defeat'; b.t = 120; b.vx = 0; addScore(2000, b.x, b.y - 50); playMusic(null); return 'hit'; }
  if (b.kind === 'nami') { b.st = 'recoil'; b.t = 26; b.vx = 0; return 'hit'; }
  b.st = 'recoil'; b.t = 34; b.vx = (b.x < P.x ? -1 : 1) * 1.5;
  return 'hit';
}
function bossThrow(b, tx, ty) {
  const hx = b.x + b.face * 19, hy = b.y - 14;
  const l = Math.hypot(tx - hx, ty - hy) || 1;
  b.dart = { ox: hx, oy: hy, dx: (tx - hx) / l, dy: (ty - hy) / l, len: 0, st: 'out', t: 0, sp: b.hp <= 4 ? 9.5 : 8.2 };
  sfx('dart');
}
function dartHead(d) { return [d.ox + d.dx * d.len, d.oy + d.dy * d.len]; }
function updateBoss() {
  const b = S.boss;
  if (b.st === 'wait' || b.gone) return;
  if (b.kind === 'nami') { updateNami(b); return; }
  if (BOSS[b.kind]) { BOSS[b.kind].update(b); return; }
  b.anim++;
  if (b.inv > 0) b.inv--;
  if (b.guardT > 0) b.guardT--;
  const toP = Math.sign(P.x - b.x) || 1;
  const L = S.arenaX + 14, Rr = S.arenaX + W - 14;
  const phase2 = b.hp <= 4;
  const high = b.y < -300;
  switch (b.st) {
    case 'intro': b.vy += 0.4; b.y = Math.min(-290, b.y + b.vy); if (--b.t <= 0) { b.st = 'idle'; b.t = 40; b.vy = 0; } break;
    case 'idle':
      b.vx = 0; b.face = toP;
      if (--b.t <= 0) {
        if (Math.abs(P.x - b.x) > 250 && !P.dead) { b.st = 'stalk'; }
        else if (Math.abs(P.x - b.x) < 44) { b.st = 'hop'; b.vx = -toP * 3.4; b.vy = -6.5; b.onGround = false; b.anim = 0; }
        else if (phase2 && Math.random() < 0.55) { b.st = 'leap'; const wall = b.x - L < Rr - b.x ? -1 : 1; b.wall = wall; b.vx = wall * 4.2; b.vy = -9.2; b.onGround = false; b.face = wall; b.anim = 0; }
        else { b.st = 'aim'; b.t = phase2 ? 20 : 28; }
      }
      break;
    case 'stalk': b.face = toP; b.vx = toP * 2.4; if (Math.abs(P.x - b.x) < 190) { b.vx = 0; b.st = 'aim'; b.t = 16; } break;
    case 'hop': if (b.onGround && b.anim > 4) { b.st = 'idle'; b.t = 14; } break;
    case 'aim': b.face = toP; if (--b.t <= 0) { bossThrow(b, b.x + b.face * 300, b.y - 9); b.st = 'throw'; } break;
    case 'leap': {
      const atWall = b.wall < 0 ? b.x <= L + 1 : b.x >= Rr - 1;
      if (atWall && b.y < -330) { b.st = 'perch'; b.t = 26; b.vx = 0; b.vy = 0; b.face = -b.wall; }
      else if (b.onGround && b.anim > 4) { b.st = 'idle'; b.t = 20; }
      break;
    }
    case 'perch': b.vx = 0; b.vy = 0; b.face = toP; if (--b.t <= 0) { bossThrow(b, P.x, P.y - 4); b.st = 'throw'; } break;
    case 'throw': case 'hold': case 'reel': {
      const d = b.dart;
      if (!d) { b.st = high ? 'drop' : 'idle'; b.t = 30; break; }
      if (d.st === 'out') {
        d.len += d.sp;
        const [hx, hy] = dartHead(d);
        if (d.len >= 270 || hx < L - 6 || hx > Rr + 6 || solidHit(hx - 2, hy - 2, 4, 4) || hy > -286) { d.st = 'hold'; d.t = 8; b.st = 'hold'; }
      } else if (d.st === 'hold') { if (--d.t <= 0) { d.st = 'reel'; b.st = 'reel'; } }
      else if (d.st === 'reel') { b.st = 'reel'; d.len -= phase2 ? 5.2 : 4.4; if (d.len <= 0) { b.dart = null; b.st = high ? 'drop' : 'idle'; b.t = phase2 ? 30 : 44; } }
      break;
    }
    case 'drop': b.vx = 0; if (b.onGround) { b.st = 'idle'; b.t = 26; } break;
    case 'recoil':
      b.vx *= 0.9;
      if (--b.t <= 0) {
        if (high) { b.st = 'drop'; break; }
        b.st = 'flee'; b.fleeTo = b.x < P.x ? L + 30 : Rr - 30;
        if (Math.abs(b.fleeTo - b.x) < 60) { b.fleeTo = b.fleeTo < b.x ? Rr - 30 : L + 30; b.vy = -7.5; b.onGround = false; }
      }
      break;
    case 'flee': b.face = Math.sign(b.fleeTo - b.x) || 1; b.vx = b.face * 3.4; if (Math.abs(b.fleeTo - b.x) < 6) { b.vx = 0; b.st = 'idle'; b.t = 24; } break;
    case 'defeat':
      b.vx = 0;
      if (--b.t <= 0) {
        b.gone = true; b.beaten = true;
        for (let i = 0; i < 30; i++) PART.push({ x: b.x + rnd(-10, 10), y: b.y - rnd(0, 30), vx: rnd(-1, 1), vy: rnd(-1.5, -0.2), life: 50, c: 'rgba(200,200,210,0.6)', s: 3 });
        S.items.push({ type: 'ember', x: S.altar.x, y: S.altar.y - 40 });
        G.banner = { txt: 'SHIORI ESCAPES. TAKE THE EMBER SEAL FROM THE ALTAR', t: 200 };
        playMusic('board');
      }
      break;
  }
  const hang = high && (b.st === 'perch' || b.st === 'throw' || b.st === 'hold' || b.st === 'reel');
  b.drop = 2; // she ignores the wooden ledges
  if (b.st !== 'intro') moveBody(b, hang ? 0 : 0.42, 8);
  b.x = clamp(b.x, L, Rr);
  // the dart head and her body hurt; her body only when she is not busy with the dart
  if (b.dart && b.dart.st === 'out') { const [hx, hy] = dartHead(b.dart); if (!P.dead && overlap([hx - 5, hy - 4, 10, 8], pbox())) hurtPlayer(hx); }
  if (!P.dead && (b.st === 'idle' || b.st === 'stalk' || b.st === 'leap') && overlap([b.x - 7, b.y - 30, 14, 30], pbox())) hurtPlayer(b.x);
}

// ---------------------------------------------------------------- Nami, guardian of the Tide Seal
// She points her fan at the level you stand on, then sweeps a wall of wind along it: change level.
// When she folds the fan and crouches, close in and strike. Below half health she sweeps twice.
const NAMI_SPOTS = [{ x: 3300, y: -390 }, { x: 3580, y: -390 }, { x: 3440, y: -475 }, { x: 3232, y: -300 }, { x: 3650, y: -300 }];
const LANES = [-300, -390, -475];
function makeNami() { return { kind: 'nami', name: 'NAMI', title: 'NAMI, GUARDIAN OF THE TIDE SEAL', x: 3440, y: -475, vx: 0, vy: 0, hw: 7, hh: 30, face: -1, hp: 8, max: 8, st: 'wait', t: 0, inv: 0, anim: 0, beaten: false, gone: false, guardT: 0, spot: 2, lane: 0, sweeps: 0 }; }
function laneOf(y) { return y > -345 ? 0 : y > -432 ? 1 : 2; }
function laneBand(i) { const top = i === 2 ? -600 : LANES[i + 1] + 4; return [top, LANES[i] + 2]; }
function namiLeap(b) {
  const far = NAMI_SPOTS.map((p, i) => i).filter(i => i !== b.spot).sort((a, c) => Math.abs(NAMI_SPOTS[a].x - P.x) - Math.abs(NAMI_SPOTS[c].x - P.x) + rnd(-120, 120)); // she lands within reach, so every opening can be taken
  const i = far[0], sp = NAMI_SPOTS[i], T = 40;
  b.spot = i; b.st = 'leap'; b.t = T; b.tx = sp.x; b.ty = sp.y;
  b.vx = (sp.x - b.x) / T; b.vy = (sp.y - b.y) / T - 0.5 * 0.3 * T; b.face = Math.sign(sp.x - b.x) || b.face;
  sfx('jump');
}
function updateNami(b) {
  b.anim++;
  if (b.inv > 0) b.inv--;
  if (b.guardT > 0) b.guardT--;
  const toP = Math.sign(P.x - b.x) || 1, phase2 = b.hp <= 4;
  switch (b.st) {
    case 'intro': b.vy += 0.35; b.y = Math.min(-475, b.y + b.vy); if (--b.t <= 0 && b.y >= -475) { b.st = 'idle'; b.t = 30; b.vy = 0; } break;
    case 'idle': b.face = toP; if (--b.t <= 0 && !P.dead) { b.st = 'aim'; b.lane = laneOf(P.y); b.t = phase2 ? 36 : 50; b.sweeps = phase2 ? 2 : 1; } break;
    case 'aim': b.face = toP; if (--b.t <= 0) { b.st = 'sweep'; b.t = 26; S.gust = { lane: b.lane, x: b.x + b.face * 14, dir: b.face, life: 140 }; sfx('dart'); sfx('fire'); } break;
    case 'sweep':
      if (--b.t <= 0) {
        if (--b.sweeps > 0) { b.st = 'aim'; const l = laneOf(P.y); b.lane = l !== b.lane ? l : (b.lane + 1 + (Math.random() < 0.5 ? 1 : 0)) % 3; b.t = 30; }
        else { b.st = 'fold'; b.t = phase2 ? 58 : 80; }
      }
      break;
    case 'fold': if (--b.t <= 0) namiLeap(b); break;
    case 'recoil': if (--b.t <= 0) namiLeap(b); break;
    case 'leap':
      b.vy += 0.3; b.x += b.vx; b.y += b.vy;
      if (--b.t <= 0) { b.x = b.tx; b.y = b.ty; b.vx = b.vy = 0; b.st = 'idle'; b.t = phase2 ? 14 : 24; for (let i = 0; i < 6; i++) PART.push({ x: b.x + rnd(-6, 6), y: b.y, vx: rnd(-1.2, 1.2), vy: rnd(-1, 0), life: 16, c: 'rgba(200,220,230,0.7)', s: 2 }); }
      break;
    case 'defeat':
      if (--b.t <= 0) {
        b.gone = true; b.beaten = true; S.gust = null;
        for (let i = 0; i < 30; i++) PART.push({ x: b.x + rnd(-10, 10), y: b.y - rnd(0, 30), vx: rnd(-1, 1), vy: rnd(-1.5, -0.2), life: 50, c: 'rgba(180,220,220,0.6)', s: 3 });
        S.items.push({ type: 'tide', x: S.altar.x, y: S.altar.y - 40 });
        G.banner = { txt: 'NAMI ESCAPES. TAKE THE TIDE SEAL FROM THE VAULT', t: 200 };
        playMusic('board');
      }
      break;
  }
  if (!P.dead && (b.st === 'idle' || b.st === 'aim' || b.st === 'leap') && overlap([b.x - 7, b.y - 28, 14, 28], pbox())) hurtPlayer(b.x);
}
function updateGust() {
  const g = S.gust;
  if (!g) return;
  g.x += g.dir * 6.5; g.life--;
  const [top, bot] = laneBand(g.lane);
  if (!P.dead && overlap([g.x - 14, top, 28, bot - top], pbox())) hurtPlayer(g.x - g.dir * 20);
  if (g.life <= 0 || g.x < S.arenaX - 30 || g.x > S.arenaX + W + 30) S.gust = null;
}
function drawGust() {
  const b = S.boss;
  if (b && b.kind === 'nami' && b.st === 'aim' && (G.t >> 2) % 2) { // the fan points along a level
    const [top, bot] = laneBand(b.lane);
    ctx.fillStyle = 'rgba(160,230,220,0.10)'; ctx.fillRect(S.arenaX, Math.max(top, cam.y), W, bot - Math.max(top, cam.y));
    for (let x = b.x + b.face * 20; x > S.arenaX && x < S.arenaX + W; x += b.face * 24) R(x, bot - 14, b.face * 10, 1, 'rgba(200,250,240,0.7)');
  }
  const g = S.gust;
  if (!g) return;
  const [top, bot] = laneBand(g.lane), t0 = Math.max(top, cam.y);
  ctx.fillStyle = 'rgba(190,240,235,0.28)'; ctx.fillRect(g.x - 14, t0, 28, bot - t0);
  for (let i = 0; i < 9; i++) { const y = t0 + ((i * 37 + G.t * 3) % Math.max(1, bot - t0)); R(g.x - g.dir * (8 + (i * 13) % 40), y, g.dir * 22, 1, 'rgba(235,255,250,0.85)'); }
}
function drawNami() {
  const b = S.boss;
  if (b.st === 'wait' || b.gone) return;
  if (b.st === 'defeat' && (b.t >> 2) % 2) return;
  const f = b.st === 'sweep' ? 'sweep' : b.st === 'fold' ? 'crouch' : b.st === 'leap' || b.st === 'intro' ? 'leap' : b.st === 'recoil' || b.st === 'defeat' ? 'stagger' : 'idle';
  spr('nami', f, b.x, b.y, b.face, { flash: b.inv > 10 ? 0.7 : 0 });
  if (b.st === 'fold' && (G.t >> 3) % 2) text('!', b.x, b.y - 36, '#ffd34a', 9, 'center');
}

// ---------------------------------------------------------------- attacks against the world
function resolveAttacks() {
  if (P.dead) return;
  const sb = slashBox(), db = diveBox(), b = S.boss;
  if (sb) {
    for (const r of S.ropes) if (!r.cut && overlap(sb, [r.x - 3, r.top, 6, r.bot - r.top + 6])) cutRope(r);
    for (const w of S.sluices) if (!w.open && overlap(sb, sluiceBox(w))) openSluice(w);
    for (const e of E) if (!e.dead && !e.slashed && overlap(sb, ebox(e))) { hitEnemy(e); e.slashed = true; }
    if (b.st !== 'wait' && !b.gone && !b.slashed && overlap(sb, bossBox(b))) { hitBoss('sword'); b.slashed = true; }
    if (S.switches) for (const w of S.switches) if (!w.on && w.sword !== false && overlap(sb, w.box())) w.hit('sword');
    if (b.dart && b.dart.st === 'out') { const [hx, hy] = dartHead(b.dart); if (overlap(sb, [hx - 5, hy - 4, 10, 8])) { b.dart.st = 'reel'; b.st = 'reel'; sfx('clink'); sparks(hx, hy); } }
  } else { for (const e of E) e.slashed = false; b.slashed = false; }
  if (db) {
    let hit = false;
    for (const e of E) if (!e.dead && overlap(db, ebox(e))) { hitEnemy(e); hit = true; }
    if (!b.gone && b.st !== 'wait' && overlap(db, bossBox(b))) { hitBoss('dive'); hit = true; }
    if (hit) { P.dive = false; P.vy = MOVE.bounceV; P.jumpHold = 10; P.leaping = true; sfx('bounce'); }
  }
}

// ---------------------------------------------------------------- projectiles, items, fx
function updateBullets() {
  const sb = !P.dead ? slashBox() : null;
  for (const b of B) {
    b.x += b.vx; b.y += b.vy; b.life--;
    if (b.life <= 0 || (b.own === 'e' && !onScreen(b.x, b.y, 60)) || b.x < 0 || b.x > S.w) { b.gone = true; continue; }
    if (solidHit(b.x - 3, b.y - 3, 6, 6)) { b.gone = true; sparks(b.x, b.y); continue; }
    if (b.own === 'p') {
      for (const e of E) if (!e.dead && overlap([b.x - 5, b.y - 4, 10, 8], ebox(e))) { hitEnemy(e); b.gone = true; break; }
      if (b.gone) continue;
      const bo = S.boss;
      if (!bo.gone && bo.st !== 'wait' && overlap([b.x - 5, b.y - 4, 10, 8], bossBox(bo))) { hitBoss('seal'); b.gone = true; continue; }
      if (S.switches && b.kind === 'seal') { const w = S.switches.find(w => !w.on && w.seal !== false && overlap([b.x - 5, b.y - 4, 10, 8], w.box())); if (w) { w.hit('seal'); b.gone = true; continue; } }
      const sw = S.sluices.find(w => !w.open && overlap([b.x - 5, b.y - 4, 10, 8], sluiceBox(w)));
      if (sw && b.kind === 'seal') { openSluice(sw); b.gone = true; continue; }
      const gg = S.gong;
      if (b.kind === 'seal' && Math.hypot(b.x - gg.x, b.y - gg.y) < gg.r + 4) {
        b.gone = true; gg.ring = 90; sfx('gong'); G.shake = 4;
        if (!gg.rung) { gg.rung = true; FX.push({ x: gg.x - 60, y: gg.y - 40, txt: 'THE BRIDGE LOWERS', life: 90, c: '#ffd34a' }); }
        continue;
      }
      for (const c of B) if (c.own === 'e' && !c.gone && Math.abs(c.x - b.x) < 8 && Math.abs(c.y - b.y) < 8) { c.gone = true; b.gone = true; sparks(b.x, b.y); sfx('clink'); addScore(75, b.x, b.y); }
    } else {
      // the sword knocks a marked charm back the way it came
      if (sb && overlap(sb, [b.x - 8, b.y - 9, 16, 18])) { b.own = 'p'; b.vx = P.face * Math.max(3, Math.abs(b.vx) * 1.8); b.vy = -Math.abs(b.vy) * 0.6; b.life = 120; sparks(b.x, b.y); sfx('clink'); G.hitstop = 2; addScore(75, b.x, b.y - 8); FX.push({ x: b.x, y: b.y - 18, txt: 'DEFLECT', life: 30, c: '#9fe0ff' }); continue; }
      if (!P.dead && overlap([b.x - 3, b.y - 4, 6, 8], pbox())) { b.gone = true; hurtPlayer(b.x); }
    }
  }
  B = B.filter(b => !b.gone);
}
function updateItems() {
  for (const it of S.items) {
    if (it.got || P.dead) continue;
    if (Math.abs(P.x - it.x) < 13 && P.y - 34 < it.y + 8 && P.y > it.y - 8) {
      it.got = true;
      if (it.type === 'rice') { G.hp = Math.min(4, G.hp + 1); sfx('pick'); FX.push({ x: it.x, y: it.y - 10, txt: 'HEALTH +1', life: 60, c: '#ff9a9a' }); burst(it.x, it.y, '#ff6a6a', 12); }
      if (it.type === 'crest') { G.shield = true; sfx('pick'); FX.push({ x: it.x, y: it.y - 10, txt: 'BRONZE SHIELD', life: 70, c: '#e0a050' }); burst(it.x, it.y, '#e0a050', 14); }
      if (it.type === 'ivory') { G.lives++; sfx('life'); FX.push({ x: it.x, y: it.y - 10, txt: '1UP', life: 80, c: '#fff4d8' }); burst(it.x, it.y, '#fff4d8', 14); }
      if (it.type === 'scroll') lightningScroll(it.x, it.y);
      if (it.type === 'ember' || it.type === 'tide' || it.type === 'gale') { G.seals[['ember', 'tide', 'gale'].indexOf(it.type)] = true; G.clearSeal = it.type; addScore(3000, it.x, it.y - 20); sfx('seal-get'); G.flash = 24; G.state = 'clear'; G.timer = 260; burst(it.x, it.y, { ember: '#ffb040', tide: '#7fe0d0', gale: '#d8c8ff' }[it.type], 30); }
    }
  }
}
// Dragon scroll: a 5-second storm (see startStorm in act2.js).
function lightningScroll(x, y) { startStorm(x, y); }
function drawBolts() {
  for (const b of BOLT) {
    const a = Math.min(1, b.life / 8);
    ctx.strokeStyle = 'rgba(190,228,255,' + (0.45 * a) + ')'; ctx.lineWidth = 5; boltPath(b); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,' + a + ')'; ctx.lineWidth = 1.5; boltPath(b); ctx.stroke();
  }
}
function boltPath(b) {
  const n = 9, h = (b.y1 - b.y0) / n;
  ctx.beginPath(); ctx.moveTo(b.x, b.y0);
  for (let i = 1; i < n; i++) ctx.lineTo(b.x + Math.sin(b.seed + i * 2.3 + (G.t >> 1)) * 7, b.y0 + h * i);
  ctx.lineTo(b.x, b.y1);
}
function burst(x, y, c, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = rnd(0.5, 3.5); PART.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 20 + Math.random() * 20, c, s: 2, g: 0.12 }); } }
function sparks(x, y) { for (let i = 0; i < 8; i++) { const a = Math.random() * 6.28; PART.push({ x, y, vx: Math.cos(a) * 2.5, vy: Math.sin(a) * 2.5, life: 12, c: '#fff6a0', s: 1 }); } }
function ambient() {
  if (S.ambient) S.ambient();
  else if (S.id === 2) { if (Math.random() < 0.15) PART.push({ x: cam.x + Math.random() * (W + 60) - 30, y: cam.y + H + 4, vx: rnd(-0.2, 0.2), vy: -rnd(0.2, 0.6), life: 300, c: 'rgba(170,230,220,0.45)', s: 1, sway: Math.random() * 6 }); }
  else if (Math.random() < 0.35) PART.push({ x: cam.x + Math.random() * (W + 60) - 30, y: cam.y + H + 4, vx: rnd(-0.3, 0.3), vy: -rnd(0.4, 1.2), life: 300, c: Math.random() < 0.5 ? '#ffb04a' : '#ff6a2a', s: 1, sway: Math.random() * 6 });
  for (const v of S.vents) if (v.st === 'fire' && onScreen(v.x, v.y, 20) && Math.random() < 0.6) PART.push({ x: v.x + rnd(-4, 4), y: v.y - rnd(20, 46), vx: rnd(-0.4, 0.4), vy: -rnd(0.6, 1.6), life: 26, c: '#ffd06a', s: 1 });
}
function updateParts() {
  for (const c of CORPSE) { c.t++; c.x += c.vx; c.vx *= 0.88; }
  CORPSE = CORPSE.filter(c => c.t < 40);
  for (const b of BOLT) b.life--;
  BOLT = BOLT.filter(b => b.life > 0);
  for (const p of PART) { p.x += p.vx + (p.sway !== undefined ? Math.sin((G.t + p.sway * 50) * 0.04) * 0.4 : 0); p.y += p.vy; if (p.g) p.vy += p.g; p.life--; }
  PART = PART.filter(p => p.life > 0 && p.y > cam.y - 20 && p.y < cam.y + H + 20);
  if (PART.length > 500) PART.splice(0, PART.length - 500);
  for (const f of FX) { f.y -= 0.5; f.life--; }
  FX = FX.filter(f => f.life > 0);
}

// ---------------------------------------------------------------- update
function updateWorld() {
  updateLifts();
  if (S.update) S.update();
  if (G.state === 'play') updatePlayer();
  else if (P.dead && !P.fell) moveBody(P, 0.3, 4);
  if (G.state === 'play') for (const v of S.vents) if (v.st === 'fire' && !P.dead && overlap(ventBox(v), pbox())) hurtPlayer(v.x);
  if (G.state === 'play') updateWaves();
  for (const e of E) updateEnemy(e);
  for (const e of E) if (e.spawned && !e.dead && (e.y > S.killY || Math.abs(e.x - P.x) > 560)) e.dead = true;
  if (E.length > 40) E = E.filter(e => !(e.spawned && e.dead));
  updateBoss(); updateGust();
  if (G.state === 'play') resolveAttacks();
  updateBullets(); updateItems(); updateStorm(); ambient(); updateParts();
  if (!P.dead) {
    cam.x += (camTargetX() - cam.x) * (S.locked ? 0.1 : 0.12);
    const ty = camTargetY(), k = ty > cam.y ? 0.1 : 0.16; cam.y += (ty - cam.y) * k; if (Math.abs(ty - cam.y) < 0.3) cam.y = ty;
  }
  if (G.shake > 0) G.shake--;
  if (G.flash > 0) G.flash--;
  if (G.banner && --G.banner.t <= 0) G.banner = null;
}
function step() {
  if (G.hitstop > 0 && G.state === 'play' && !G.paused) { G.hitstop--; return; }
  pollInput();
  if (G.state === 'play' && press.start) { togglePause(); press.start = 0; return; }
  if (G.paused) { if (press.start) togglePause(); return; }
  G.t++;
  switch (G.state) {
    case 'title': if (anyPress()) { audioInit(); G.trial = false; if (held.up && trialOpen()) { G.trial = true; newGame(1); } else if (held.down && reach() > 1) newGame(reach()); else { G.state = 'story'; G.timer = 0; playMusic('story'); } } break;
    case 'story': G.timer++; if ((G.timer > 40 && anyPress()) || G.timer > 620) newGame(); break;
    case 'card': G.timer--; if (G.timer <= 0 || (G.timer < 180 && anyPress())) { G.state = 'play'; P.inv = 60; playMusic('board'); } break;
    case 'play': updateWorld(); break;
    case 'dying': updateWorld(); if (--G.timer <= 0) respawn(); break;
    case 'clear': G.timer--; updateParts(); if (G.timer <= 0) nextBoard(); break;
    case 'interlude': updateInterlude(); break;
    case 'ending': updateEnding(); break;
    case 'end': G.timer++; if (G.timer > 60 && anyPress()) { G.state = 'title'; G.timer = 0; } break;
    case 'gameover': G.timer++; if (G.timer > 50 && anyPress()) { G.lives = 3; G.score = 0; startBoard(); } break;
  }
}

// ---------------------------------------------------------------- drawing: characters
function drawPlayer() {
  const p = P;
  if (!p.dead && p.inv > 0 && p.inv < 75 && (p.inv >> 2) % 2) return;
  let f = 'idle';
  if (p.dead) f = p.fell ? 'recoil' : 'kneel';
  else if (p.hurtT > 0) f = 'recoil';
  else if (p.brace || (p.climb && p.slash <= 0 && p.throwT <= 0)) f = 'brace';
  else if (p.throwT > 0) f = 'throw';
  else if (p.slash > 0) f = p.slash > 12 ? 'windup' : p.slash > 5 ? 'impact' : 'recover';
  else if (p.dive || !p.onGround) f = 'jump';
  else if (p.crouch) f = 'crouch';
  else if (Math.abs(p.vx) > 0.4) f = (p.anim >> 3) % 2 ? 'runA' : 'runB';
  // the brace art pushes off to the right, toward a wall on that side
  const face = p.brace ? p.brace : p.face;
  if (p.dive) {
    // descending slash: blade pointed down under the tucked body
    ctx.fillStyle = 'rgba(255,240,200,0.45)'; ctx.beginPath(); ctx.moveTo(p.x - 10, p.y - 8); ctx.lineTo(p.x, p.y + 12); ctx.lineTo(p.x + 10, p.y - 8); ctx.fill();
    R(p.x - 0.5, p.y - 12, 1.5, 22, '#e8eef2');
  }
  spr('yasuke', f, p.x + (p.climb && f === 'brace' ? -p.face * 3 : 0), p.y + (p.climb ? ((p.climbStep >> 3) & 1) : 0), face);
  if (G.shield && !p.dead) { ctx.strokeStyle = 'rgba(224,160,80,' + (0.35 + Math.sin(G.t * 0.15) * 0.15) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y - 18, 22, 0, 6.28); ctx.stroke(); }
  if (p.slash > 5 && p.slash <= 12 && p.air) {
    ctx.strokeStyle = 'rgba(255,248,220,0.75)'; ctx.lineWidth = 2; ctx.beginPath();
    if (p.face > 0) ctx.arc(p.x + 6, p.y - 22, 26, -1.4, 1.2); else ctx.arc(p.x - 6, p.y - 22, 26, Math.PI - 1.2, Math.PI + 1.4);
    ctx.stroke();
  }
}
function drawGuard(e) {
  const f = e.st === 'ready' ? 'ready' : e.st === 'thrust' ? 'thrust' : e.st === 'walk' && Math.abs(e.vx) > 0.05 ? ['walkA', 'stand', 'walkB', 'stand'][(e.anim >> 3) % 4] : 'stand';
  spr('guard', f, e.x, e.y, e.face, { flash: e.flash > 0 && (e.flash >> 1) % 2 ? 0.8 : 0 });
  if (e.st === 'ready' && (e.t >> 2) % 2) R(e.x + e.face * 24 - 1, e.y - 30, 3, 1, '#fff');
}
function drawPilgrim(e) {
  spr('pilgrim', e.st === 'cast' ? 'cast' : 'stand', e.x, e.y, e.face, { flash: e.flash > 0 && (e.flash >> 1) % 2 ? 0.8 : 0 });
}
function drawCorpses() {
  for (const c of CORPSE) if (onScreen(c.x, c.y, 40)) spr(c.type, 'defeat', c.x, c.y, c.face, { alpha: c.t < 20 ? 1 : (40 - c.t) / 20 });
}
function drawShiori() {
  const b = S.boss;
  if (b.st === 'wait' || b.gone) return;
  if (b.dart) {
    const d = b.dart, [hx, hy] = dartHead(d);
    const mx = (d.ox + hx) / 2, my = (d.oy + hy) / 2 + Math.min(14, d.len * 0.05) * (d.st === 'reel' ? 1.4 : 0.6);
    ctx.strokeStyle = '#b08848'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(d.ox, d.oy); ctx.quadraticCurveTo(mx, my, hx, hy); ctx.stroke();
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.atan2(d.dy, d.dx));
    ctx.fillStyle = '#3a3a44'; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-3, -3); ctx.lineTo(-1, 0); ctx.lineTo(-3, 3); ctx.fill();
    R(-1, -0.5, 4, 1, '#c8ccd4'); ctx.restore();
  }
  let f = 'idle';
  if (b.st === 'flee' || b.st === 'stalk') f = 'sprint';
  else if (b.st === 'recoil' || b.st === 'defeat') f = 'recoil';
  else if (b.st === 'throw' || b.st === 'hold' || b.st === 'reel') f = b.y < -300 ? 'perch' : 'dart';
  else if (b.st === 'leap' || b.st === 'hop' || b.st === 'perch' || b.st === 'intro' || b.st === 'drop' || !b.onGround) f = 'perch';
  if (b.st === 'defeat' && (b.t >> 2) % 2) return;
  spr('shiori', f, b.x, b.y, b.face, { flash: b.inv > 10 ? 0.7 : 0 });
  if ((b.st === 'aim' || b.st === 'perch') && (b.t >> 2) % 2) { const gx = b.x + b.face * 16, gy = b.y - 18; R(gx - 3, gy, 7, 1, '#fff'); R(gx, gy - 3, 1, 7, '#fff'); }
  if (bossVulnerable(b) && (G.t >> 3) % 2) text('!', b.x, b.y - 46, '#ffd34a', 9, 'center');
}

// ---------------------------------------------------------------- drawing: world
function drawBackground() {
  const bw = ENV[S.bg].w / 2, bh = ENV[S.bg].h / 2;
  const u = clamp(cam.x / Math.max(1, S.w - W), 0, 1), v = clamp((cam.y - S.camTop) / -S.camTop, 0, 1);
  if (S.drawBg) { R(0, 0, W, H, '#08060c'); env(S.bg, -u * (bw - W), -v * (bh - H)); S.drawBg(); return; }
  if (S.id === 2) {
    R(0, 0, W, H, '#0c1a1c');
    env('bg2', -u * (bw - W), -v * (bh - H));
    R(0, 0, W, H, 'rgba(4,14,16,0.28)');
    for (let i = 0; i < 14; i++) { const px = ((i * 67 - cam.x * 0.2) % W + W) % W, py = (i * 53 + G.t * (1.6 + (i % 3) * 0.5)) % (H + 20) - 10; R(px, py, 1, 3, 'rgba(170,230,225,0.35)'); }
    return;
  }
  R(0, 0, W, H, '#2a0e14');
  env('bg1', -u * (bw - W), -v * (bh - H));
  R(0, 0, W, H, 'rgba(24,6,12,0.22)'); // keeps the play layer readable over the scenery
  for (let i = 0; i < 18; i++) { // drifting embers
    const px = ((i * 53 - cam.x * 0.15 + G.t * (0.2 + (i % 3) * 0.1)) % (W + 20) + W + 20) % (W + 20) - 10, py = H - ((i * 41 + G.t * (0.4 + (i % 4) * 0.12)) % (H + 10));
    R(px, py, 1, 1, i % 3 ? '#ffb04a' : '#ff6a2a');
  }
}
function drawSolid(s) {
  const x0 = Math.max(s.x, cam.x - 4), x1 = Math.min(s.x + s.w, cam.x + W + 4);
  const y0 = Math.max(s.y, cam.y - 4), y1 = Math.min(s.y + s.h, cam.y + H + 4);
  if (x0 >= x1 || y0 >= y1) return;
  if (SOLID[s.k]) { SOLID[s.k](s, x0, x1, y0, y1); return; }
  if (s.k === 'earth') {
    R(x0, y0, x1 - x0, y1 - y0, '#2e1a14');
    for (let yy = Math.ceil((y0 - s.y) / 14) * 14 + s.y; yy < y1; yy += 14) for (let xx = Math.floor((x0 - s.x) / 22) * 22 + s.x + (((yy - s.y) / 14) % 2) * 11; xx < x1; xx += 22) R(xx, yy, 2, 2, '#3c2418');
    if (s.x >= x0 - 1) R(s.x, y0, 2, y1 - y0, '#1e100c');
    if (s.x + s.w <= x1 + 1) R(s.x + s.w - 2, y0, 2, y1 - y0, '#1e100c');
    if (s.y >= y0 - 10) envTile('moss', 28, 0, 124, 18, s.x, s.y - 0.9, s.w, x0, x1); // mossy lip from the ledge art
  } else if (s.k === 'terrace') {
    R(x0, y0, x1 - x0, y1 - y0, '#4a3a34');
    for (let yy = s.y + 4; yy < s.y + s.h; yy += 8) { R(x0, yy, x1 - x0, 1, '#2a201c'); for (let xx = s.x + ((yy / 8) % 2) * 9; xx < s.x + s.w; xx += 18) if (xx >= x0 && xx < x1) R(xx, yy, 1, 8, '#2a201c'); }
    mossLedge(s.x, s.y, s.w, x0, x1);
  } else if (s.k === 'mark') {
    R(x0, y0, x1 - x0, y1 - y0, '#4a2c1a');
    for (let xx = s.x + 3; xx < s.x + s.w; xx += 6) if (xx >= x0 && xx < x1) R(xx, y0, 1, y1 - y0, '#38200f');
    for (let yy = s.y + 10; yy < s.y + s.h; yy += 28) if (yy > y0 - 10 && yy < y1) { R(x0, yy, x1 - x0, 3, '#e8e0cc'); R(x0, yy + 4, x1 - x0, 2, '#b3262e'); }
    if (s.y >= y0 - 1) R(x0, s.y, x1 - x0, 2, '#6a4a2a');
  } else if (s.k === 'rock') {
    const c2 = S.id === 2, base = c2 ? '#182224' : '#22161a';
    R(x0, y0, x1 - x0, y1 - y0, base);
    for (let yy = Math.ceil(y0 / 18) * 18; yy < y1; yy += 18) R(x0, yy, x1 - x0, 1, c2 ? '#223032' : '#2e1e22');
    if (s.y + s.h <= y1 + 1) { R(x0, s.y + s.h - 4, x1 - x0, 4, c2 ? '#0c1416' : '#120a0c'); for (let xx = Math.floor(x0 / 14) * 14; xx < x1; xx += 14) R(xx + 4, s.y + s.h, 3, 4 + (Math.abs(xx) * 7 % 5), base); }
  } else if (s.k === 'quay') {
    R(x0, y0, x1 - x0, y1 - y0, '#1e2a2c');
    for (let yy = Math.ceil((y0 - s.y) / 12) * 12 + s.y; yy < y1; yy += 12) { R(x0, yy, x1 - x0, 1, '#141c1e'); for (let xx = Math.floor((x0 - s.x) / 26) * 26 + s.x + (((yy - s.y) / 12) % 2) * 13; xx < x1; xx += 26) R(xx, yy, 1, 12, '#141c1e'); }
    if (s.y >= y0 - 1) { R(x0, s.y, x1 - x0, 3, '#5a6a6a'); R(x0, s.y + 3, x1 - x0, 1, '#2a3434'); for (let xx = Math.floor(x0 / 30) * 30 + 8; xx < x1; xx += 30) R(xx, s.y + 6, 2, 2, '#4a5656'); }
    if (s.x >= x0 - 1) R(s.x, y0, 2, y1 - y0, '#101618');
    if (s.x + s.w <= x1 + 1) R(s.x + s.w - 2, y0, 2, y1 - y0, '#101618');
  } else if (s.k === 'post') {
    R(x0, y0, x1 - x0, y1 - y0, '#3a2a1e'); R(s.x + 2, y0, 1, y1 - y0, '#5a4430'); R(s.x, s.y, s.w, 3, '#6a5238');
    for (let yy = s.y + 18; yy < y1; yy += 22) R(s.x - 1, yy, s.w + 2, 2, '#4a4a52');
  } else if (s.k === 'gate') {
    R(x0, y0, x1 - x0, y1 - y0, '#2a2e34');
    for (let xx = s.x + 4; xx < s.x + s.w; xx += 8) R(xx, y0, 3, y1 - y0, '#4a5058');
    for (let yy = s.y + 10; yy < s.y + s.h; yy += 30) if (yy > y0 && yy < y1) R(x0, yy, x1 - x0, 3, '#5a6068');
    if (s.y + s.h <= y1 + 1) for (let xx = s.x + 4; xx < s.x + s.w; xx += 8) R(xx, s.y + s.h, 3, 4, '#4a5058');
  } else if (s.k === 'drum') {
    const sq = S.drumHit > 0 ? 2 : 0;
    R(s.x, s.y + sq, s.w, s.h - sq, '#8a2a1e'); R(s.x, s.y + sq, s.w, 3, '#e8d8b0'); R(s.x + 1, s.y + 4 + sq, s.w - 2, 1, '#e0b04a'); R(s.x + 1, s.y + s.h - 3, s.w - 2, 1, '#e0b04a');
    for (let xx = s.x + 3; xx < s.x + s.w; xx += 5) R(xx, s.y + 5 + sq, 1, 1, '#ffd06a');
    ctx.fillStyle = 'rgba(30,10,8,0.5)'; ctx.beginPath(); ctx.arc(s.x + s.w / 2, s.y + 10 + sq, 4, 0, 6.28); ctx.fill();
  }
}
function drawPlat(p) {
  if (!p.w) return;
  if (PLAT[p.k]) { PLAT[p.k](p); return; }
  if (p.k === 'lift') {
    const top = p.y1 - 40, cx = p.x - 2.8, cy = p.y - 18.1;
    if (!onScreen(p.x + p.w / 2, (p.y + top) / 2, (p.y0 - p.y1) / 2 + 60)) return;
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 1; ctx.beginPath();
    for (const o of [9.7, 13, 64, 67.8]) { ctx.moveTo(cx + o, cy + 1); ctx.lineTo(cx + o, top); }
    ctx.stroke();
    R(p.x - 6, top - 4, p.w + 12, 5, '#3a2416'); R(p.x - 6, top - 4, p.w + 12, 1, '#6a4a2a');
    ctx.fillStyle = '#5a3a22'; ctx.beginPath(); ctx.arc(cx + 11.3, top - 2, 4, 0, 6.28); ctx.arc(cx + 66, top - 2, 4, 0, 6.28); ctx.fill();
    env('lift', cx, cy);
    return;
  }
  if (p.k === 'bridge') {
    if (!onScreen(p.x + 150, p.y, 220)) return;
    const t = p.y - 34.2, end = Math.min(p.x + p.w, 2538);
    env('bridge', p.x - 15, t, 0, 0, 44, 104);
    if (end > p.x + 7) envTile('bridge', 44, 0, 147, 104, p.x + 7, t, end - p.x - 7);
    if (p.w >= p.full) env('bridge', 2538, t, 191, 0, 44, 104);
    return;
  }
  if (p.k === 'gantry') { drawGantry(p); return; }
  if (!onScreen(p.x + p.w / 2, p.y, p.w)) return;
  if (p.k === 'plank') { R(p.x, p.y, p.w, 5, '#4a3424'); R(p.x, p.y, p.w, 1, '#7a5a3a'); for (let x = p.x + 12; x < p.x + p.w; x += 14) R(x, p.y + 1, 1, 4, '#2e2016'); R(p.x + 3, p.y + 5, 3, 8, '#3a2818'); R(p.x + p.w - 6, p.y + 5, 3, 8, '#3a2818'); return; }
  mossLedge(p.x, p.y, p.w);
}
// the iron gantry art, its posts stretched down to the floor they stand on
function drawGantry(p) {
  const bot = Math.max(p.post || p.y + 83, p.y + 80);
  if (!onScreen(p.x + 60, (p.y + bot) / 2, (bot - p.y) / 2 + 60)) return;
  const y0 = p.y - 3;
  env('gantry', p.x, y0, 0, 0, 240, 93);
  for (let y = y0 + 46.5; y < bot - 24.5; y += 12) env('gantry', p.x, y, 0, 93, 240, Math.min(24, (bot - 24.5 - y) * 2));
  env('gantry', p.x, bot - 24.5, 0, 117, 240, 49);
}
function drawChain(c) {
  if (!onScreen(c.x, (c.top + c.bot) / 2, (c.bot - c.top) / 2 + 20)) return;
  R(c.x - 4, c.top - 2, 8, 3, '#2a2a30');
  for (let y = c.top + 1, i = 0; y < c.bot - 4; y += 5, i++) { if (i % 2) R(c.x - 0.5, y, 1.5, 6, '#6a6a74'); else { R(c.x - 2, y, 4, 6, '#55555e'); R(c.x - 1, y + 1, 2, 4, '#1a1a1e'); } }
  ctx.strokeStyle = '#6a6a74'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(c.x + 2, c.bot - 3, 3, Math.PI, Math.PI * 2.6); ctx.stroke();
}
function drawWater(hz) {
  if (!onScreen(hz.x + hz.w / 2, hz.y, hz.w)) return;
  ctx.fillStyle = grad('rgba(60,170,160,0.85)', '#04161a', hz.y, hz.y + 60); ctx.fillRect(hz.x, hz.y, hz.w, Math.min(hz.h, cam.y + H - hz.y + 4));
  for (let x = hz.x; x < hz.x + hz.w; x += 6) { const h = Math.sin(G.t * 0.08 + x * 0.12) * 1.5; R(x, hz.y + h, 4, 1, 'rgba(190,250,240,0.6)'); }
  for (let i = 0; i < hz.w / 30; i++) { const x = hz.x + ((i * 47 + G.t * 0.3) % hz.w); R(x, hz.y + 8 + (i * 13) % 30, 8, 1, 'rgba(140,220,210,0.25)'); }
}
function drawSluice(w) {
  if (!onScreen(w.x, w.y - 30, 60)) return;
  const cy = w.y - 28;
  R(w.x - 3, cy, 6, 28, '#3a3a42'); R(w.x - 8, w.y - 3, 16, 3, '#2a2a30');
  ctx.strokeStyle = w.open ? '#7fe0d0' : '#a0302a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(w.x, cy, 12, 0, 6.28); ctx.stroke();
  ctx.strokeStyle = '#8a8a94'; ctx.lineWidth = 1.5; ctx.beginPath();
  for (let i = 0; i < 6; i++) { const a = w.rot + i * Math.PI / 3; ctx.moveTo(w.x, cy); ctx.lineTo(w.x + Math.cos(a) * 12, cy + Math.sin(a) * 12); }
  ctx.stroke();
  ctx.fillStyle = '#c8c8d0'; ctx.beginPath(); ctx.arc(w.x, cy, 3, 0, 6.28); ctx.fill();
  if (!w.open && (G.t >> 4) % 2) R(w.x + 15, cy - 14, 2, 6, '#ffd34a');
}
function drawVault() {
  const x = S.altar.x, y = S.altar.y;
  if (!onScreen(x, y - 60, 200)) return;
  ctx.fillStyle = 'rgba(110,220,210,' + (0.08 + 0.04 * Math.sin(G.t * 0.1)) + ')'; ctx.beginPath(); ctx.arc(x, y - 40, 46, 0, 6.28); ctx.fill();
  R(x - 30, y - 120, 60, 120, '#1c2426'); R(x - 34, y - 124, 68, 6, '#3a464a');
  for (let yy = y - 112; yy < y; yy += 12) R(x - 30, yy, 60, 1, '#121a1c');
  R(x - 14, y - 22, 28, 22, '#3a464a'); R(x - 16, y - 24, 32, 3, '#5a6a6e');
}
function drawRope(r) {
  if (!onScreen(r.x, r.top, 200)) return;
  const a = r.a, L = r.lift;
  // line from the post's pulley up to the lifted terrace
  ctx.strokeStyle = 'rgba(176,136,80,0.85)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(r.x - 10 * a, r.ground - 278 * a); ctx.lineTo(r.x - 10 * a, L.y1 - 44); ctx.lineTo(L.x + 8, L.y1 - 44); ctx.stroke();
  const wy = r.cut ? r.wy : r.wy0;
  if (!r.cut) {
    R(r.x - 1, r.top, 2, wy - r.top + 2, '#c8a46a');
    for (let y = r.top + 1; y < wy; y += 3) R(r.x - 1, y, 1, 1, '#8a6a3a');
    if ((G.t >> 4) % 2) R(r.x - 3, (r.top + r.bot) / 2, 6, 1, 'rgba(255,240,180,0.9)');
  } else R(r.x - 1, r.top, 2, 5, '#c8a46a');
  env(r.img, r.fx, r.fy);
  env(r.img + 'w', r.wx, wy);
}
function drawVent(v) {
  if (!onScreen(v.x, v.y, 60)) return;
  R(v.x - 8, v.y - 3, 16, 3, '#2a2224'); R(v.x - 6, v.y - 3, 2, 3, '#0a0808'); R(v.x - 1, v.y - 3, 2, 3, '#0a0808'); R(v.x + 4, v.y - 3, 2, 3, '#0a0808');
  if (v.st === 'warn') { ctx.fillStyle = 'rgba(255,120,30,' + (0.3 + 0.3 * Math.sin(G.t * 0.6)) + ')'; ctx.fillRect(v.x - 7, v.y - 8, 14, 5); if (G.t % 6 === 0) PART.push({ x: v.x + rnd(-4, 4), y: v.y - 4, vx: 0, vy: -0.6, life: 30, c: 'rgba(80,60,60,0.6)', s: 2 }); }
  if (v.st === 'fire') {
    for (let i = 0; i < 4; i++) {
      const h = 40 + Math.sin(G.t * 0.7 + i * 2) * 6, w = 12 - i * 2.6;
      ctx.fillStyle = ['#c0261e', '#ff6a1a', '#ffb02a', '#fff0a0'][i];
      ctx.beginPath(); ctx.moveTo(v.x - w / 2, v.y - 2); ctx.quadraticCurveTo(v.x - w / 2 - 2, v.y - h * 0.6, v.x + Math.sin(G.t * 0.4 + i) * 2, v.y - h + i * 6); ctx.quadraticCurveTo(v.x + w / 2 + 2, v.y - h * 0.6, v.x + w / 2, v.y - 2); ctx.fill();
    }
  }
}
function drawPitFire(hz) {
  if (!onScreen(hz.x + hz.w / 2, hz.y, hz.w)) return;
  ctx.fillStyle = grad('rgba(255,140,40,0.9)', '#3a0a08', hz.y - 6, hz.y + 60); ctx.fillRect(hz.x, hz.y - 4, hz.w, 70);
  for (let x = hz.x; x < hz.x + hz.w; x += 8) {
    const h = 8 + Math.sin(G.t * 0.25 + x * 0.3) * 5 + Math.sin(G.t * 0.11 + x) * 3;
    R(x, hz.y - h, 6, h, '#ff6a1a'); R(x + 2, hz.y - h + 3, 2, h - 3, '#ffd06a');
  }
}
function drawGong(g) {
  if (!onScreen(g.x, g.y, 40)) return;
  R(g.x - 14, g.y - 16, 3, 44, '#4a2c18'); R(g.x + 11, g.y - 16, 3, 44, '#4a2c18'); R(g.x - 16, g.y - 18, 32, 3, '#5a3a20');
  const sw = g.ring > 0 ? Math.sin(g.ring * 0.5) * g.ring * 0.03 : 0;
  ctx.fillStyle = '#b07a2a'; ctx.beginPath(); ctx.arc(g.x + sw, g.y, g.r, 0, 6.28); ctx.fill();
  ctx.fillStyle = '#e0b04a'; ctx.beginPath(); ctx.arc(g.x + sw, g.y, g.r - 3, 0, 6.28); ctx.fill();
  ctx.fillStyle = '#8a5a1a'; ctx.beginPath(); ctx.arc(g.x + sw, g.y, 3, 0, 6.28); ctx.fill();
  if (g.ring > 0) { ctx.strokeStyle = 'rgba(255,220,140,' + g.ring / 90 + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(g.x, g.y, g.r + (90 - g.ring) * 0.4, 0, 6.28); ctx.stroke(); }
  else if (!g.rung && (G.t >> 4) % 2) { ctx.strokeStyle = 'rgba(255,240,180,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(g.x, g.y, g.r + 3, 0, 6.28); ctx.stroke(); }
}
function drawLantern(c, lit) {
  if (!onScreen(c.x, c.y, 30)) return;
  R(c.x - 5, c.y - 4, 10, 4, '#6a6a68'); R(c.x - 2, c.y - 12, 4, 8, '#5a5a58'); R(c.x - 5, c.y - 19, 10, 7, '#6a6a68'); R(c.x - 7, c.y - 22, 14, 3, '#7a7a78');
  R(c.x - 3, c.y - 17, 6, 3, lit ? '#ffd06a' : '#2a2a2a');
  if (lit) { ctx.fillStyle = 'rgba(255,190,90,0.18)'; ctx.beginPath(); ctx.arc(c.x, c.y - 16, 12, 0, 6.28); ctx.fill(); }
}
function drawShrine() {
  const x = S.altar.x, y = S.altar.y;
  if (!onScreen(x, y - 60, 200)) return;
  ctx.fillStyle = 'rgba(255,170,70,' + (0.08 + 0.04 * Math.sin(G.t * 0.1)) + ')'; ctx.beginPath(); ctx.arc(x, y - 40, 50, 0, 6.28); ctx.fill();
  env('door', 3375 - 65.25, y - 110);
}
function drawItem(it) {
  if (it.got || !onScreen(it.x, it.y, 20)) return;
  const by = it.y + Math.sin(G.t * 0.08 + it.x) * 2;
  if (it.type === 'rice') { R(it.x - 4, by - 5, 8, 10, '#c0262e'); R(it.x - 3, by - 4, 6, 3, '#f4ecd8'); R(it.x - 1, by - 8, 2, 3, '#e0b04a'); R(it.x - 4, by + 5, 8, 1, '#7a1a1a'); }
  if (it.type === 'crest') { ctx.fillStyle = '#9a6a2a'; ctx.beginPath(); ctx.arc(it.x, by, 6, 0, 6.28); ctx.fill(); ctx.fillStyle = '#e0a050'; ctx.beginPath(); ctx.arc(it.x, by, 4, 0, 6.28); ctx.fill(); R(it.x - 1, by - 3, 2, 6, '#9a6a2a'); R(it.x - 3, by - 1, 6, 2, '#9a6a2a'); }
  if (it.type === 'ivory') { R(it.x - 4, by - 6, 8, 12, '#f4ecd8'); R(it.x - 3, by - 5, 6, 1, '#c8b890'); R(it.x - 2, by - 2, 4, 4, '#b3262e'); R(it.x - 4, by + 6, 8, 1, '#8a7a5a'); }
  if (it.type === 'scroll') {
    ctx.fillStyle = 'rgba(160,210,255,' + (0.18 + Math.sin(G.t * 0.15) * 0.06) + ')'; ctx.beginPath(); ctx.arc(it.x, by, 13, 0, 6.28); ctx.fill();
    R(it.x - 7, by - 4, 14, 8, '#efe3c4'); R(it.x - 8, by - 5, 2, 10, '#7a3a1a'); R(it.x + 6, by - 5, 2, 10, '#7a3a1a');
    R(it.x - 8, by - 6, 2, 1, '#e0b04a'); R(it.x + 6, by - 6, 2, 1, '#e0b04a'); R(it.x - 8, by + 5, 2, 1, '#e0b04a'); R(it.x + 6, by + 5, 2, 1, '#e0b04a');
    R(it.x, by - 3, 2, 2, '#2a6ac0'); R(it.x - 1, by - 1, 2, 2, '#2a6ac0'); R(it.x + 1, by - 1, 1, 1, '#2a6ac0'); R(it.x, by, 2, 2, '#2a6ac0'); R(it.x - 1, by + 2, 1, 1, '#2a6ac0');
  }
  if (it.type === 'tide') { ctx.fillStyle = 'rgba(110,220,210,0.25)'; ctx.beginPath(); ctx.arc(it.x, by, 18 + Math.sin(G.t * 0.2) * 2, 0, 6.28); ctx.fill(); spr('seals', 'tide', it.x, by + 13, 1, { s: 0.9 }); }
  if (it.type === 'gale') { ctx.fillStyle = 'rgba(200,180,255,0.25)'; ctx.beginPath(); ctx.arc(it.x, by, 18 + Math.sin(G.t * 0.2) * 2, 0, 6.28); ctx.fill(); spr('seals', 'gale', it.x, by + 13, 1, { s: 0.9 }); }
  if (it.type === 'ember') { ctx.fillStyle = 'rgba(255,160,60,0.25)'; ctx.beginPath(); ctx.arc(it.x, by, 18 + Math.sin(G.t * 0.2) * 2, 0, 6.28); ctx.fill(); spr('seals', 'ember', it.x, by + 13, 1, { s: 0.9 }); }
  if ((G.t >> 3) % 3 === 0) R(it.x + rnd(-6, 6), by + rnd(-6, 6), 1, 1, '#fff');
}
function drawBullets() {
  for (const b of B) {
    if (b.kind === 'seal') spr('yasuke', 'bseal', b.x, b.y + 2.5, b.vx > 0 ? 1 : -1, { s: 0.55 });
    else { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.sin(G.t * 0.3 + b.x) * 0.4); R(-3, -5, 6, 10, '#f4ecd8'); R(-2, -3, 4, 1, '#c0262e'); R(-1, -1, 2, 4, '#c0262e'); R(-3, -5, 6, 1, b.own === 'p' ? '#ffd34a' : '#6a2a7a'); ctx.restore(); }
  }
}
function drawParts() {
  for (const p of PART) { ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.s, p.s); }
  drawBolts();
  for (const f of FX) text(f.txt, f.x, f.y, f.c || '#fff', 7, 'center');
}
function drawWorld() {
  if (S.drawBack) S.drawBack();
  else if (S.id === 2) drawVault();
  else if (S.id === 1) drawShrine();
  for (const c of S.climbs) drawChain(c);
  S.cps.forEach((c, i) => drawLantern(c, i <= S.cp));
  for (const r of S.ropes) drawRope(r);
  for (const hz of S.hazards) (hz.k === 'water' ? drawWater : drawPitFire)(hz);
  for (const s of S.solids) drawSolid(s);
  for (const p of S.plats) drawPlat(p);
  for (const v of S.vents) drawVent(v);
  drawGong(S.gong);
  for (const w of S.sluices) drawSluice(w);
  if (S.drawFront) S.drawFront();
}

// ---------------------------------------------------------------- HUD and screens
function pip(x, y, full) { R(x, y, 7, 7, full ? '#d8323a' : '#3a1a1c'); if (full) R(x + 1, y + 1, 2, 2, '#ff8a8a'); R(x, y + 7, 7, 1, '#000'); }
function drawHUD() {
  R(0, 0, W, 16, 'rgba(10,4,8,0.72)');
  for (let i = 0; i < 4; i++) pip(5 + i * 9, 4, i < G.hp);
  if (G.shield) { ctx.fillStyle = '#e0a050'; ctx.beginPath(); ctx.arc(46, 7.5, 4, 0, 6.28); ctx.fill(); R(45, 5, 2, 5, '#9a6a2a'); }
  R(58, 5, 6, 6, '#4b2e1e'); R(59, 2, 4, 3, '#111'); R(60, 1, 2, 1, '#e0b04a');
  text('x' + Math.max(0, G.lives), 66, 4, '#fff', 8);
  text('SCORE ' + String(G.score).padStart(7, '0'), 96, 4, '#fff', 8);
  text('HI ' + String(hi).padStart(7, '0'), 206, 4, '#ffd34a', 8);
  if (G.board >= 4) { text('TO THE SUMMIT', 404, 4, '#d8c8ff', 7); R(468, 5, 1, 7, '#d8c8ff'); R(466, 7, 5, 1, '#d8c8ff'); R(467, 6, 3, 1, '#d8c8ff'); }
  else { text('SEALS', 360, 4, '#c8b8a8', 7);
  ['ember', 'tide', 'gale'].forEach((k, i) => spr('seals', k, 404 + i * 18, 14, 1, { s: 0.4, alpha: G.seals[i] ? 1 : 0.25 })); }
  const b = S && S.boss;
  if (b && b.st !== 'wait' && !b.gone && S.locked) { text(b.name, 140, 20, '#9fe0d0', 8, 'right'); R(144, 21, 160, 6, '#102420'); R(144, 21, 160 * Math.max(0, b.hp) / b.max, 6, '#3ab0a0'); }
  if (G.banner) { ctx.globalAlpha = Math.min(1, G.banner.t / 30); R(0, 36, W, 18, 'rgba(0,0,0,0.55)'); text(G.banner.txt, W / 2, 41, '#ffd34a', 8, 'center'); ctx.globalAlpha = 1; }
  else if (G.state === 'play') for (const h of S.hints) if ((!h.need || (typeof h.need === 'function' ? h.need() : h.need === 1 ? !S.gateOpen : !S.powered)) && P.x > h.x0 && P.x < h.x1 && P.y > h.y0 && P.y < h.y1) { R(0, 36, W, 16, 'rgba(0,0,0,0.45)'); text(h.txt, W / 2, 40, '#f0e6dc', 7, 'center'); break; }
}
function render() {
  ctx.setTransform(SC, 0, 0, SC, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (G.state === 'title') { drawTitle(); return; }
  if (G.state === 'story') { drawStory(); return; }
  if (G.state === 'card') { drawCard(); return; }
  if (G.state === 'gameover') { drawGameOver(); return; }
  if (G.state === 'end') { drawEnd(); return; }
  if (G.state === 'interlude') { drawInterlude(); return; }
  if (G.state === 'ending') { drawEnding(); return; }
  drawBackground();
  ctx.save();
  const sx = G.shake > 0 ? rnd(-2, 2) : 0, sy = G.shake > 0 ? rnd(-2, 2) : 0;
  ctx.translate(Math.round(-cam.x + sx), Math.round(-cam.y + sy));
  drawWorld();
  for (const it of S.items) drawItem(it);
  for (const e of E) if (!e.dead && onScreen(e.x, e.y, 40)) (e.type === 'guard' ? drawGuard : drawPilgrim)(e);
  drawCorpses();
  if (BOSS[S.boss.kind]) BOSS[S.boss.kind].draw(S.boss); else if (S.boss.kind === 'nami') drawNami(); else drawShiori();
  drawGust();
  drawPlayer(); drawBullets(); drawParts();
  if (S.drawTop) S.drawTop();
  ctx.restore();
  drawStorm();
  if (G.flash > 0) { ctx.fillStyle = 'rgba(255,240,220,' + G.flash / 30 + ')'; ctx.fillRect(0, 0, W, H); }
  drawHUD();
  if (G.state === 'clear' && G.clearTxt) { R(0, 104, W, 58, 'rgba(0,0,0,0.65)'); text(G.clearTxt[0], W / 2, 112, S.color, 16, 'center'); text(G.clearTxt[1], W / 2, 138, '#fff', 8, 'center'); }
  else if (G.state === 'clear' && G.clearSeal === 'gale') { R(0, 104, W, 58, 'rgba(0,0,0,0.65)'); text('GALE SEAL STOLEN', W / 2, 112, '#d8c8ff', 16, 'center'); text('+3000   ALL THREE STORM SEALS. ON TO RAVEN GATE', W / 2, 138, '#fff', 8, 'center'); }
  else if (G.state === 'clear') { const t = G.clearSeal === 'tide'; R(0, 104, W, 58, 'rgba(0,0,0,0.65)'); text(t ? 'TIDE SEAL STOLEN' : 'EMBER SEAL STOLEN', W / 2, 112, t ? '#7fe0d0' : '#ffb040', 16, 'center'); text('+3000   ' + ['ONE', 'TWO', 'THREE'][G.seals.filter(Boolean).length - 1] + ' OF THREE STORM SEALS', W / 2, 138, '#fff', 8, 'center'); }
  if (G.paused) { R(0, 0, W, H, 'rgba(0,0,0,0.5)'); text('PAUSED', W / 2, 118, '#fff', 16, 'center'); text('PRESS P, ENTER OR PAUSE TO GO ON', W / 2, 140, '#ddd', 8, 'center'); }
}
function drawTitle() {
  const bw = ENV.bg1.w / 2, bh = ENV.bg1.h / 2, u = (Math.sin(G.t * 0.004) + 1) / 2;
  R(0, 0, W, H, '#2a0e14'); env('bg1', -u * (bw - W), -(bh - H) * 0.6);
  R(0, 0, W, H, 'rgba(20,6,10,0.35)');
  R(0, 238, W, 32, '#0e0608');
  spr('hana', 'idle', 420, 238, -1, { s: 0.6, alpha: 0.85 });
  spr('yasuke', 'idle', 340, 238, 1, { s: 1.05 });
  for (let i = 0; i < 26; i++) { const px = (i * 71 + G.t * 0.4) % (W + 20) - 10, py = H - ((i * 37 + G.t * 0.7) % H); R(px, py, 1, 1, i % 2 ? '#ffb04a' : '#ff6a2a'); }
  text('THE LEGEND OF', 24, 34, '#f6dcc0', 12);
  text('YASUKE', 22, 50, '#ffd34a', 34);
  text('ACT I: THE RANSOM', 26, 90, '#f6dcc0', 10);
  if ((G.t >> 5) & 1) text('PRESS JUMP OR TAP TO START', 26, 128, '#fff', 9);
  text('RUN: ARROWS / WASD', 26, 176, '#e8d8d0', 7);
  text('A (JUMP): SPACE OR X. HOLD TO LEAP HIGH AND GLIDE', 26, 188, '#e8d8d0', 7);
  text('B (SWORD): Z.  UP + B: BRONZE SEAL (OR C)', 26, 200, '#e8d8d0', 7);
  text('DOWN + B IN THE AIR: DIVE.  DOWN: CROUCH', 26, 212, '#e8d8d0', 7);
  text('PAUSE: P OR ENTER.  SOUND: M', 26, 224, '#e8d8d0', 7);
  text('HI ' + String(hi).padStart(7, '0'), 26, 248, '#ffd34a', 8);
  if (reach() > 1) text('HOLD DOWN AND PRESS JUMP: GO ON FROM BOARD ' + reach(), 26, 140, '#7fe0d0', 7);
  if (trialOpen()) text('HOLD UP AND PRESS JUMP: STORM TRIAL', 26, 151, '#d8a8ff', 7);
}
function drawStory() {
  R(0, 0, W, H, '#0c0608');
  R(40, 120, 400, 110, '#1e1010');
  for (let x = 60; x < 440; x += 60) R(x, 110, 6, 120, '#5a1a16');
  R(30, 104, 420, 8, '#3a2016'); R(30, 228, 420, 4, '#3a2016');
  for (let x = 90; x < 420; x += 120) { R(x - 4, 128, 8, 12, '#c8502a'); ctx.fillStyle = 'rgba(255,160,80,' + (0.1 + 0.04 * Math.sin(G.t * 0.1 + x)) + ')'; ctx.beginPath(); ctx.arc(x, 134, 18, 0, 6.28); ctx.fill(); }
  R(200, 196, 80, 4, '#c8a050'); R(206, 200, 68, 28, '#4a1410');
  spr('yasuke', 'idle', 150, 228, 1, { s: 0.62 });
  spr('ren', 'give', 330, 228, -1, { s: 0.62 });
  const k = G.timer;
  const lines = [['ON THE EVE OF THEIR WEDDING, LORD ARASHI', '#f0e6dc'], ['KIDNAPPED YASUKE\'S BRIDE, HANA.', '#f0e6dc'], ['', ''], ['HIS HENCHMAN REN WAITED IN THE EMPTY HALL:', '#c8b8a8'],
    ['"STEAL THE THREE STORM SEALS. BRING THEM TO', '#ffd34a'], ['RAVEN GATE, AND SHE WALKS FREE."', '#ffd34a']];
  lines.forEach((l, i) => { if (k > i * 26) text(l[0], W / 2, 18 + i * 13, l[1], 8, 'center'); });
  if (k > 200 && (G.t >> 5) & 1) text('PRESS JUMP', W / 2, 250, '#aaa', 7, 'center');
}
function drawCard() {
  R(0, 0, W, H, '#0c0608');
  text(S.id <= 3 ? 'ACT I: THE RANSOM' : 'ACT II: THE PURSUIT', W / 2, 62, '#c9b8a8', 9, 'center');
  text('BOARD ' + S.id, W / 2, 82, '#c9b8a8', 10, 'center');
  text(S.name, W / 2, 98, S.color, 18, 'center');
  text(S.card[0], W / 2, 138, '#e8e0d8', 8, 'center');
  text(S.card[1], W / 2, 152, '#e8e0d8', 8, 'center');
  if (S.seal) spr('seals', S.seal, W / 2, 214, 1, { s: 0.9 });
  else if (S.cardArt) spr(S.cardArt[0], S.cardArt[1], W / 2, 232, -1, { s: S.cardArt[2] || 0.5 });
}
function drawEnd() {
  R(0, 0, W, H, '#0c0608');
  text(G.seals[1] ? 'THE TIDE SEAL IS YOURS' : 'THE EMBER SEAL IS YOURS', W / 2, 40, G.seals[1] ? '#7fe0d0' : '#ffb040', 14, 'center');
  ['ember', 'tide', 'gale'].forEach((k, i) => spr('seals', k, W / 2 - 50 + i * 50, 112, 1, { s: 1, alpha: G.seals[i] ? 1 : 0.2 }));
  text('SCORE ' + G.score + '    HI ' + hi, W / 2, 130, '#fff', 9, 'center');
  text(G.seals[1] ? 'NEXT: THE PAPER SHRINE AND THE GALE SEAL.' : 'NEXT: THE FLOODED FOUNDRY AND THE TIDE SEAL.', W / 2, 160, '#c8b8a8', 8, 'center');
  text('THIS BUILD ENDS HERE.', W / 2, 174, '#c8b8a8', 8, 'center');
  if (G.timer > 60 && (G.t >> 5) & 1) text('PRESS JUMP FOR THE TITLE', W / 2, 226, '#ddd', 8, 'center');
}
function drawGameOver() {
  R(0, 0, W, H, '#0a0608');
  spr('yasuke', 'kneel', W / 2, 200, 1, { s: 0.6 });
  text('GAME OVER', W / 2, 60, '#c0262e', 22, 'center');
  text('SCORE ' + G.score + '    HI ' + hi, W / 2, 94, '#fff', 9, 'center');
  if (G.timer > 50 && (G.t >> 5) & 1) text('PRESS JUMP TO TRY ' + S.name + ' AGAIN', W / 2, 226, '#ddd', 8, 'center');
}

// ---------------------------------------------------------------- pause, mute, touch
function togglePause() { if (G.state === 'play' || G.state === 'dying') { G.paused = !G.paused; KEYS.forEach(k => { kb[k] = 0; tc[k] = 0; }); } }
function toggleMute() {
  G.muted = !G.muted;
  if (master) master.gain.value = G.muted ? 0 : 0.5;
  const b = document.getElementById('btn-sound'); if (b) b.textContent = G.muted ? 'Sound: off' : 'Sound: on';
}
function bindTouch() {
  const pad = document.getElementById('pad');
  const dirs = { left: 0, right: 0, up: 0, down: 0 };
  let padId = null;
  function setDir(e) {
    const r = pad.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
    tc.left = dx < -0.3 ? 1 : 0; tc.right = dx > 0.3 ? 1 : 0; tc.up = dy < -0.55 ? 1 : 0; tc.down = dy > 0.55 && Math.abs(dx) < 0.85 ? 1 : 0;
    ['left', 'right', 'up', 'down'].forEach(k => { if (tc[k] && !dirs[k]) latch[k] = 1; dirs[k] = tc[k]; });
    pad.style.setProperty('--kx', (clamp(dx, -1, 1) * 30) + 'px'); pad.style.setProperty('--ky', (clamp(dy, -1, 1) * 30) + 'px');
  }
  function clear() { padId = null; tc.left = tc.right = tc.up = tc.down = 0; dirs.left = dirs.right = dirs.up = dirs.down = 0; pad.style.setProperty('--kx', '0px'); pad.style.setProperty('--ky', '0px'); }
  if (pad) {
    pad.addEventListener('pointerdown', e => { e.preventDefault(); audioInit(); padId = e.pointerId; pad.setPointerCapture(e.pointerId); setDir(e); });
    pad.addEventListener('pointermove', e => { if (e.pointerId === padId) setDir(e); });
    pad.addEventListener('pointerup', clear); pad.addEventListener('pointercancel', clear);
  }
  document.querySelectorAll('[data-k]').forEach(b => {
    const k = b.dataset.k;
    const down = e => { e.preventDefault(); audioInit(); try { b.setPointerCapture(e.pointerId); } catch (_) {} tc[k] = 1; latch[k] = 1; b.classList.add('on'); };
    const up = e => { e.preventDefault(); tc[k] = 0; b.classList.remove('on'); };
    b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
  });
  cv.addEventListener('pointerdown', () => { audioInit(); if (G.state !== 'play' && G.state !== 'dying') latch.start = 1; });
  const ps = document.getElementById('btn-pause'); if (ps) ps.addEventListener('click', () => { audioInit(); togglePause(); });
  const sd = document.getElementById('btn-sound'); if (sd) sd.addEventListener('click', () => { audioInit(); toggleMute(); });
}
bindTouch();

// ---------------------------------------------------------------- loop
let last = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(100, now - last); last = now;
  let n = 0;
  while (acc >= 1000 / 60 && n < 4) { step(); acc -= 1000 / 60; n++; }
  if (n === 4) acc = 0;
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// for automated tests
window.__yasuke = { G, MOVE, step, held, kb, tc, latch, cam, get S() { return S; }, get P() { return P; }, get E() { return E; }, get B() { return B; }, newGame, startBoard, render };
})();
