// ================================================================ boards 3 to 7, the Raven Gate scene and the ending
// Loaded after game.js, in the same script. It registers boards in BUILD, bosses in BOSS and draw kinds in SOLID / PLAT.
Object.assign(NATIVE, { akane: -1, toma: -1, renb: -1, arashi: -1, dragon: -1, trans: -1, cut: 1, hanaw: 1 });
const TF = () => (G.trial ? 0.7 : 1); // Storm Trial: shorter warnings
function trialOpen() { try { return localStorage.getItem('yasuke_trial') === '1'; } catch (e) { return false; } }

// ---------------------------------------------------------------- flow between boards
function nextBoard() {
  const b = G.board;
  setReach(Math.min(7, b + 1));
  if (b === 3) { startInterlude(); return; }
  if (b >= 7) { startEnding(); return; }
  G.board = b + 1; startBoard();
}

// ---------------------------------------------------------------- shared board pieces
function mkBoard(o) {
  return Object.assign({ solids: [], plats: [], lifts: [], ropes: [], vents: [], hazards: [], items: [], cps: [], placed: [], hints: [], climbs: [], sluices: [],
    switches: [], strikes: [], movers: [], zones: [], waveT: 360, killY: 440,
    gong: { x: -999, y: -999, r: 0, rung: true, ring: 0 }, bridge: { x: -999, y: 9999, w: 0, full: 0, k: 'bridge' },
    update: boardUpdate, drawFront: boardFront }, o);
}
function kit(s, solidKind) {
  return {
    sol: (x, y, w, h, k) => { const o = { x, y, w, h, k: k || solidKind }; s.solids.push(o); return o; },
    plat: (x, y, w, k) => { const o = { x, y, w, k: k || 'beam' }; s.plats.push(o); return o; },
  };
}
function boardUpdate() {
  updateMovers(); updateStrikes();
  for (const w of S.switches) if (w.t > 0) w.t--;
  if (S.tick) S.tick();
  if (S.exit !== undefined && S.boss.beaten && G.state === 'play' && P.x >= S.exit) {
    G.state = 'clear'; G.timer = 230; G.clearTxt = S.clearTxt; sfx('seal-get'); G.flash = 16;
  }
}
function boardFront() {
  for (const z of S.strikes) drawStrike(z);
  for (const w of S.switches) drawSwitch(w);
  if (S.front) S.front();
}
// moving steps: they drift until their charm is struck, then slide into a fixed stairway
function updateMovers() {
  for (const m of S.movers) {
    m.py = m.y; const ox = m.x, oy = m.y;
    if (m.fixed) { m.x += (m.fx - m.x) * 0.1; m.y += (m.fy - m.y) * 0.1; if (Math.abs(m.x - m.fx) < 0.4) m.x = m.fx; if (Math.abs(m.y - m.fy) < 0.4) m.y = m.fy; }
    else { const t = G.t * m.sp + m.ph; m.x = m.fx + m.dir * m.ax * (0.6 + 0.4 * Math.sin(t)); m.y = m.fy + m.ay * Math.sin(t * 0.7 + 1.3); }
    m.dx = m.x - ox; m.dy = m.y - oy;
  }
}
// lightning marks: a patch glows, then a bolt hits it
function updateStrikes() {
  for (const z of S.strikes) {
    const per = z.per, warn = Math.round(72 * TF()), c = (G.t + z.ph) % per;
    const was = z.st;
    z.st = c < per - warn - 18 ? 'off' : c < per - 18 ? 'mark' : 'bolt';
    if (z.st === 'bolt' && was !== 'bolt') { z.seed = Math.random() * 100; if (onScreen(z.x + z.w / 2, z.y, 80)) { crack(); G.shake = Math.max(G.shake, 4); } }
    if (z.st !== 'bolt') continue;
    const box = [z.x, z.y - 60, z.w, 60];
    if (!P.dead && overlap(box, pbox())) hurtPlayer(z.x + z.w / 2);
    for (const e of E) if (!e.dead && overlap(box, ebox(e))) { e.hp = 1; e.flash = 0; hitEnemy(e); }
  }
}
function drawStrike(z) {
  if (!onScreen(z.x + z.w / 2, z.y - 40, 120) || z.st === 'off') return;
  if (z.st === 'mark') {
    const a = 0.25 + 0.25 * Math.sin(G.t * 0.5);
    ctx.fillStyle = 'rgba(190,150,255,' + a + ')'; ctx.fillRect(z.x, z.y - 3, z.w, 4);
    for (let x = z.x + 4; x < z.x + z.w - 4; x += 12) R(x, z.y - 6 - ((x + G.t) >> 2) % 3, 2, 2, '#e8d8ff');
    if ((G.t >> 3) % 2) text('!', z.x + z.w / 2, z.y - 22, '#d8c8ff', 9, 'center');
    return;
  }
  const b = { x: z.x + z.w / 2, y0: cam.y - 4, y1: z.y, seed: z.seed || 1 };
  ctx.fillStyle = 'rgba(200,180,255,0.35)'; ctx.fillRect(z.x, z.y - 60, z.w, 60);
  ctx.strokeStyle = 'rgba(190,160,255,0.55)'; ctx.lineWidth = 7; boltPath(b); ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; boltPath(b); ctx.stroke();
}
// switches: hanging charms, prisoners' shackles, storm conduits
function addSwitch(s, k, x, y, onHit, o) {
  const w = Object.assign({ k, x, y, on: false, t: 0, box: () => k === 'conduit' ? [x - 7, y - 52, 14, 52] : k === 'shackle' ? [x - 10, y - 34, 22, 34] : [x - 7, y - 16, 14, 20],
    hit() { if (w.on) return; w.on = true; w.t = 60; G.hitstop = 3; sfx(k === 'charm' ? 'gong' : 'rope'); sparks(x, y - 10); onHit(w); } }, o || {});
  s.switches.push(w); return w;
}
function drawSwitch(w) {
  if (!onScreen(w.x, w.y - 30, 60)) return;
  const x = w.x, y = w.y;
  if (w.k === 'charm') {
    const top = w.top !== undefined ? w.top : y - 60, sw = w.on ? 0 : Math.sin(G.t * 0.06 + x) * 2;
    R(x - 14, top - 3, 28, 3, '#3a2216');
    ctx.strokeStyle = '#c8b890'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + sw, y - 16); ctx.stroke();
    if (w.on) { ctx.fillStyle = 'rgba(255,220,120,' + (0.2 + 0.1 * Math.sin(G.t * 0.2)) + ')'; ctx.beginPath(); ctx.arc(x, y - 6, 12, 0, 6.28); ctx.fill(); }
    R(x - 5 + sw, y - 16, 10, 18, w.on ? '#f8e6b0' : '#efe3c4'); R(x - 5 + sw, y - 16, 10, 2, w.on ? '#e0b04a' : '#b3262e');
    R(x - 1 + sw, y - 12, 2, 10, w.on ? '#c08a2a' : '#b3262e'); R(x - 3 + sw, y - 8, 6, 1, w.on ? '#c08a2a' : '#b3262e');
    if (!w.on && (G.t >> 4) % 2) R(x + 8, y - 12, 2, 6, '#ffd34a');
  } else if (w.k === 'shackle') {
    R(x + 10, y - 60, 4, 60, '#3a3a40');
    if (w.on) { const a = Math.max(0, w.t / 60); if (a > 0) { ctx.globalAlpha = a; prisoner(x - (60 - w.t) * 0.8, y, 1); ctx.globalAlpha = 1; } R(x + 6, y - 22, 6, 2, '#6a6a72'); return; }
    prisoner(x, y, 0);
    ctx.strokeStyle = '#8a8a94'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 4, y - 18); ctx.lineTo(x + 12, y - 30); ctx.stroke();
    R(x + 8, y - 24, 6, 6, '#c8a050'); R(x + 10, y - 22, 2, 2, '#2a1a10');
    if ((G.t >> 4) % 2) R(x + 16, y - 28, 2, 6, '#ffd34a');
  } else if (w.k === 'conduit') {
    R(x - 5, y - 50, 10, 50, w.on ? '#2a2630' : '#3a3046'); R(x - 7, y - 54, 14, 5, '#5a5068'); R(x - 7, y - 4, 14, 4, '#5a5068');
    if (w.on) { R(x - 5, y - 30, 10, 3, '#141018'); return; }
    for (let i = 0; i < 3; i++) { const yy = y - 46 + ((G.t * 2 + i * 15) % 42); R(x - 3, yy, 6, 2, '#c8a0ff'); }
    if (G.t % 5 === 0) PART.push({ x: x + rnd(-6, 6), y: y - rnd(10, 50), vx: rnd(-0.8, 0.8), vy: rnd(-0.8, 0.2), life: 12, c: '#d8c0ff', s: 1 });
    ctx.strokeStyle = 'rgba(200,170,255,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 54);
    for (let i = 1; i < 6; i++) ctx.lineTo(x + Math.sin(G.t * 0.7 + i * 2) * 4, y - 54 - i * 10); ctx.stroke();
  }
}
function prisoner(x, y, free) { // a kneeling prisoner in a grey robe
  R(x - 9, y - 14, 18, 14, '#6a6a70'); R(x - 7, y - 24, 14, 12, '#7a7a80'); R(x - 4, y - 31, 8, 8, '#a07a5a'); R(x - 5, y - 33, 10, 3, '#2a2420');
  R(x - 9, y - 2, 18, 2, '#4a4a50');
  if (free) { R(x - 2, y - 40, 4, 4, '#ffd34a'); }
}
function crack() { if (!AC || G.muted) return; const t = AC.currentTime; noise(t, 0.06, 0.5, 4500); noise(t + 0.03, 0.7, 0.35, 180); tone(70, t + 0.02, 0.6, 'sawtooth', 0.14, sfxGain, 32); }

// ---------------------------------------------------------------- draw kinds for the new boards
function plank(x0, x1, y, h, base, line, lw) { R(x0, y, x1 - x0, h, base); for (let xx = Math.floor(x0 / lw) * lw; xx < x1; xx += lw) R(xx, y, 1, h, line); }
SOLID.wood = (s, x0, x1, y0, y1) => { // lacquered shrine floors
  R(x0, y0, x1 - x0, y1 - y0, '#24160f');
  for (let yy = Math.ceil((y0 - s.y) / 10) * 10 + s.y; yy < y1; yy += 10) R(x0, yy, x1 - x0, 1, '#1a0f0a');
  if (s.y >= y0 - 1) { R(x0, s.y, x1 - x0, 4, '#6a2a1e'); R(x0, s.y, x1 - x0, 1, '#c8a050'); R(x0, s.y + 4, x1 - x0, 1, '#120806'); }
  if (s.y + s.h <= y1 + 1 && s.h < 60) { R(x0, s.y + s.h - 3, x1 - x0, 3, '#3a1a12'); for (let xx = Math.floor(x0 / 60) * 60 + 20; xx < x1; xx += 60) R(xx, s.y + s.h, 4, 6, '#3a1a12'); }
};
// broken rock faces for cliffs and snowy crags, the same every frame
function rockFace(x0, x1, y0, y1, hi, lo, mid) {
  const ch = 22;
  for (let gy = Math.floor(y0 / ch); gy * ch < y1; gy++) {
    let h = (gy * 2654435761) >>> 0, bx = -((h >> 3) % 40) + Math.floor(x0 / 600) * 600 - 600;
    while (bx < x1) {
      h = (h * 1103515245 + 12345) >>> 0;
      const w = 26 + (h >> 8) % 40, k = (h >> 4) % 100, by = gy * ch + ((h >> 12) % 7) - 3, hh = ch - 2 + ((h >> 16) % 5);
      const ax = Math.max(x0, bx + 2), bw = Math.min(x1, bx + w - 3) - ax;
      if (bw > 0 && bx + w > x0) {
        if (k < 55) R(ax, Math.max(y0, by + 2), bw, Math.max(0, Math.min(y1, by + hh) - Math.max(y0, by + 2)), mid);
        if (by + 1 >= y0 && by + 1 < y1) R(ax + 3, by + 1, Math.max(0, bw - 8), 1, hi);
        if (k > 70 && by + hh - 1 < y1 && by + hh - 1 >= y0) R(ax + 2, by + hh - 1, Math.max(0, bw - 4), 1, lo);
        if (k % 3 === 0 && bx + w - 3 > x0 && bx + w - 3 < x1) R(bx + w - 3, Math.max(y0, by + 4), 1, Math.max(0, Math.min(y1, by + hh - 4) - Math.max(y0, by + 4)), lo);
      }
      bx += w;
    }
  }
}
SOLID.cliff = (s, x0, x1, y0, y1) => { // night cliffs on the causeway
  R(x0, y0, x1 - x0, y1 - y0, '#161a24');
  rockFace(x0, x1, Math.max(y0, s.y + 4), y1, '#262c3c', '#0c0f16', '#1b2030');
  for (let yy = Math.ceil(y0 / 16) * 16; yy < y1; yy += 16) for (let xx = Math.floor(x0 / 34) * 34 + ((yy / 16) % 2) * 17; xx < x1; xx += 34) R(xx, yy, 12, 1, '#222838');
  if (s.x >= x0 - 1) R(s.x, y0, 2, y1 - y0, '#0c0e14');
  if (s.x + s.w <= x1 + 1) R(s.x + s.w - 2, y0, 2, y1 - y0, '#0c0e14');
  if (s.y >= y0 - 6) { R(x0, s.y, x1 - x0, 3, '#2a3a2a'); for (let xx = Math.floor(x0 / 6) * 6; xx < x1; xx += 6) R(xx, s.y - 2 - (Math.abs(xx * 7) % 3), 1, 3, '#3a5038'); }
};
SOLID.stone = (s, x0, x1, y0, y1) => { // prison masonry
  R(x0, y0, x1 - x0, y1 - y0, '#26262a');
  for (let yy = Math.ceil((y0 - s.y) / 12) * 12 + s.y; yy < y1; yy += 12) { R(x0, yy, x1 - x0, 1, '#18181b'); for (let xx = Math.floor((x0 - s.x) / 28) * 28 + s.x + (((yy - s.y) / 12) % 2) * 14; xx < x1; xx += 28) R(xx, yy, 1, 12, '#18181b'); }
  if (s.y >= y0 - 1) { R(x0, s.y, x1 - x0, 3, '#4a4a50'); R(x0, s.y + 3, x1 - x0, 1, '#1a1a1e'); }
  if (s.x >= x0 - 1) R(s.x, y0, 2, y1 - y0, '#121214');
  if (s.x + s.w <= x1 + 1) R(s.x + s.w - 2, y0, 2, y1 - y0, '#121214');
};
SOLID.snow = (s, x0, x1, y0, y1) => { // snowy rock on the Sky Shrine
  R(x0, y0, x1 - x0, y1 - y0, '#2a2838');
  rockFace(x0, x1, Math.max(y0, s.y + 10), y1, '#45425e', '#1a1824', '#33314a');
  if (s.x >= x0 - 1) R(s.x, y0, 2, y1 - y0, '#1a1824');
  if (s.x + s.w <= x1 + 1) R(s.x + s.w - 2, y0, 2, y1 - y0, '#1a1824');
  if (s.y >= y0 - 12) envTile('frost', 40, 0, 112, 26, s.x, s.y - 2, s.w, x0, x1);
};
SOLID.altarstone = (s, x0, x1, y0, y1) => { // the storm altar's floor
  R(x0, y0, x1 - x0, y1 - y0, '#1c1424');
  for (let yy = Math.ceil((y0 - s.y) / 14) * 14 + s.y; yy < y1; yy += 14) { R(x0, yy, x1 - x0, 1, '#120c18'); for (let xx = Math.floor((x0 - s.x) / 32) * 32 + s.x + (((yy - s.y) / 14) % 2) * 16; xx < x1; xx += 32) R(xx, yy, 1, 14, '#120c18'); }
  if (s.y >= y0 - 1) { R(x0, s.y, x1 - x0, 3, '#4a3a5a'); R(x0, s.y + 3, x1 - x0, 1, '#2a1e34'); for (let xx = Math.floor(x0 / 48) * 48 + 20; xx < x1; xx += 48) R(xx, s.y + 7, 6, 1, 'rgba(190,140,255,' + (0.25 + 0.2 * Math.sin(G.t * 0.05 + xx)) + ')'); }
};
SOLID.barrier = (s) => { // the storm barrier around Hana
  if (S.barrierGone > 40) return;
  const a = S.barrierGone ? 1 - S.barrierGone / 40 : 1;
  ctx.fillStyle = 'rgba(150,90,255,' + (0.18 * a) + ')'; ctx.fillRect(s.x - 4, s.y, s.w + 8, s.h);
  ctx.strokeStyle = 'rgba(220,190,255,' + (0.8 * a) + ')'; ctx.lineWidth = 1; ctx.beginPath();
  for (let y = s.y; y < s.y + s.h; y += 6) ctx.lineTo(s.x + s.w / 2 + Math.sin(G.t * 0.4 + y * 0.3) * 5, y);
  ctx.stroke();
};
PLAT.beam = p => { // a shrine stair beam with a paper lantern under it
  if (!onScreen(p.x + p.w / 2, p.y, p.w + 20)) return;
  R(p.x, p.y, p.w, 5, '#4a2418'); R(p.x, p.y, p.w, 1, '#c8a050'); R(p.x, p.y + 5, p.w, 1, '#1a0c08');
  R(p.x + p.w / 2 - 3, p.y + 6, 6, 8, '#f0d8a0'); R(p.x + p.w / 2 - 3, p.y + 6, 6, 1, '#6a2a1e');
  if (p.ax !== undefined && !p.fixed) { ctx.fillStyle = 'rgba(200,170,255,0.18)'; ctx.fillRect(p.x - 2, p.y - 2, p.w + 4, 9); }
};
PLAT.rope = p => { // a rope bridge across the chasm, from the bridge art
  if (!onScreen(p.x + p.w / 2, p.y, p.w)) return;
  const t = p.y - 34.2;
  envTile('bridge', 44, 0, 147, 104, p.x, t, p.w, cam.x - 80, cam.x + W + 80);
};
PLAT.frost = p => { if (onScreen(p.x + p.w / 2, p.y, p.w + 20)) env('frost', p.x, p.y - 2); };
PLAT.altar = p => { if (onScreen(p.x + p.w / 2, p.y, p.w + 20)) env('altar', p.x, p.y - 1.5); };

// ---------------------------------------------------------------- board 3: Paper Shrine
// Three floors joined by stairways of drifting steps. A hanging charm on each floor fixes its stairway.
BUILD[3] = function () {
  const s = mkBoard({ id: 3, bg: 'bg3', name: 'PAPER SHRINE', seal: 'gale', w: 1960, camTop: -800, arenaX: 540, arenaY: -500, arenaCamY: -790,
    card: ['STRIKE THE THREE HANGING CHARMS TO FIX THE STAIRWAYS,', 'THEN STEAL THE GALE SEAL FROM THE HIGHEST CHAMBER.'], color: '#d8c8ff', makeBoss: () => makeAkane(6) });
  const { sol, plat } = kit(s, 'wood');
  sol(-40, 220, 2000, 220);           // the ground hall
  sol(1100, -40, 860, 30);            // second floor
  sol(900, -300, 700, 30);            // third floor
  sol(60, -560, 960, 30);             // the high chamber
  const stair = (pts, dir, k) => pts.map((q, i) => { const m = plat(q[0], q[1], 56, 'beam'); Object.assign(m, { fx: q[0], fy: q[1], ax: 70 + 18 * i, ay: 26 + 8 * i, sp: 0.022 + 0.005 * i, ph: i * 2.1 + k, dir, fixed: false }); s.movers.push(m); return m; });
  const st1 = stair([[780, 160], [860, 95], [940, 30], [1020, -35]], -1, 0);
  const st2 = stair([[1800, -100], [1720, -165], [1640, -230]], 1, 1);
  const st3 = stair([[1240, -360], [1160, -425], [1080, -490]], 1, 2);
  const fix = (st, n) => w => { st.forEach(m => m.fixed = true); FX.push({ x: w.x, y: w.y - 40, txt: 'STAIRWAY ' + n + ' HOLDS', life: 90, c: '#ffd34a' }); addScore(500, w.x, w.y - 20); };
  addSwitch(s, 'charm', 640, 198, fix(st1, 1), { top: 120 });
  addSwitch(s, 'charm', 1660, -150, fix(st2, 2), { top: -268 });
  addSwitch(s, 'charm', 1460, -322, fix(st3, 3), { top: -400 });
  s.items.push({ type: 'scroll', x: 420, y: 204 }, { type: 'rice', x: 1300, y: -56 }, { type: 'crest', x: 1000, y: -316 }, { type: 'scroll', x: 1560, y: -316 });
  s.placed.push(['guard', 360, 220, 200, 700], ['pilgrim', 520, 220], ['guard', 1300, 220, 1150, 1700], ['guard', 1400, -40, 1200, 1700], ['pilgrim', 1800, -40], ['guard', 1200, -300, 1000, 1400], ['pilgrim', 1550, -300]);
  s.zones = [{ x0: 140, x1: 1900, y: 220 }, { x0: 1120, x1: 1940, y: -40 }, { x0: 920, x1: 1580, y: -300 }];
  s.cps.push({ x: 140, y: 220 }, { x: 1150, y: -40 }, { x: 1560, y: -300 }, { x: 1350, y: -300 });
  s.altar = { x: 580, y: -560 };
  s.akaneSpots = [{ x: 640, y: -560, fy: -560 }, { x: 960, y: -560, fy: -560 }, { x: 720, y: -655, fy: -560 }, { x: 880, y: -650, fy: -560 }, { x: 800, y: -700, fy: -560 }];
  s.lockAt = p => p.x < 1020 && p.y < -500;
  s.onBeaten = () => { s.items.push({ type: 'gale', x: s.altar.x, y: s.altar.y - 40 }); G.banner = { txt: 'AKANE ESCAPES. TAKE THE GALE SEAL FROM THE ALTAR', t: 200 }; };
  s.hints.push({ x0: 500, x1: 760, y0: 120, y1: 240, txt: 'STRIKE THE HANGING CHARM TO FIX THE STEPS', need: () => !s.switches[0].on });
  s.hints.push({ x0: 1500, x1: 1900, y0: -120, y1: 0, txt: 'JUMP AND STRIKE THE HIGH CHARM, OR JUMP AND THROW A SEAL', need: () => !s.switches[1].on });
  s.hints.push({ x0: 1100, x1: 1580, y0: -380, y1: -280, txt: 'THE LAST CHARM FIXES THE STAIRS TO THE CHAMBER', need: () => !s.switches[2].on });
  s.drawBg = () => { R(0, 0, W, H, 'rgba(10,4,8,0.3)'); };
  s.drawBack = () => { // the chamber shrine and paper screens behind the floors
    for (let x = Math.floor(cam.x / 140) * 140; x < cam.x + W + 140; x += 140) for (const fy of [220, -40, -300, -560]) if (onScreen(x + 60, fy - 60, 100) && !(fy === -40 && x < 1100) && !(fy === -300 && (x < 900 || x > 1600)) && !(fy === -560 && x > 1020)) {
      R(x + 10, fy - 120, 110, 116, 'rgba(240,220,180,0.06)'); for (let i = 1; i < 4; i++) R(x + 10 + i * 27, fy - 120, 1, 116, 'rgba(60,30,20,0.35)'); R(x + 10, fy - 62, 110, 1, 'rgba(60,30,20,0.35)');
    }
    const a = s.altar; if (!onScreen(a.x, a.y - 40, 120)) return;
    ctx.fillStyle = 'rgba(200,180,255,' + (0.08 + 0.04 * Math.sin(G.t * 0.1)) + ')'; ctx.beginPath(); ctx.arc(a.x, a.y - 40, 46, 0, 6.28); ctx.fill();
    R(a.x - 34, a.y - 96, 68, 6, '#6a2a1e'); R(a.x - 30, a.y - 90, 4, 90, '#4a1a12'); R(a.x + 26, a.y - 90, 4, 90, '#4a1a12'); R(a.x - 16, a.y - 22, 32, 22, '#3a2418'); R(a.x - 18, a.y - 24, 36, 3, '#c8a050');
  };
  s.ambient = () => { if (Math.random() < 0.12) PART.push({ x: cam.x + Math.random() * W, y: cam.y - 4, vx: rnd(-0.3, 0.3), vy: rnd(0.3, 0.7), life: 400, c: 'rgba(240,225,200,0.5)', s: 2, sway: Math.random() * 6 }); };
  return s;
};

// ---------------------------------------------------------------- Akane, the talisman caster (boards 3 and 6)
// She raises her talismans at a station: hit her with a bronze seal to break the cast, then strike her with the sword
// while she is dazed. If the cast finishes she throws a spread of charms (slash them back) and moves to another station.
function makeAkane(hp) { return { kind: 'akane', name: 'AKANE', title: 'AKANE, GUARDIAN OF THE GALE SEAL', x: 0, y: 0, vx: 0, vy: 0, hw: 7, hh: 33, face: -1, hp, max: hp, st: 'wait', t: 0, inv: 0, anim: 0, beaten: false, gone: false, guardT: 0, spot: 0, alpha: 1, fy: 0 }; }
BOSS.akane = {
  enter(b) { const sp = S.akaneSpots[0]; b.x = sp.x; b.y = sp.y - 60; b.fy = sp.fy; b.spot = 0; b.st = 'intro'; b.t = 50; b.alpha = 0; if (S.id === 6) b.title = 'AKANE RETURNS'; },
  box: b => [b.x - 8, b.y - 33, 16, 33],
  vuln: b => b.st === 'dazed',
  hit(b, src) {
    if (b.st === 'raise' || b.st === 'idle') { // the cast breaks and she drops
      b.st = 'fall'; b.vy = 0; b.t = 0; sfx('clink'); G.hitstop = 3; sparks(b.x, b.y - 30);
      B = B.filter(c => c.own === 'p');
      FX.push({ x: b.x, y: b.y - 50, txt: 'CAST BROKEN', life: 50, c: '#d8c8ff' }); return 'hit';
    }
    if (b.st !== 'dazed' || src === 'seal') return blockFx(b);
    return bossDamage(b, 1, '#c0405a');
  },
  update(b) {
    bossTick(b);
    const ph2 = b.hp <= b.max / 2, toP = Math.sign(P.x - b.x) || 1;
    switch (b.st) {
      case 'intro': b.alpha = Math.min(1, b.alpha + 0.03); b.y += (S.akaneSpots[0].y - b.y) * 0.08; if (--b.t <= 0) { b.y = S.akaneSpots[0].y; b.st = 'idle'; b.t = 30; } break;
      case 'idle': b.face = toP; if (--b.t <= 0) { b.st = 'raise'; b.t = Math.round((ph2 ? 52 : 70) * TF()); } break;
      case 'raise': b.face = toP; if (--b.t <= 0) { b.st = 'cast'; b.t = 22; akaneCast(b, ph2 ? 5 : 3); } break;
      case 'cast': if (--b.t <= 0) { b.st = 'vanish'; b.t = 18; } break;
      case 'vanish': b.alpha = b.t / 18; if (--b.t <= 0) akaneMove(b); break;
      case 'appear': b.alpha = 1 - b.t / 16; if (--b.t <= 0) { b.alpha = 1; b.st = 'idle'; b.t = ph2 ? 14 : 26; } break;
      case 'fall': b.vy += 0.35; b.y += b.vy; if (b.y >= b.fy) { b.y = b.fy; b.vy = 0; b.st = 'dazed'; b.t = 110; G.shake = 3; for (let i = 0; i < 6; i++) PART.push({ x: b.x + rnd(-6, 6), y: b.y, vx: rnd(-1.2, 1.2), vy: rnd(-1, 0), life: 16, c: 'rgba(230,220,200,0.7)', s: 2 }); } break;
      case 'dazed': if (--b.t <= 0) { b.st = 'vanish'; b.t = 18; } break;
      case 'hurt': if (--b.t <= 0) { b.st = 'vanish'; b.t = 14; } break;
      case 'defeat': if (--b.t <= 0) bossGone(b, '#d8c8ff'); break;
    }
    if (!P.dead && b.alpha > 0.6 && (b.st === 'idle' || b.st === 'raise' || b.st === 'cast') && overlap([b.x - 6, b.y - 30, 12, 30], pbox())) hurtPlayer(b.x);
  },
  draw(b) {
    if (b.st === 'wait' || b.gone || (b.st === 'defeat' && (b.t >> 2) % 2)) return;
    const air = b.y < b.fy - 2;
    const f = b.st === 'raise' ? 'raise' : b.st === 'cast' ? 'cast' : b.st === 'dazed' || b.st === 'fall' || b.st === 'hurt' || b.st === 'defeat' ? 'recoil' : air ? 'float' : 'idle';
    if (b.st === 'raise') { // talismans gathering around her
      for (let i = 0; i < 5; i++) { const a = G.t * 0.08 + i * 1.256, r = 16 + b.t * 0.12; R(b.x + Math.cos(a) * r - 2, b.y - 26 + Math.sin(a) * r * 0.5 - 3, 4, 6, (G.t + i * 4) % 8 < 4 ? '#f4ecd8' : '#c0262e'); }
      ctx.fillStyle = 'rgba(200,160,255,0.15)'; ctx.beginPath(); ctx.arc(b.x, b.y - 24, 22, 0, 6.28); ctx.fill();
    }
    spr('akane', f, b.x, b.y + (air && b.st !== 'fall' ? Math.sin(G.t * 0.08) * 2 : 0), b.face, { alpha: b.alpha, flash: b.inv > 10 ? 0.7 : 0 });
    if (b.st === 'dazed' && (G.t >> 3) % 2) text('!', b.x, b.y - 44, '#ffd34a', 9, 'center');
    if (b.st === 'raise' && (G.t >> 2) % 2) { R(b.x - 1, b.y - 48, 3, 5, '#d8c8ff'); }
  },
};
function akaneCast(b, n) {
  sfx('dart');
  const sx = b.x + b.face * 10, sy = b.y - 24, a0 = Math.atan2(P.y - 20 - sy, P.x - sx);
  for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * 0.22; B.push({ own: 'e', kind: 'charm', x: sx, y: sy, vx: Math.cos(a) * 2.6, vy: Math.sin(a) * 2.6, life: 260 }); }
}
function akaneMove(b) {
  const sp = S.akaneSpots, opts = sp.map((q, i) => i).filter(i => i !== b.spot);
  opts.sort((a, c) => Math.abs(sp[a].x - P.x) - Math.abs(sp[c].x - P.x) + rnd(-160, 160));
  const i = opts[Math.min(opts.length - 1, Math.random() < 0.5 ? 0 : 1)];
  b.spot = i; b.x = sp[i].x; b.y = sp[i].y; b.fy = sp[i].fy; b.st = 'appear'; b.t = 16; b.alpha = 0; b.face = Math.sign(P.x - b.x) || -1;
  for (let k = 0; k < 10; k++) PART.push({ x: b.x + rnd(-8, 8), y: b.y - rnd(0, 30), vx: rnd(-0.6, 0.6), vy: rnd(-1, 0), life: 22, c: k % 2 ? '#f4ecd8' : '#c0262e', s: 2 });
}

// ---------------------------------------------------------------- shared boss bits
function bossTick(b) { b.anim++; if (b.inv > 0) b.inv--; if (b.guardT > 0) b.guardT--; }
function blockFx(b) {
  if (b.guardT <= 0) { sfx('clink'); sparks(b.x - b.face * 6, b.y - 22); b.guardT = 14; FX.push({ x: b.x, y: b.y - 52, txt: 'BLOCKED', life: 30, c: '#9fd8ff' }); }
  return 'block';
}
function bossDamage(b, n, c) {
  b.hp -= n; b.inv = 18; G.hitstop = 4; G.shake = 4; sfx('kill'); burst(b.x, b.y - 20, c, 10);
  if (b.hp <= 0) { b.hp = 0; b.st = 'defeat'; b.t = 120; b.vx = 0; addScore(b.score || 2000, b.x, b.y - 50); playMusic(null); }
  else if (BOSS[b.kind].hurt) BOSS[b.kind].hurt(b); else { b.st = 'hurt'; b.t = 20; }
  return 'hit';
}
function bossGone(b, c) {
  b.gone = true; b.beaten = true; S.locked = false;
  for (let i = 0; i < 30; i++) PART.push({ x: b.x + rnd(-10, 10), y: b.y - rnd(0, 30), vx: rnd(-1, 1), vy: rnd(-1.5, -0.2), life: 50, c, s: 3 });
  if (S.onBeaten) S.onBeaten(b);
  playMusic('board');
}

// ---------------------------------------------------------------- board 4: Thunder Causeway
// Cliffs joined by rope bridges where lightning marks the planks. Drums bounce Yasuke up to the ridges.
BUILD[4] = function () {
  const s = mkBoard({ id: 4, bg: 'bg4', name: 'THUNDER CAUSEWAY', w: 3560, camTop: -600, arenaX: 2720, arenaY: -280, arenaCamY: -560, killY: 420, exit: 3400,
    card: ['FOLLOW HANA\'S SASH ACROSS THE BRIDGES. LIGHTNING MARKS', 'THE OPEN SPANS. DEFEAT TOMA TO OPEN THE FAR GATE.'], color: '#9fc8ff', cardArt: ['toma', 'idle', 0.9],
    clearTxt: ['THUNDER CAUSEWAY CROSSED', 'THE SASH POINTS ON UP THE MOUNTAIN'], makeBoss: makeToma });
  const { sol, plat } = kit(s, 'cliff');
  sol(-40, 220, 520, 220);                    // first cliff
  plat(480, 220, 360, 'rope');                // bridge over the chasm
  sol(840, 220, 340, 220);
  sol(1110, 202, 26, 18, 'drum');
  sol(1180, -60, 700, 500);                   // the first ridge
  plat(1880, -60, 400, 'rope');
  sol(2280, -60, 330, 500);
  sol(2520, -78, 26, 18, 'drum');
  sol(2610, -330, 950, 770);                  // the high ridge
  plat(1480, -170, 70, 'beam'); s.items.push({ type: 'crest', x: 1515, y: -186 });
  s.gate = sol(3230, -470, 30, 140, 'gate'); s.gate.y1 = -610;
  sol(3230, -1000, 30, 530, 'cliff');
  const st = (x, y, w, per, ph) => s.strikes.push({ x, y, w, per, ph, st: 'off' });
  st(560, 220, 70, 200, 0); st(700, 220, 70, 200, 100);
  st(1950, -60, 70, 180, 40); st(2080, -60, 70, 180, 120); st(2200, -60, 60, 180, 80);
  st(1600, -60, 60, 240, 170); st(2660, -330, 60, 220, 60);
  s.items.push({ type: 'scroll', x: 950, y: 204 }, { type: 'rice', x: 1700, y: -76 }, { type: 'rice', x: 2400, y: -76 }, { type: 'scroll', x: 2700, y: -346 });
  s.placed.push(['guard', 300, 220, 120, 460], ['pilgrim', 980, 220], ['guard', 1350, -60, 1200, 1500], ['pilgrim', 1720, -60], ['guard', 1800, -60, 1600, 1860], ['guard', 2400, -60, 2300, 2500], ['pilgrim', 2580, -60]);
  s.zones = [{ x0: 120, x1: 460, y: 220 }, { x0: 860, x1: 1160, y: 220 }, { x0: 1200, x1: 1860, y: -60 }, { x0: 2300, x1: 2590, y: -60 }];
  s.cps.push({ x: 140, y: 220 }, { x: 880, y: 220 }, { x: 1230, y: -60 }, { x: 2320, y: -60 }, { x: 2650, y: -330 });
  s.hints.push({ x0: 990, x1: 1180, y0: 120, y1: 240, txt: 'DIVE (DOWN + B IN THE AIR) ONTO THE DRUM TO BOUNCE UP' });
  s.hints.push({ x0: 2400, x1: 2610, y0: -160, y1: 0, txt: 'BOUNCE OFF THE DRUM TO THE HIGH RIDGE' });
  s.hints.push({ x0: 420, x1: 560, y0: 120, y1: 240, txt: 'A GLOWING MARK MEANS LIGHTNING. STEP OFF IT' });
  s.onBeaten = () => { s.gateOpen = true; G.banner = { txt: 'TOMA IS DOWN. THE FAR GATE OPENS', t: 200 }; };
  s.drawBg = () => {
    R(0, 0, W, H, 'rgba(4,8,20,0.3)');
    const fl = (G.t % 260) < 6 || (G.t % 260 > 12 && G.t % 260 < 16);
    if (fl) R(0, 0, W, H, 'rgba(200,210,255,0.12)');
    for (let i = 0; i < 40; i++) { const px = ((i * 53 + G.t * 2.5 - cam.x * 0.3) % (W + 20) + W + 20) % (W + 20) - 10, py = ((i * 37 + G.t * 7) % (H + 20)) - 10; R(px, py, 1, 5, 'rgba(170,190,230,0.35)'); }
  };
  s.ambient = () => {};
  return s;
};
// ---------------------------------------------------------------- Toma, the shield bearer
// He braces behind his shield, then lunges. Jump over him and strike his back, or hit him while he recovers.
function makeToma() { return { kind: 'toma', name: 'TOMA', title: 'TOMA, THE SHIELD OF THE CAUSEWAY', x: 0, y: -330, vx: 0, vy: 0, hw: 9, hh: 36, face: -1, hp: 8, max: 8, st: 'wait', t: 0, inv: 0, anim: 0, beaten: false, gone: false, guardT: 0, onGround: false, ground: null, drop: 0 }; }
BOSS.toma = {
  enter(b) { b.x = S.arenaX + W - 40; b.y = -330; b.st = 'intro'; b.t = 60; b.face = -1; },
  box: b => [b.x - 10, b.y - 36, 20, 36],
  vuln: b => b.st === 'recover' || (P.x - b.x) * b.face < 0,
  hit(b, src) { return BOSS.toma.vuln(b) ? bossDamage(b, 1, '#d8a040') : blockFx(b); },
  hurt(b) { b.st = 'flinch'; b.t = 18; b.vx = (b.x < P.x ? -1 : 1) * 1.2; },
  update(b) {
    bossTick(b);
    const ph2 = b.hp <= 4, toP = Math.sign(P.x - b.x) || 1, L = S.arenaX + 14, Rr = S.arenaX + W - 14;
    switch (b.st) {
      case 'intro': b.vx = -1; if (--b.t <= 0) { b.st = 'march'; b.vx = 0; } break;
      case 'march': b.face = toP; b.vx = toP * (ph2 ? 1.2 : 0.9); if (Math.abs(P.x - b.x) < 170 && !P.dead) { b.st = 'brace'; b.t = Math.round((ph2 ? 30 : 42) * TF()); b.vx = 0; } break;
      case 'brace': b.vx = 0; b.face = toP; if (--b.t <= 0) { b.st = 'lunge'; b.t = 30; b.vx = b.face * (ph2 ? 7 : 6.2); sfx('dart'); } break;
      case 'lunge': if (G.t % 3 === 0) PART.push({ x: b.x - b.face * 10, y: b.y - rnd(2, 8), vx: -b.face, vy: -0.4, life: 14, c: 'rgba(200,190,170,0.6)', s: 2 }); if (--b.t <= 0 || b.x <= L + 1 || b.x >= Rr - 1) { b.st = 'recover'; b.t = ph2 ? 46 : 60; b.vx = 0; G.shake = 3; sfx('thud'); } break;
      case 'recover': b.vx = 0; if (--b.t <= 0) { b.st = 'march'; } break;
      case 'flinch': b.vx *= 0.85; if (--b.t <= 0) { b.face = toP; b.st = 'brace'; b.t = Math.round(36 * TF()); } break;
      case 'defeat': b.vx = 0; if (--b.t <= 0) bossGone(b, 'rgba(220,200,160,0.6)'); break;
    }
    moveBody(b, 0.42, 8);
    b.x = clamp(b.x, L, Rr);
    if (!P.dead && (b.st === 'march' || b.st === 'brace' || b.st === 'lunge' || b.st === 'intro') && overlap([b.x - 10, b.y - 34, 20, 34], pbox())) hurtPlayer(b.x);
  },
  draw(b) {
    if (b.st === 'wait' || b.gone || (b.st === 'defeat' && (b.t >> 2) % 2)) return;
    const f = b.st === 'lunge' ? 'bash' : b.st === 'recover' || b.st === 'flinch' || b.st === 'defeat' ? 'recoil' : b.st === 'march' || b.st === 'intro' ? ((b.anim >> 3) % 2 ? 'march' : 'idle') : 'idle';
    const face = b.st === 'recover' ? b.face : b.face;
    spr('toma', f, b.x, b.y, face, { flash: b.inv > 10 ? 0.7 : 0 });
    if (b.st === 'brace') { ctx.strokeStyle = 'rgba(255,220,140,' + (0.4 + 0.3 * Math.sin(G.t * 0.6)) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x + b.face * 12, b.y - 20, 16, b.face > 0 ? -1.2 : Math.PI - 1.2, b.face > 0 ? 1.2 : Math.PI + 1.2); ctx.stroke(); }
    if (b.st === 'recover' && (G.t >> 3) % 2) text('!', b.x, b.y - 48, '#ffd34a', 9, 'center');
  },
};

// ---------------------------------------------------------------- board 5: Bell Tower Prison
// Brace up the bell shaft, free two prisoners to power the lift, then face Ren on the ridge path.
BUILD[5] = function () {
  const s = mkBoard({ id: 5, bg: 'bg5', name: 'BELL TOWER PRISON', w: 3300, camTop: -800, arenaX: 2560, arenaY: -500, arenaCamY: -790, exit: 3200,
    card: ['CLIMB THE BELL SHAFTS AND FREE THE TWO PRISONERS', 'TO RAISE THE LIFT. REN WAITS ON THE RIDGE PATH.'], color: '#e0c070', cardArt: ['renb', 'ring', 0.9],
    clearTxt: ['BELL TOWER PRISON ESCAPED', 'THE RIDGE PATH LEADS TO THE SKY SHRINE'], makeBoss: makeRen });
  const { sol, plat } = kit(s, 'stone');
  sol(-40, 220, 2420, 220);                   // the prison floor
  sol(200, -60, 40, 280, 'mark');             // the bell shaft: two marked walls to brace between
  sol(300, -60, 24, 240, 'mark');
  sol(324, -40, 1076, 30);                    // second floor
  s.climbs.push({ x: 1370, top: -340, bot: -40, k: 'chain' });
  sol(1390, -300, 900, 30);                   // third floor
  const lift = { x: 2300, w: 72, y0: -300, y1: -560, y: -300, k: 'lift', st: 'locked', t: 0 };
  s.lifts.push(lift); s.plats.push(lift); s.freight = lift;
  sol(2372, -560, 930, 1000);                 // the ridge path
  plat(700, 110, 60); plat(560, 40, 56); s.items.push({ type: 'ivory', x: 588, y: 24 });
  const freed = w => {
    addScore(500, w.x, w.y - 40); FX.push({ x: w.x, y: w.y - 50, txt: 'PRISONER FREED', life: 90, c: '#ffd34a' });
    if (s.switches.every(v => v.on)) { lift.st = 'bottom'; G.banner = { txt: 'BOTH PRISONERS FREE. THE LIFT HAS POWER', t: 170 }; sfx('gong'); }
  };
  addSwitch(s, 'shackle', 820, -40, freed); addSwitch(s, 'shackle', 1800, -300, freed);
  s.items.push({ type: 'scroll', x: 600, y: 204 }, { type: 'rice', x: 1200, y: -56 }, { type: 'scroll', x: 2000, y: -316 }, { type: 'rice', x: 2440, y: -576 });
  s.placed.push(['guard', 700, 220, 420, 1200], ['pilgrim', 1100, 220], ['guard', 600, -40, 400, 780], ['guard', 1100, -40, 900, 1340], ['pilgrim', 1250, -40], ['guard', 1600, -300, 1420, 1760], ['guard', 2100, -300, 1900, 2280], ['pilgrim', 2200, -300]);
  s.zones = [{ x0: 420, x1: 2300, y: 220 }, { x0: 360, x1: 1380, y: -40 }, { x0: 1420, x1: 2280, y: -300 }];
  s.cps.push({ x: 420, y: 220 }, { x: 400, y: -40 }, { x: 1430, y: -300 }, { x: 2420, y: -560 });
  s.hints.push({ x0: 240, x1: 300, y0: -80, y1: 240, txt: 'JUMP, HOLD TOWARD A MARKED WALL TO BRACE, THEN JUMP AGAIN' });
  s.hints.push({ x0: 700, x1: 900, y0: -100, y1: 0, txt: 'SLASH THE LOCK TO FREE THE PRISONER', need: () => !s.switches[0].on });
  s.hints.push({ x0: 2150, x1: 2300, y0: -360, y1: -260, txt: 'FREE BOTH PRISONERS TO RAISE THE LIFT', need: () => lift.st === 'locked' });
  s.onBeaten = () => { G.banner = { txt: 'REN FALLS. THE RIDGE PATH IS OPEN', t: 200 }; };
  s.onRespawn = () => { s.rwaves = []; };
  s.rwaves = [];
  s.tick = () => {
    for (const w of s.rwaves) { w.x += w.dir * w.sp; w.life--; if (!P.dead && overlap([w.x - 7, w.y - 14, 14, 14], pbox())) hurtPlayer(w.x - w.dir * 10); }
    s.rwaves = s.rwaves.filter(w => w.life > 0 && w.x > S.arenaX - 20 && w.x < S.arenaX + W + 20);
  };
  s.front = () => {
    for (const w of s.rwaves) { ctx.fillStyle = 'rgba(255,220,130,0.35)'; ctx.fillRect(w.x - 8, w.y - 14, 16, 14); ctx.strokeStyle = '#ffe2a0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(w.x - w.dir * 4, w.y, 12, w.dir > 0 ? -1.4 : Math.PI + 0.2, w.dir > 0 ? -0.2 : Math.PI + 1.4); ctx.stroke(); }
  };
  s.drawBg = () => { R(0, 0, W, H, 'rgba(6,6,10,0.38)'); };
  s.ambient = () => { if (Math.random() < 0.08) PART.push({ x: cam.x + Math.random() * W, y: cam.y + Math.random() * H, vx: rnd(-0.1, 0.1), vy: rnd(-0.1, 0.1), life: 200, c: 'rgba(200,190,170,0.3)', s: 1, sway: Math.random() * 6 }); };
  return s;
};
// ---------------------------------------------------------------- Ren, the bell ringer
// He rings his bell to send low waves along the floor both ways. Jump the wave and land beside him before the next ring.
function makeRen() { return { kind: 'renb', name: 'REN', title: 'REN, KEEPER OF THE BELL TOWER', x: 0, y: -560, vx: 0, vy: 0, hw: 7, hh: 31, face: -1, hp: 8, max: 8, st: 'wait', t: 0, inv: 0, anim: 0, beaten: false, gone: false, guardT: 0, onGround: false, ground: null, drop: 0, rings: 0 }; }
BOSS.renb = {
  enter(b) { b.x = S.arenaX + W - 60; b.y = -560; b.st = 'idle'; b.t = 70; b.face = -1; },
  box: b => [b.x - 8, b.y - 31, 16, 31],
  vuln: b => b.st !== 'ring',
  hit(b) { return b.st === 'ring' ? blockFx(b) : bossDamage(b, 1, '#e0c070'); },
  hurt(b) { b.st = 'stagger'; b.t = 22; b.vx = (b.x < P.x ? -1 : 1) * 2.4; },
  update(b) {
    bossTick(b);
    const ph2 = b.hp <= 4, toP = Math.sign(P.x - b.x) || 1, dx = Math.abs(P.x - b.x), L = S.arenaX + 14, Rr = S.arenaX + W - 14;
    switch (b.st) {
      case 'idle': b.vx = 0; b.face = toP; if (--b.t <= 0) { b.st = dx > 150 ? 'step' : 'ring'; b.t = b.st === 'ring' ? Math.round(34 * TF()) : 50; b.rings = ph2 ? 2 : 1; } break;
      case 'step': b.face = toP; b.vx = toP * 1.1; if (--b.t <= 0 || dx < 110) { b.vx = 0; b.st = 'ring'; b.t = Math.round(34 * TF()); b.rings = ph2 ? 2 : 1; } break;
      case 'ring':
        b.vx = 0;
        if (--b.t <= 0) {
          sfx('gong'); G.shake = 4;
          for (const d of [-1, 1]) S.rwaves.push({ x: b.x + d * 12, y: -560, dir: d, sp: ph2 ? 3.8 : 3.3, life: 200 });
          if (--b.rings > 0) { b.t = Math.round(30 * TF()); } else { b.st = 'after'; b.t = ph2 ? 60 : 80; }
        }
        break;
      case 'after': b.vx = 0; b.face = toP; if (--b.t <= 0) { b.st = 'idle'; b.t = 10; } break;
      case 'stagger': b.vx *= 0.88; if (--b.t <= 0) { b.st = 'ring'; b.t = Math.round(40 * TF()); b.rings = 1; } break;
      case 'defeat': b.vx = 0; if (--b.t <= 0) bossGone(b, 'rgba(230,210,150,0.6)'); break;
    }
    moveBody(b, 0.42, 8);
    b.x = clamp(b.x, L, Rr);
    if (!P.dead && (b.st === 'step' || b.st === 'idle') && overlap([b.x - 6, b.y - 30, 12, 30], pbox())) hurtPlayer(b.x);
  },
  draw(b) {
    if (b.st === 'wait' || b.gone || (b.st === 'defeat' && (b.t >> 2) % 2)) return;
    const f = b.st === 'ring' ? 'ring' : b.st === 'stagger' || b.st === 'defeat' ? 'stagger' : b.st === 'step' ? ((b.anim >> 3) % 2 ? 'step' : 'idle') : 'idle';
    spr('renb', f, b.x, b.y, b.face, { flash: b.inv > 10 ? 0.7 : 0 });
    if (b.st === 'ring') { const r = 10 + ((G.t * 2) % 20); ctx.strokeStyle = 'rgba(255,220,130,' + (1 - r / 30) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(b.x + b.face * 14, b.y - 24, r, 0, 6.28); ctx.stroke(); }
    if (b.st === 'after' && (G.t >> 3) % 2) text('!', b.x, b.y - 44, '#ffd34a', 9, 'center');
  },
};

// ---------------------------------------------------------------- board 6: Sky Shrine
// Exposed frost ledges over the drop. Cut the three storm conduits to open the altar gate; Akane returns above it.
BUILD[6] = function () {
  const s = mkBoard({ id: 6, bg: 'bg6', name: 'SKY SHRINE', w: 3000, camTop: -900, arenaX: 2480, arenaY: -530, arenaCamY: -810, killY: 320, exit: 2940,
    card: ['SCALE THE FROSTED LEDGES AND CUT THE THREE STORM', 'CONDUITS THAT POWER THE ALTAR GATE.'], color: '#ffc8e0', cardArt: ['akane', 'float', 0.9],
    clearTxt: ['THE SKY SHRINE FALLS QUIET', 'ONLY THE STORM ALTAR REMAINS'], makeBoss: () => { const b = makeAkane(7); b.title = 'AKANE RETURNS'; return b; } });
  const { sol, plat } = kit(s, 'snow');
  sol(-40, 220, 520, 220);
  for (const q of [[540, 140], [690, 50], [850, -30]]) plat(q[0], q[1], 96, 'frost');
  sol(990, -80, 300, 520);
  for (const q of [[1340, -170], [1490, -250]]) plat(q[0], q[1], 96, 'frost');
  sol(1640, -330, 320, 770);
  for (const q of [[2010, -420], [2160, -500]]) plat(q[0], q[1], 96, 'frost');
  sol(2300, -580, 700, 1020);
  plat(1100, -190, 96, 'frost'); s.items.push({ type: 'ivory', x: 1148, y: -206 });
  s.gate = sol(2420, -720, 30, 140, 'gate'); s.gate.y1 = -860;
  sol(2420, -1200, 30, 480, 'snow');
  plat(2680, -690, 96, 'frost'); plat(2776, -690, 96, 'frost');   // the split level
  const cut = w => {
    addScore(500, w.x, w.y - 50); FX.push({ x: w.x, y: w.y - 60, txt: 'CONDUIT CUT', life: 80, c: '#e0c8ff' });
    const n = s.switches.filter(v => v.on).length;
    if (n === 3) { s.gateOpen = true; G.banner = { txt: 'ALL THREE CONDUITS CUT. THE ALTAR GATE OPENS', t: 170 }; sfx('gong'); }
  };
  addSwitch(s, 'conduit', 1250, -80, cut); addSwitch(s, 'conduit', 1900, -330, cut); addSwitch(s, 'conduit', 2370, -580, cut);
  const st = (x, y, w, per, ph) => s.strikes.push({ x, y, w, per, ph, st: 'off' });
  st(1060, -80, 60, 220, 0); st(1720, -330, 60, 200, 90); st(2320, -580, 50, 240, 150);
  s.items.push({ type: 'scroll', x: 300, y: 204 }, { type: 'rice', x: 1150, y: -96 }, { type: 'scroll', x: 1800, y: -346 }, { type: 'rice', x: 2330, y: -596 });
  s.placed.push(['guard', 300, 220, 100, 460], ['pilgrim', 1200, -80], ['guard', 1100, -80, 1000, 1240], ['guard', 1800, -330, 1660, 1880], ['pilgrim', 1940, -330]);
  s.zones = [{ x0: 100, x1: 460, y: 220 }, { x0: 1000, x1: 1280, y: -80 }, { x0: 1660, x1: 1950, y: -330 }];
  s.cps.push({ x: 140, y: 220 }, { x: 1030, y: -80 }, { x: 1680, y: -330 }, { x: 2330, y: -580 });
  s.akaneSpots = [{ x: 2740, y: -690, fy: -690 }, { x: 2840, y: -690, fy: -690 }, { x: 2790, y: -770, fy: -690 }, { x: 2700, y: -760, fy: -690 }];
  s.hints.push({ x0: 1150, x1: 1290, y0: -160, y1: -60, txt: 'CUT THE STORM CONDUIT WITH THE SWORD OR A SEAL', need: () => !s.switches[0].on });
  s.hints.push({ x0: 2300, x1: 2420, y0: -660, y1: -560, txt: 'CUT ALL THREE CONDUITS TO OPEN THE GATE', need: () => !s.gateOpen });
  s.hints.push({ x0: 2490, x1: 2680, y0: -640, y1: -560, txt: 'JUMP AND THROW A SEAL TO BREAK HER CAST, THEN CLIMB UP', need: () => S.locked });
  s.onBeaten = () => { G.banner = { txt: 'AKANE FLEES INTO THE STORM. CLIMB ON', t: 200 }; };
  s.drawBg = () => { R(0, 0, W, H, 'rgba(30,10,30,0.18)'); };
  s.ambient = () => { if (Math.random() < 0.5) PART.push({ x: cam.x + Math.random() * (W + 80) - 40, y: cam.y - 4, vx: rnd(-0.6, -0.1), vy: rnd(0.4, 1.0), life: 400, c: 'rgba(250,250,255,0.75)', s: Math.random() < 0.3 ? 2 : 1, sway: Math.random() * 6 }); };
  return s;
};

// ---------------------------------------------------------------- board 7: Storm Altar
BUILD[7] = function () {
  const s = mkBoard({ id: 7, bg: 'bg7', name: 'STORM ALTAR', w: 1700, camTop: -60, arenaX: 1180, arenaY: 260, arenaCamY: -10,
    card: ['HANA IS HELD BEHIND THE STORM BARRIER.', 'BREAK ARASHI, AND WHATEVER HE BECOMES.'], color: '#c8a0ff', cardArt: ['arashi', 'idle', 0.9], makeBoss: makeArashi });
  const { sol, plat } = kit(s, 'altarstone');
  sol(-40, 220, 1760, 220);
  plat(380, 150, 112, 'altar'); plat(560, 80, 112, 'altar'); plat(860, 150, 112, 'altar');
  plat(1236, 150, 112, 'altar'); plat(1356, 60, 112, 'altar'); plat(1476, 150, 112, 'altar');
  s.barrier = sol(1626, -200, 14, 420, 'barrier');
  s.barrierGone = 0;
  const st = (x, y, w, per, ph) => s.strikes.push({ x, y, w, per, ph, st: 'off' });
  st(300, 220, 60, 200, 0); st(700, 220, 70, 200, 100); st(1000, 220, 60, 180, 50); st(590, 80, 60, 220, 160);
  s.items.push({ type: 'rice', x: 616, y: 64 }, { type: 'scroll', x: 900, y: 134 }, { type: 'crest', x: 1100, y: 204 });
  s.placed.push(['guard', 500, 220, 300, 760], ['pilgrim', 420, 150], ['guard', 960, 220, 800, 1120], ['pilgrim', 900, 150]);
  s.zones = [{ x0: 120, x1: 1120, y: 220 }];
  s.cps.push({ x: 140, y: 220 }, { x: 1110, y: 220 });
  s.altar = { x: 1648, y: 220 };
  s.abolts = [];
  s.onRespawn = () => { s.abolts = []; s.noHurt = false; s.sweep = null; s.breath = null; };
  s.tick = () => {
    for (const z of s.abolts) {
      z.t--;
      if (z.t === 16) { crack(); G.shake = 5; z.seed = Math.random() * 100; }
      if (z.t < 16 && z.t > 0 && !P.dead && overlap([z.x, z.y - 60, z.w, 60], pbox())) hurtPlayer(z.x + z.w / 2);
    }
    s.abolts = s.abolts.filter(z => z.t > 0);
    if (s.barrierGone) s.barrierGone++;
  };
  s.front = () => {
    for (const z of s.abolts) {
      if (z.t > 16) { const a = 0.3 + 0.3 * Math.sin(G.t * 0.6); ctx.fillStyle = 'rgba(200,150,255,' + a + ')'; ctx.fillRect(z.x, z.y - 3, z.w, 4); if ((G.t >> 3) % 2) text('!', z.x + z.w / 2, z.y - 22, '#e0c8ff', 9, 'center'); }
      else drawStrike({ x: z.x, y: z.y, w: z.w, st: 'bolt', seed: z.seed });
    }
    // Hana behind the barrier
    const hx = 1648;
    if (onScreen(hx, 200, 60)) spr('hanaw', S.boss.beaten || S.barrierGone ? 'reach' : 'scared', hx, 220, -1, { s: 0.5 });
  };
  s.drawBg = () => { R(0, 0, W, H, 'rgba(12,4,20,0.25)'); if ((G.t % 200) < 5) R(0, 0, W, H, 'rgba(220,190,255,0.12)'); };
  s.ambient = () => { if (Math.random() < 0.3) PART.push({ x: cam.x + Math.random() * (W + 60) - 30, y: cam.y + H + 4, vx: rnd(-0.3, 0.3), vy: -rnd(0.4, 1.1), life: 300, c: Math.random() < 0.5 ? '#b080ff' : '#e0c8ff', s: 1, sway: Math.random() * 6 }); };
  return s;
};
// ---------------------------------------------------------------- Lord Arashi, then the storm dragon
// Human: he lowers his blade before a thrust (jump past, strike the recovery), or raises it to call lightning on
// the stone under you (leave the marked stone). At zero he kneels and changes; nobody can be hurt while he does.
// Dragon: it coils, then sweeps through the middle (be on the floor or the high altar); its throat glows, then it
// breathes along your level (change level). After breathing it lowers its head: hit the glowing throat.
function makeArashi() { return { kind: 'arashi', name: 'ARASHI', title: 'LORD ARASHI', x: 0, y: 220, vx: 0, vy: 0, hw: 10, hh: 44, face: -1, hp: 10, max: 10, st: 'wait', t: 0, inv: 0, anim: 0, beaten: false, gone: false, guardT: 0, onGround: false, ground: null, drop: 2, form: 'human', score: 8000, home: 0, by: 200, lane: 0 }; }
const DLANES = [[158, 222], [96, 152], [6, 62]]; // floor, low altars, high altar
function laneOfY(y) { return y > 180 ? 0 : y > 100 ? 1 : 2; }
BOSS.arashi = {
  enter(b) {
    b.x = S.arenaX + W - 70; b.y = 220; b.st = 'intro'; b.t = 70; b.face = -1; b.home = S.arenaX + W - 80;
    if (S.dragonReached) { // a fall to the dragon brings you back to the dragon, not to Arashi
      Object.assign(b, { form: 'dragon', name: 'STORM DRAGON', title: 'THE STORM DRAGON', hp: 12, max: 12, score: 15000, st: 'hover', t: 80, x: b.home, by: 210, y: 210 });
    }
  },
  box(b) {
    if (b.form === 'human') return [b.x - 10, b.y - 44, 20, 44];
    if (b.st === 'low') return [b.x - 46, b.y - 36, 40, 34]; // the glowing throat
    return [b.x - 40, b.y - 110, 80, 100];
  },
  vuln: b => b.form === 'human' ? b.st === 'recover' || b.st === 'spent' : b.st === 'low',
  hit(b, src) {
    if (b.st === 'kneel' || b.st === 'change' || b.st === 'rise') return 'none';
    if (!BOSS.arashi.vuln(b)) return blockFx(b);
    return bossDamage(b, 1, b.form === 'human' ? '#b070ff' : '#ffd070');
  },
  hurt(b) { if (b.form === 'human') { b.vx = (b.x < P.x ? -1 : 1) * 1.5; } },
  update(b) { (b.form === 'human' ? arashiHuman : arashiDragon)(b); },
  draw(b) {
    if (b.st === 'wait' || b.gone) return;
    if (b.form === 'human') {
      if (b.st === 'change') { drawChange(b); return; }
      const f = b.st === 'dash' || b.st === 'recover' ? 'thrust' : b.st === 'raise' || b.st === 'mark' || b.st === 'spent' ? 'charge' : b.st === 'kneel' || b.st === 'defeat' ? 'kneel' : 'idle';
      spr('arashi', f, b.x, b.y, b.face, { s: 0.55, flash: b.inv > 10 ? 0.7 : 0, alpha: b.st === 'spent' ? 0.85 : 1 });
      if (b.st === 'lower') { const gx = b.x + b.face * 34, gy = b.y - 10; if ((G.t >> 2) % 2) { R(gx - 4, gy, 9, 1, '#fff'); R(gx, gy - 4, 1, 9, '#fff'); } }
      if (b.st === 'kneel') for (let i = 0; i < 4; i++) { ctx.strokeStyle = 'rgba(190,120,255,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(b.x + rnd(-10, 10), b.y - rnd(5, 30)); ctx.lineTo(b.x + rnd(-14, 14), b.y - rnd(5, 30)); ctx.stroke(); }
      if ((b.st === 'recover' || b.st === 'spent') && (G.t >> 3) % 2) text('!', b.x, b.y - 58, '#ffd34a', 9, 'center');
      return;
    }
    drawDragon(b);
  },
};
function arashiHuman(b) {
  bossTick(b);
  const toP = Math.sign(P.x - b.x) || 1, dx = Math.abs(P.x - b.x), L = S.arenaX + 16, Rr = S.arenaX + W - 50, ph2 = b.hp <= 5;
  switch (b.st) {
    case 'intro': b.vx = -0.8; if (--b.t <= 0) { b.vx = 0; b.st = 'idle'; b.t = 30; } break;
    case 'idle':
      b.vx = 0; b.face = toP;
      if (--b.t <= 0 && !P.dead) {
        const onAltar = P.y < 200;
        if (onAltar || Math.random() < 0.4) { b.st = 'raise'; b.t = Math.round(30 * TF()); }
        else if (dx > 190) b.st = 'walk';
        else { b.st = 'lower'; b.t = Math.round((ph2 ? 30 : 40) * TF()); }
      }
      break;
    case 'walk': b.face = toP; b.vx = toP * 1.4; if (dx < 160 || b.x <= L || b.x >= Rr) { b.vx = 0; b.st = 'lower'; b.t = Math.round(40 * TF()); } break;
    case 'lower': b.vx = 0; if (--b.t <= 0) { b.st = 'dash'; b.t = 26; b.vx = b.face * (ph2 ? 7.2 : 6.4); sfx('slash'); } break;
    case 'dash': if (G.t % 2 === 0) PART.push({ x: b.x - b.face * 12, y: b.y - rnd(4, 30), vx: -b.face, vy: 0, life: 12, c: 'rgba(180,120,255,0.6)', s: 2 }); if (--b.t <= 0 || b.x <= L + 1 || b.x >= Rr - 1) { b.vx = 0; b.st = 'recover'; b.t = ph2 ? 44 : 56; } break;
    case 'recover': b.vx = 0; if (--b.t <= 0) { b.st = 'idle'; b.t = 20; b.face = toP; } break;
    case 'raise':
      b.vx = 0; b.face = toP;
      if (--b.t <= 0) {
        const g = P.ground, onPlat = P.onGround && g && g.k === 'altar';
        const z = onPlat ? { x: g.x, y: g.y, w: g.w } : { x: P.x - 38, y: 220, w: 76 };
        z.t = Math.round(60 * TF()) + 16; S.abolts.push(z);
        if (ph2) { const o = { x: clamp(P.x + (Math.random() < 0.5 ? -110 : 110), S.arenaX + 10, S.arenaX + W - 90), y: 220, w: 70, t: z.t + 20 }; S.abolts.push(o); }
        b.st = 'mark'; b.t = z.t; sfx('boss');
      }
      break;
    case 'mark': if (--b.t <= 0) { b.st = 'spent'; b.t = ph2 ? 34 : 44; } break;
    case 'spent': if (--b.t <= 0) { b.st = 'idle'; b.t = 18; } break;
    case 'defeat': // at zero he kneels; purple fissures spread through his armour
      b.st = 'kneel'; b.t = 90; S.noHurt = true; S.abolts = []; B = B.filter(c => c.own === 'p'); G.banner = { txt: 'THE STORM ANSWERS ARASHI', t: 160 }; break;
    case 'kneel': b.vx = 0; G.shake = Math.max(G.shake, 1); if (--b.t <= 0) { b.st = 'change'; b.t = 230; sfx('thunder'); stormGrowl(); } break;
    case 'change':
      G.shake = Math.max(G.shake, 3);
      if (b.t % 22 === 0) { crack(); BOLT.push({ x: S.arenaX + rnd(20, W - 20), y0: cam.y - 4, y1: 220, life: 12, seed: Math.random() * 100 }); }
      if (--b.t <= 0) {
        Object.assign(b, { form: 'dragon', name: 'STORM DRAGON', hp: 12, max: 12, score: 15000, st: 'hover', t: 60, x: b.home, by: 210, y: 210, vx: 0, vy: 0 });
        S.noHurt = false; S.dragonReached = true; G.flash = 20; G.banner = { txt: 'ARASHI BECOMES THE STORM DRAGON', t: 150 }; playMusic('boss');
      }
      return;
  }
  if (b.st !== 'kneel') { moveBody(b, 0.42, 8); b.x = clamp(b.x, L, Rr); }
  if (!P.dead && (b.st === 'walk' || b.st === 'idle' || b.st === 'dash' || b.st === 'intro') && overlap([b.x - 9, b.y - 42, 18, 42], pbox())) hurtPlayer(b.x);
  if (!P.dead && b.st === 'dash' && overlap(b.face > 0 ? [b.x, b.y - 26, 48, 8] : [b.x - 48, b.y - 26, 48, 8], pbox())) hurtPlayer(b.x);
}
function drawChange(b) { // the transformation, with nobody able to land a blow
  const k = 1 - b.t / 230, stage = k < 0.25 ? 't0' : k < 0.5 ? 't1' : k < 0.75 ? 't2' : 't3';
  const sc = [0.42, 0.5, 0.56, 0.6][['t0', 't1', 't2', 't3'].indexOf(stage)];
  ctx.fillStyle = 'rgba(160,90,255,' + (0.15 + 0.1 * Math.sin(G.t * 0.3)) + ')'; ctx.beginPath(); ctx.arc(b.x, b.y - 50, 70 + k * 30, 0, 6.28); ctx.fill();
  spr('trans', 'sparks', b.x - 30, b.y, -1, { s: 0.45, alpha: 0.6 + 0.4 * Math.sin(G.t * 0.4) });
  spr('trans', stage, b.x, b.y, -1, { s: sc });
  spr('trans', 'bolt', b.x + 30 * Math.sin(G.t * 0.2), b.y, -1, { s: 0.4, alpha: (G.t >> 2) % 2 ? 0.9 : 0.3 });
}
function arashiDragon(b) {
  bossTick(b);
  const ph2 = b.hp <= 6, L = S.arenaX;
  const toward = (y, k) => { b.by += (y - b.by) * (k || 0.08); };
  switch (b.st) {
    case 'hover': b.x += (b.home - b.x) * 0.08; toward(210); if (--b.t <= 0 && !P.dead) { if (!b.swept && Math.random() < 0.5) { b.swept = true; b.st = 'coil'; b.t = Math.round((ph2 ? 40 : 52) * TF()); } else { b.swept = false; b.st = 'glow'; b.t = Math.round((ph2 ? 42 : 54) * TF()); b.lane = laneOfY(P.y); b.breaths = ph2 && Math.random() < 0.5 ? 2 : 1; } } break;
    case 'coil': toward(200); b.x = b.home + Math.sin(G.t * 0.8) * 2; if (--b.t <= 0) { b.st = 'sweep'; b.vx = -9; sfx('dart'); sfx('fire'); } break;
    case 'sweep': // the body crosses the middle of the arena
      b.x += b.vx; if (b.x < L - 90) { b.st = 'return'; b.x = L + W + 90; }
      if (!P.dead && overlap([b.x - 62, 96, 124, 84], pbox())) hurtPlayer(b.x);
      break;
    case 'return': b.x += (b.home - b.x) * 0.1; if (Math.abs(b.x - b.home) < 4) { b.st = 'hover'; b.t = ph2 ? 20 : 34; } break;
    case 'glow': { // the throat lights; rise or sink so the breath runs along the marked level
      const ln = DLANES[b.lane]; toward((ln[0] + ln[1]) / 2 + 79, 0.12); b.x += (b.home - b.x) * 0.1;
      if (--b.t <= 0) { b.st = 'breath'; b.t = 40; sfx('thunder'); }
      break;
    }
    case 'breath': {
      const ln = DLANES[b.lane];
      if (!P.dead && overlap([L, ln[0], b.x - 48 - L, ln[1] - ln[0]], pbox())) hurtPlayer(b.x - 60);
      if (--b.t <= 0) { if (--b.breaths > 0) { b.st = 'glow'; b.t = Math.round(30 * TF()); b.lane = laneOfY(P.y) !== b.lane ? laneOfY(P.y) : (b.lane + 1) % 3; } else { b.st = 'low'; b.t = ph2 ? 74 : 90; } }
      break;
    }
    case 'low': toward(224, 0.2); b.x += (b.home - 10 - b.x) * 0.1; if (--b.t <= 0) { b.st = 'hover'; b.t = ph2 ? 18 : 30; } break;
    case 'defeat': // the dragon falls, the seals go dark and the barrier breaks
      toward(228, 0.05);
      if (b.t === 119) { G.banner = { txt: 'THE DRAGON FALLS. THE STORM SEALS GO DARK', t: 200 }; S.noHurt = true; E.forEach(e => e.dead = true); B = []; }
      if (b.t === 60) { S.barrierGone = 1; sfx('gong'); G.flash = 20; burst(1633, 120, '#c8a0ff', 40); }
      if (--b.t <= 0) { b.gone = true; b.beaten = true; S.locked = false; G.state = 'clear'; G.timer = 200; G.clearTxt = ['HANA IS FREE', 'THE STORM BREAKS OVER THE MOUNTAIN']; }
      return;
  }
  b.y = b.by;
  if (!P.dead && (b.st === 'hover' || b.st === 'coil' || b.st === 'glow') && overlap([b.x - 24, b.y - 100, 48, 70], pbox())) hurtPlayer(b.x);
}
function drawDragon(b) {
  const s = 0.55, a = b.st === 'defeat' ? Math.max(0.15, b.t / 120) : 1, fl = b.inv > 10 ? 0.7 : 0;
  if (b.st === 'sweep' || b.st === 'return') { spr('dragon', 'coil', b.x, 186, -1, { s: 0.48, alpha: 0.95 }); if (b.st === 'sweep') { ctx.fillStyle = 'rgba(190,140,255,0.15)'; ctx.fillRect(b.x, 96, 140, 84); } return; }
  if (b.st === 'coil') { // a tight coil before the sweep: the middle band is marked
    if ((G.t >> 2) % 2) { ctx.fillStyle = 'rgba(190,140,255,0.12)'; ctx.fillRect(S.arenaX, 96, W, 84); }
    spr('dragon', 'coil', b.x, b.y - 10, -1, { s: 0.5, flash: fl });
    return;
  }
  if (b.st === 'glow' || b.st === 'breath') {
    const ln = DLANES[b.lane], mx = b.x - 48, my = b.y - 79;
    if (b.st === 'glow' && (G.t >> 2) % 2) { ctx.fillStyle = 'rgba(255,200,120,0.12)'; ctx.fillRect(S.arenaX, ln[0], mx - S.arenaX, ln[1] - ln[0]); }
    spr('dragon', 'breath', b.x, b.y, -1, { s, flash: fl });
    if (b.st === 'glow') { ctx.fillStyle = 'rgba(255,210,120,' + (0.4 + 0.3 * Math.sin(G.t * 0.5)) + ')'; ctx.beginPath(); ctx.arc(mx + 6, my + 6, 7 + (G.t % 6), 0, 6.28); ctx.fill(); }
    else {
      ctx.fillStyle = 'rgba(190,140,255,0.45)'; ctx.fillRect(S.arenaX, ln[0] + 4, mx - S.arenaX, ln[1] - ln[0] - 8);
      ctx.fillStyle = 'rgba(255,240,210,0.8)'; ctx.fillRect(S.arenaX, (ln[0] + ln[1]) / 2 - 3, mx - S.arenaX, 6);
      for (let i = 0; i < 6; i++) { const bx = S.arenaX + ((G.t * 9 + i * 80) % (mx - S.arenaX)); R(bx, rnd(ln[0] + 4, ln[1] - 4), 8, 1, '#fff'); }
    }
    return;
  }
  if (b.st === 'low' || b.st === 'defeat') {
    spr('dragon', b.st === 'defeat' ? 'collapse' : 'coil', b.x, b.y, -1, { s, alpha: a, flash: fl });
    if (b.st === 'low') { ctx.fillStyle = 'rgba(255,200,90,' + (0.45 + 0.25 * Math.sin(G.t * 0.4)) + ')'; ctx.beginPath(); ctx.arc(b.x - 26, b.y - 18, 9, 0, 6.28); ctx.fill(); if ((G.t >> 3) % 2) text('!', b.x - 26, b.y - 50, '#ffd34a', 9, 'center'); }
    return;
  }
  spr('dragon', 'hover', b.x, b.y + Math.sin(G.t * 0.06) * 3, -1, { s, flash: fl });
}

// ---------------------------------------------------------------- the dragon scroll: a 5-second storm
// Lightning strikes every enemy on screen, again and again, for five seconds, and burns their charms out of the air.
// Bosses are not hurt by it.
function startStorm(x, y) {
  G.storm = 300; G.stormHits = 0; G.flash = 22; G.shake = 8; G.sflash = 8;
  FX.push({ x, y: y - 14, txt: 'DRAGON SCROLL', life: 90, c: '#bfe4ff' });
  burst(x, y, '#bfe4ff', 18); crack(); stormWhistle();
}
function updateStorm() {
  if (G.sflash > 0) G.sflash--;
  if (!G.storm) return;
  G.storm--;
  let burned = false;
  for (const b of B) if (b.own === 'e' && onScreen(b.x, b.y, 12)) { b.life = 0; burned = true; sparks(b.x, b.y); }
  if (burned) B = B.filter(b => b.life > 0);
  if (G.storm % 9 === 0) {
    const tg = E.filter(e => !e.dead && onScreen(e.x, e.y - 15, 12));
    const seed = Math.random() * 100;
    if (tg.length) {
      const e = tg[Math.floor(Math.random() * tg.length)];
      e.hp = 1; e.flash = 0;
      if (hitEnemy(e)) G.stormHits++;
      BOLT.push({ x: e.x, y0: cam.y - 4, y1: e.y - 10, life: 14, seed }); burst(e.x, e.y - 14, '#e8f6ff', 10);
    } else BOLT.push({ x: cam.x + rnd(20, W - 20), y0: cam.y - 4, y1: cam.y + rnd(150, 250), life: 12, seed });
    G.sflash = 5; if (G.storm % 27 === 0) crack();
  }
  if (G.storm === 0 && G.stormHits > 1) { addScore(500 * G.stormHits, P.x, P.y - 50); }
}
function drawStorm() {
  if (G.storm > 0) {
    const k = Math.min(1, G.storm / 30, (300 - G.storm) / 12);
    R(0, 0, W, H, 'rgba(14,22,60,' + (0.38 * k) + ')');
    ctx.save(); ctx.translate(Math.round(-cam.x), Math.round(-cam.y)); drawBolts(); ctx.restore();
  }
  if (G.sflash > 0) R(0, 0, W, H, 'rgba(220,235,255,' + (G.sflash * 0.035) + ')');
}
// An original synthesised whistle: two voices a semitone apart gliding up and down with a fast vibrato,
// over wind and a low growl. It lasts as long as the storm.
function stormWhistle() {
  if (!AC || G.muted) return;
  const t = AC.currentTime, d = 4.9;
  const out = AC.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.15, t + 0.3); out.gain.setValueAtTime(0.15, t + d - 0.9); out.gain.exponentialRampToValueAtTime(0.0001, t + d); out.connect(sfxGain);
  const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.setValueAtTime(5.5, t); lfo.frequency.linearRampToValueAtTime(8, t + d); lg.gain.value = 22; lfo.connect(lg);
  [[1, 'sine', 0.8], [1.0595, 'triangle', 0.45]].forEach(([r, type, v]) => {
    const o = AC.createOscillator(); o.type = type; const f = o.frequency;
    f.setValueAtTime(480 * r, t); f.exponentialRampToValueAtTime(1500 * r, t + 0.8); f.exponentialRampToValueAtTime(1150 * r, t + 1.7);
    f.exponentialRampToValueAtTime(1620 * r, t + 2.6); f.exponentialRampToValueAtTime(980 * r, t + 3.6); f.exponentialRampToValueAtTime(330 * r, t + d);
    lg.connect(f); const g = AC.createGain(); g.gain.value = v; o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05);
  });
  lfo.start(t); lfo.stop(t + d + 0.05);
  const n = AC.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3; bp.frequency.setValueAtTime(600, t); bp.frequency.exponentialRampToValueAtTime(2200, t + 0.8); bp.frequency.exponentialRampToValueAtTime(500, t + d);
  const ng = AC.createGain(); ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.12, t + 0.5); ng.gain.exponentialRampToValueAtTime(0.0001, t + d);
  n.connect(bp); bp.connect(ng); ng.connect(sfxGain); n.start(t); n.stop(t + d + 0.05);
  stormGrowl(d);
}
function stormGrowl(d) {
  if (!AC || G.muted) return;
  const t = AC.currentTime; d = d || 3.5;
  const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(55, t); o.frequency.exponentialRampToValueAtTime(41, t + d);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(lp); lp.connect(g); g.connect(sfxGain); o.start(t); o.stop(t + d + 0.05);
}

// ---------------------------------------------------------------- Raven Gate: the exchange and the second kidnapping
const IL = { ph: 0, t: 0, x: 60, hx: 30 };
function startInterlude() { G.state = 'interlude'; IL.ph = 0; IL.t = 0; IL.x = 70; IL.hx = 36; playMusic('story'); }
function updateInterlude() {
  IL.t++;
  const adv = IL.t > 50 && anyPress();
  if (IL.ph === 0 || IL.ph === 1) { if (adv || IL.t > 330) { IL.ph++; IL.t = 0; } return; }
  if (IL.ph === 2) { // walk Hana out of the gate
    const go = held.right || IL.t > 150 ? 1.3 : 0;
    IL.x += go; IL.hx += (IL.x - 34 - IL.hx) * 0.08;
    if (IL.x >= 300) { IL.ph = 3; IL.t = 0; sfx('thunder'); stormGrowl(2.5); }
    return;
  }
  if (IL.ph === 3) { if (IL.t === 60) crack(); if (IL.t > 190) { IL.ph = 4; IL.t = 0; } return; }
  if (IL.ph === 4 && (adv || IL.t > 420)) { G.board = 4; startBoard(); }
}
function cutBg(k, tint) {
  const bw = ENV[k].w / 2, bh = ENV[k].h / 2, u = (Math.sin(G.t * 0.003) + 1) / 2;
  R(0, 0, W, H, '#08060c'); env(k, -u * (bw - W), -(bh - H) * 0.5); R(0, 0, W, H, tint);
}
function lines(arr, y, t) { arr.forEach((l, i) => { if (t > i * 24) text(l, W / 2, y + i * 13, i === 0 ? '#ffd34a' : '#f0e6dc', 8, 'center'); }); }
function drawInterlude() {
  const t = IL.t;
  if (IL.ph === 0) {
    cutBg('bg8', 'rgba(6,4,12,0.55)');
    spr('cut', 'handoff', W / 2, 238, 1, { s: 0.95 });
    lines(['RAVEN GATE.', 'YASUKE LAID THE THREE STORM SEALS', 'ON REN\'S LACQUERED TRAY.'], 18, t);
  } else if (IL.ph === 1) {
    cutBg('bg8', 'rgba(6,4,12,0.6)');
    spr('cut', 'cell', W / 2, 238, 1, { s: 0.95 });
    lines(['REN KEPT HIS WORD.', 'HE OPENED HANA\'S CELL.'], 18, t);
  } else if (IL.ph === 2 || IL.ph === 3) {
    cutBg('bg8', 'rgba(6,4,12,0.35)');
    R(0, 236, W, 34, '#0e0a10'); R(0, 236, W, 2, '#3a3040');
    const walking = IL.ph === 2 && (held.right || t > 150);
    if (IL.ph === 2) {
      spr('hanaw', walking ? ['walkA', 'walkB', 'walkC', 'walkB'][(t >> 3) % 4] : 'walkA', IL.hx, 236, 1, { s: 0.5 });
      spr('yasuke', walking ? ((t >> 3) % 2 ? 'runA' : 'runB') : 'idle', IL.x, 236, 1);
      text('WALK HANA OUT OF RAVEN GATE: HOLD RIGHT', W / 2, 20, '#f0e6dc', 8, 'center');
    } else {
      const k = Math.min(1, t / 50), px = IL.hx + 8;
      spr('trans', 'portal', px, 240, 1, { s: 0.42 * k, alpha: t > 150 ? Math.max(0, (190 - t) / 40) : 1 });
      if (t < 60) spr('hanaw', 'scared', IL.hx, 236, 1, { s: 0.5 });
      else if (t < 150) spr('cut', 'kidnap', px, 236, -1, { s: 0.7, alpha: t > 120 ? (150 - t) / 30 : 1 });
      spr('yasuke', t > 60 ? 'recoil' : 'idle', IL.x, 236, -1);
      if (t > 20) text('THE STORM TORE OPEN AT THE FOOTBRIDGE.', W / 2, 20, '#d8c8ff', 8, 'center');
      if (t > 80) text('ARASHI TOOK HANA AGAIN.', W / 2, 34, '#f0e6dc', 8, 'center');
    }
  } else {
    cutBg('bg4', 'rgba(4,4,14,0.55)');
    spr('trans', 'sash', W / 2 + 20, 200, 1, { s: 0.8 });
    lines(['HANA\'S TORN SASH HUNG FROM THE RAIL.', 'THE STORM HAD OPENED A PATH', 'UP THE MOUNTAIN, TO ARASHI\'S ALTAR.'], 22, t);
    if (t > 90 && (G.t >> 5) & 1) text('PRESS JUMP', W / 2, 250, '#aaa', 7, 'center');
  }
}

// ---------------------------------------------------------------- the ending
const EN = { ph: 0, t: 0 };
function startEnding() {
  G.state = 'ending'; EN.ph = 0; EN.t = 0; playMusic('story');
  try { localStorage.setItem('yasuke_trial', '1'); } catch (e) {}
}
function updateEnding() {
  EN.t++;
  if ((EN.t > 60 && anyPress()) || EN.t > [360, 360, 400, 99999][EN.ph]) {
    if (EN.ph === 3) { G.state = 'title'; G.timer = 0; return; }
    EN.ph++; EN.t = 0;
  }
}
function drawEnding() {
  const t = EN.t;
  if (EN.ph === 0) {
    cutBg('bg7', 'rgba(10,4,16,0.55)');
    spr('cut', 'reunion', W / 2, 240, 1, { s: 0.95 });
    lines(['THE STORM SEALS WENT DARK.', 'THE BARRIER BROKE, AND HANA WAS FREE.'], 18, t);
  } else if (EN.ph === 1) {
    cutBg('bg8', 'rgba(255,150,90,0.2)');
    ctx.fillStyle = grad('rgba(255,190,120,0.35)', 'rgba(255,120,80,0)', 0, 160); ctx.fillRect(0, 0, W, 160);
    R(0, 236, W, 34, '#1a1010');
    const x = 60 + t * 0.9;
    spr('hanaw', ['walkA', 'walkB', 'walkC', 'walkB'][(t >> 3) % 4], x + 30, 236, 1, { s: 0.5 });
    spr('yasuke', (t >> 3) % 2 ? 'runA' : 'runB', x, 236, 1);
    lines(['AT DAWN THEY CROSSED THE FOOTBRIDGE', 'TOGETHER.'], 18, t);
  } else if (EN.ph === 2) {
    cutBg('bg3', 'rgba(70,24,10,0.35)');
    ctx.fillStyle = grad('rgba(255,190,120,0.25)', 'rgba(255,150,90,0)', 0, 180); ctx.fillRect(0, 0, W, 180);
    R(0, 228, W, 42, '#2a0e0a'); R(120, 228, 240, 42, '#7a1a16'); R(120, 228, 240, 2, '#d8a040'); R(120, 268, 240, 2, '#d8a040');
    for (const x of [96, 384]) { R(x - 1, 60, 2, 70, '#3a2016'); R(x - 9, 130, 18, 24, '#c8402a'); R(x - 9, 130, 18, 2, '#ffd890'); R(x - 9, 152, 18, 2, '#ffd890'); ctx.fillStyle = 'rgba(255,170,90,' + (0.18 + 0.06 * Math.sin(G.t * 0.1 + x)) + ')'; ctx.beginPath(); ctx.arc(x, 142, 26, 0, 6.28); ctx.fill(); }
    spr('yasuke', 'idle', 214, 228, 1, { s: 0.62 });
    spr('hana', 'idle', 262, 228, -1, { s: 0.62 });
    for (let i = 0; i < 30; i++) { const px = (i * 47 + G.t * 0.5) % W, py = (i * 29 + G.t * (0.6 + (i % 3) * 0.2)) % H; R(px, py, 2, 1, i % 2 ? '#ffb0c8' : '#ffd8e4'); }
    lines(['AND THE WEDDING THAT ARASHI INTERRUPTED', 'WENT ON AT LAST.'], 22, t);
  } else {
    R(0, 0, W, H, '#0c0608');
    text('THE END', W / 2, 40, '#ffd34a', 22, 'center');
    ['ember', 'tide', 'gale'].forEach((k, i) => spr('seals', k, W / 2 - 50 + i * 50, 120, 1, { s: 1, alpha: 0.35 }));
    text('SCORE ' + G.score + '    HI ' + hi, W / 2, 140, '#fff', 9, 'center');
    text(G.trial ? 'YOU BEAT THE STORM TRIAL.' : 'STORM TRIAL UNLOCKED: DENSER FOES, SHORTER WARNINGS.', W / 2, 170, '#d8a8ff', 8, 'center');
    text('ON THE TITLE, HOLD UP AND PRESS JUMP.', W / 2, 184, '#c8b8a8', 8, 'center');
    if (t > 60 && (G.t >> 5) & 1) text('PRESS JUMP FOR THE TITLE', W / 2, 230, '#ddd', 8, 'center');
  }
}
Object.assign(window.__yasuke, { BOSS, hitBoss, IL, EN, nextBoard, updateInterlude, updateEnding, lightningScroll, hurtPlayer });
