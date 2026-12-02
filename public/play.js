// DOORS 3D — Oyun içi mantık: etkileşimler, olaylar, Rush/Ambush, Seek, Eyes, hasar/ölüm, kütüphane şifresi.
'use strict';
(() => {
const $ = G.$, Pl = G.pl, clamp = G.clamp, F = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] };
const YAW = { '+x': -Math.PI / 2, '-x': Math.PI / 2, '-z': 0, '+z': Math.PI };
let msgT = 0;
G.msg = (t, ms) => { const m = $('msg'); m.textContent = t; m.style.opacity = 1; clearTimeout(msgT); msgT = setTimeout(() => m.style.opacity = 0, ms || 3200); };
G.fired = {}; G.notes = [null, null, null, null, null];

// ---------- olaylar (yerel + ağ) ----------
G.applyEv = (R, ev, silent) => {
  const p = R.plan;
  if (ev.k === 'door') { R.st.open = true; R.door.open = true; const s = R.solids.find(q => q.id === 'door'); if (s) s.off = true; if (!silent) { (p.ev === 'iron' ? Snd.S.iron : Snd.S.door)({ x: p.doorX, y: 1.2, z: p.zF }); } G.solidsDirty = true; }
  else if (ev.k === 'power') { R.st.power = true; if (!silent) Snd.S.power(p.cellar ? { x: p.cellar.breaker.x, y: 0, z: p.cellar.breaker.z } : null); }
  else if (ev.k === 'key') R.st.key = true;
  else if (ev.k === 'drawer') { R.st.drawers[ev.id] = true; if (!silent) { const d = p.drawers.find(q => q.id === ev.id); if (d) Snd.S.drawer({ x: d.x, y: .8, z: d.z }); } }
  else if (ev.k === 'book') { R.st.books[ev.o] = ev.sym; G.notes[ev.o] = ev.sym; const m = R.props['b' + ev.o]; if (m) m.visible = false; G.drawNotes(); }
};
G.doEv = ev => {
  ev.n = G.cur; const R = G.room(); if (!R) return;
  let l = G.evlog.get(ev.n); if (!l) G.evlog.set(ev.n, l = []); l.push(ev);
  G.applyEv(R, ev, false); if (G.send) G.send({ t: 'ev', ev });
};
G.remoteEv = ev => {
  let l = G.evlog.get(ev.n); if (!l) G.evlog.set(ev.n, l = []); l.push(ev);
  const R = G.rooms.get(ev.n); if (R) G.applyEv(R, ev, false);
  if (ev.k === 'book') { G.notes[ev.o] = ev.sym; G.drawNotes(); }
};
G.drawNotes = () => {
  const lib = G.rooms.get(Plan.LAST) && G.rooms.get(Plan.LAST).plan.lib; if (!lib) return;
  $('nbS').innerHTML = G.notes.map(s => s == null ? '<span class="q">?</span>' : '<span>' + lib.symbols[s] + '</span>').join('');
};

// ---------- hedef / etkileşim ----------
function itemState(R, it) {
  const st = R.st;
  switch (it.kind) {
    case 'door':
      if (st.open) return null;
      if (it.hotel) return { t: 'Kapı kilitli — asansörü kullan', deny: 1 };
      if (it.iron) return st.power ? { t: 'E: Demir kapıyı aç' } : { t: 'Demir kapı kilitli — mahzendeki şalteri bul', deny: 1 };
      if (it.locked && !st.key) return { t: 'Kilitli — bu odada anahtar var', deny: 1 };
      if (it.keypad) return { t: 'E: Kilidi aç (şifre)' };
      return { t: 'E: Kapıyı aç' };
    case 'closet': return { t: 'E: Dolaba gir' };
    case 'drawer': return st.drawers[it.id] ? null : { t: 'E: Çekmeceyi aç' };
    case 'breaker': return st.power ? null : { t: 'E: Şalteri çek' };
    case 'book': return st.books[it.order] != null ? null : { t: 'E: Parlayan kitabı al' };
    case 'poster': return { t: 'E: Afişe bak' };
    case 'elev': return G.elevCanCall && G.elevCanCall() ? { t: 'E: Asansörü çağır' } : null;
  }
  return null;
}
G.target = () => {
  if (G.hidden) return { exit: 1, t: 'E: Dolaptan çık' };
  const fx = -Math.sin(G.yaw), fz = -Math.cos(G.yaw); let best = null, bs = 1e9;
  for (let k = G.cur - 1; k <= G.cur + 1; k++) {
    const R = G.rooms.get(k); if (!R) continue;
    for (const it of R.inter) {
      if ((it.kind === 'breaker') !== (Pl.lvl === 1)) continue;
      const dx = it.x - Pl.x, dz = it.z - Pl.z, d = Math.hypot(dx, dz); if (d > it.r) continue;
      const dot = d > .3 ? (dx * fx + dz * fz) / d : 1; if (dot < .35 && d > 1) continue;
      const s = itemState(R, it); if (!s) continue; const sc = d * (2 - dot); if (sc < bs) { bs = sc; best = { R, it, t: s.t, deny: s.deny }; }
    }
  }
  return best;
};
G.heal = n => { Pl.hp = Math.min(100, Pl.hp + n); Snd.S.heal(); };
G.use = () => {
  if (Pl.dead) return;
  if (G.hidden) return G.exitCloset();
  const tg = G.target(); if (!tg) return; const { R, it } = tg, p = R.plan, pos = { x: it.x, y: it.y || 1, z: it.z };
  if (tg.deny) { Snd.S.ironLocked(pos); G.msg(tg.t); return; }
  switch (it.kind) {
    case 'door':
      if (it.keypad) return G.openKeypad(R);
      G.doEv({ k: 'door' }); break;
    case 'closet': G.enterCloset(R, it); break;
    case 'drawer': {
      G.doEv({ k: 'drawer', id: it.id });
      if (it.loot === 'key') { G.doEv({ k: 'key' }); Snd.S.key(pos); G.msg('Anahtar buldun!'); }
      else if (it.loot === 'bandage') { G.heal(45); G.msg('Sargı bezi buldun (+can)'); }
      else G.msg('Çekmece boş', 1500);
      break; }
    case 'breaker': Snd.S.lever(pos); G.doEv({ k: 'power' }); G.msg('Şalter açıldı — demir kapı artık açılabilir'); break;
    case 'book': { const b = p.books.find(q => q.id === it.id); Snd.S.paper(pos); G.doEv({ k: 'book', o: it.order, sym: b.sym }); G.msg('Kitabı aldın: ' + p.lib.symbols[b.sym] + '  (' + (G.notes.filter(x => x != null).length) + '/5)'); break; }
    case 'poster': G.showPoster(p.lib); break;
    case 'elev': G.onElev && G.onElev(); break;
  }
};
G.enterCloset = (R, it) => {
  const c = R.plan.closets.find(q => q.id === it.id); if (!c) return;
  G.hidden = { R, x: c.x, z: c.z, yaw: YAW[c.face], face: c.face }; G.yaw = YAW[c.face]; G.pitch = 0; Pl.vx = Pl.vz = 0; Snd.S.closetOpen({ x: c.x, y: 1, z: c.z });
  Pl.x = c.x; Pl.z = c.z;
};
G.exitCloset = () => {
  const h = G.hidden; if (!h) return; const f = F[h.face]; Snd.S.closetClose({ x: h.x, y: 1, z: h.z });
  Pl.x = h.x + f[0] * 1.25; Pl.z = h.z + f[1] * 1.25; G.hidden = null; G.shake = 0;
};

// ---------- afiş / şifre ----------
G.modalOpen = false;
G.closeModal = () => { $('modal').style.display = 'none'; G.modalOpen = false; G.modalKey = null; if (G.mode === 'play') G.lock(); };
G.showPoster = lib => {
  let h = '<h3>ŞİFRE ANAHTARI</h3><p>Her simge bir rakamı gösterir.</p><div class="leg">' + lib.symbols.map((s, i) => '<span>' + s + ' = ' + lib.digits[i] + '</span>').join('') + '</div><p>Parlayan kitaplardaki simgeler sırayla şifreyi verir (1→5).</p><p style="opacity:.6">E / ESC: kapat</p>';
  $('modal').innerHTML = h; $('modal').style.display = 'block'; G.modalOpen = true; G.unlock(); G.modalKey = c => { if (c === 'KeyE' || c === 'Escape' || c === 'Enter') G.closeModal(); };
};
G.openKeypad = R => {
  const lib = R.plan.lib; let buf = '';
  const draw = (err) => { $('modal').innerHTML = '<h3>KİLİT</h3><p>5 haneli şifre</p><div class="lk">' + [0, 1, 2, 3, 4].map(i => '<span>' + (buf[i] || '·') + '</span>').join('') + '</div><p style="color:#a22;min-height:18px">' + (err || '') + '</p><p style="opacity:.6">Rakamlara bas · Enter: dene · Backspace: sil · ESC: kapat</p>'; };
  draw(); $('modal').style.display = 'block'; G.modalOpen = true; G.unlock();
  G.modalKey = (c) => {
    if (c === 'Escape') return G.closeModal();
    if (/^(Digit|Numpad)\d$/.test(c)) { if (buf.length < 5) { buf += c.slice(-1); Snd.S.click(); draw(); } }
    else if (c === 'Backspace') { buf = buf.slice(0, -1); draw(); }
    else if (c === 'Enter' && buf.length === 5) {
      if (buf === lib.code) { Snd.S.unlock(); G.closeModal(); G.doEv({ k: 'door' }); setTimeout(() => G.send && G.send({ t: 'reach', n: Plan.LAST + 1 }), 1600); G.msg('Kilit açıldı!'); }
      else { buf = ''; Snd.S.wrong(); draw('Yanlış şifre'); }
    }
  };
};

// ---------- hasar / ölüm ----------
G.damage = (n, cause) => {
  if (Pl.dead || G.state === 'wait') return; Pl.hp -= n; G.dmgFlash = 1; Snd.S.hurt(); G.shake = Math.max(G.shake, .6);
  if (Pl.hp <= 0) G.die(cause);
};
G.die = cause => {
  if (Pl.dead) return; Pl.dead = true; Pl.hp = 0; G.hidden = null; delete G.fired['s' + G.cur]; Snd.S.death(); if (G.send) G.send({ t: 'dead' });
  $('deadTxt').textContent = cause || ''; $('deadov').style.display = 'flex'; G.endEntities();
  setTimeout(() => {
    const R = G.room(), sp = R ? R.plan.spawn : { x: 0, z: -2 };
    Pl.x = sp.x; Pl.z = sp.z; Pl.vx = Pl.vz = 0; Pl.lvl = 0; Pl.y = 0; Pl.hp = 100; Pl.st = 100; Pl.dead = false; $('deadov').style.display = 'none'; G.yaw = Math.PI * 0 + (R && R.n === 0 ? Math.PI : 0); G.pitch = 0;
    if (G.mode === 'play') G.msg('Odanın başında dirildin', 2200);
  }, 4200);
};

// ---------- yaratıklar ----------
let ent = null, pend = null, seek = null, eyesLvl = 0, eyesMsg = false, stepT = 0, warnTxt = 0;
G.flicker = false;
G.endEntities = () => {
  if (ent) { G.scene.remove(ent.model.group); Snd.voiceStop(ent.v); ent = null; }
  if (seek) { G.scene.remove(seek.m.group); seek = null; G.freeRun = false; if (G.mode === 'play') Snd.setMusicMode('game'); }
  pend = null; G.flicker = false; Snd.eyesSet(0, false);
};
G.armRoom = n => {
  if (G.fired[n]) return; const e = Plan.evOf(n); if (e !== 'rush' && e !== 'ambush') return;
  G.fired[n] = true; pend = { n, kind: e, t: 3 + Math.random() * 3.5 };
};
function startEnt(kind) {
  const model = Ents.mkRush(kind); model.group.position.set(0, 1.6, Pl.z + 70); G.scene.add(model.group);
  ent = { kind, model, phase: 'warn', t: 0, dur: kind === 'ambush' ? 6.5 : 5.2, z: Pl.z + 70, v: Snd.voiceStart(kind), passes: kind === 'ambush' ? 2 + (Math.random() * 3 | 0) : 1, done: 0, dir: -1, zA: Pl.z + 70, zB: Pl.z - 80, gap: 0 };
  G.flicker = true; G.msg(kind === 'ambush' ? 'Işıklar titriyor… Ambush geliyor — dolaba gir!' : 'Işıklar titriyor… Rush geliyor — dolaba gir!', 4500);
}
function updEnt(dt) {
  const e = ent; e.t += dt; const pos = { x: 0, y: 1.6, z: e.z };
  if (e.phase === 'warn') {
    const p = Math.min(1, e.t / e.dur); Snd.voiceSet(e.v, 'warn', p, { x: Pl.x, y: 1.6, z: Pl.z + 70 - 50 * p });
    if (e.t >= e.dur) { e.phase = 'pass'; e.z = e.zA; e.dir = -1; e.prev = e.z; G.flicker = true; }
  } else if (e.phase === 'pass') {
    const sp = e.kind === 'ambush' ? 46 : 60; e.prev = e.z; e.z += e.dir * sp * dt; e.model.group.position.set(0, 1.6, e.z);
    const dist = Math.abs(e.z - Pl.z), prox = clamp(1 - dist / 70, 0, 1);
    Snd.voiceSet(e.v, 'pass', prox, { x: 0, y: 1.6, z: e.z }, e.dir * sp * Math.sign(Pl.z - e.z));
    if ((e.prev - Pl.z) * (e.z - Pl.z) <= 0 && !Pl.dead) { if (G.hidden) { G.shake = 1.2; Snd.S.thud({ x: Pl.x, y: 1, z: Pl.z }); } else if (Pl.lvl === 0) G.damage(100, (e.kind === 'ambush' ? 'Ambush' : 'Rush') + ' seni yakaladı — dolaba girmeliydin'); }
    if ((e.dir < 0 && e.z < e.zB) || (e.dir > 0 && e.z > e.zA)) { e.done++; if (e.done >= e.passes) { e.phase = 'end'; e.t = 0; } else { e.phase = 'gap'; e.gap = 1.2; e.t = 0; } }
  } else if (e.phase === 'gap') { e.gap -= dt; Snd.voiceSet(e.v, 'warn', .85, { x: 0, y: 1.6, z: e.z }); if (e.gap <= 0) { e.phase = 'pass'; e.dir = -e.dir; e.prev = e.z; } }
  else if (e.phase === 'end') { G.flicker = false; Snd.voiceStop(e.v); G.scene.remove(e.model.group); ent = null; if (G.hidden) G.msg('Geçti — dolaptan çıkabilirsin', 2500); return; }
  e.model && e.model.update(G.time);
  G.flicker = e.phase !== 'end' && (e.phase === 'warn' ? e.t > e.dur * .35 : true);
}

function updSeek(dt) {
  const R = G.room(); if (!R || R.plan.kind !== 'seek') { if (seek && G.cur !== seek.n) { G.endEntities(); } return; }
  const p = R.plan, pr = Plan.project(p, Pl.x, Pl.z);
  if (!seek && !G.fired['s' + p.n] && !Pl.dead && Pl.z < p.zN - 2.2) {
    G.fired['s' + p.n] = true; const m = Ents.mkSeek(); G.scene.add(m.group); seek = { n: p.n, m, s: 0, t: 0, step: 0, R, v: Snd.voiceStart('ambush') };
    if (!R.st.open) G.doEv({ k: 'door' }); G.freeRun = true; Snd.setMusicMode('chase'); Snd.S.seekRoar({ x: p.entX, y: 1.5, z: p.zN + 10 }); G.msg('SEEK! KOŞ! Sıcak ışıkları takip et, kırmızı çıkmazdan uzak dur!', 5000); G.shake = 1;
    Snd.voiceStop(seek.v); seek.v = null;
  }
  if (!seek) return;
  seek.t += dt;
  for (const k of p.kills) if (Pl.x > k.x0 && Pl.x < k.x1 && Pl.z > k.z0 && Pl.z < k.z1 && !Pl.dead) { seek.s = Math.max(seek.s, pr.s - 1); Snd.S.seekCatch(); G.damage(100, 'Yanlış yola saptın — Seek seni yakaladı'); break; }
  if (!seek) return;
  const wrong = pr.d > 2.8, spd = (5.2 + Math.min(1.4, seek.t * .12)) * (wrong ? 2.6 : 1);
  if (!Pl.dead) seek.s += spd * dt; else seek.s += 0;
  const q = Plan.pathAt(p, seek.s), q2 = Plan.pathAt(p, seek.s + .5); seek.m.group.position.set(q.x, 0, q.z); seek.m.group.rotation.y = Math.atan2(q2.x - q.x, q2.z - q.z); seek.m.update(G.time, 1);
  seek.step -= dt; if (seek.step <= 0) { seek.step = .34; const d = Math.hypot(q.x - Pl.x, q.z - Pl.z); Snd.S.seekStep(clamp(1.2 - d / 40, .15, 1), { x: q.x, y: .2, z: q.z }); }
  if (!Pl.dead && seek.s >= pr.s - .9) { Snd.S.seekCatch(); G.damage(100, 'Seek seni yakaladı'); if (!seek) return; }
  if (Pl.z < p.zF - 1.2 || Pl.dead && seek.t > 1) { if (!Pl.dead) { G.msg('Seek\'ten kurtuldun!', 2500); } G.endEntities(); }
}

function updEyes(dt) {
  const R = G.room(); let lvl = 0, gaze = false;
  if (R && R.eyes && R.plan.ev === 'eyes' && !Pl.dead) {
    const e = R.plan.eyes, cx = Pl.x, cy = Pl.y + 1.6, cz = Pl.z;
    const dx = e.x - cx, dy = e.y - cy, dz = e.z - cz, d = Math.hypot(dx, dy, dz);
    const fx = -Math.sin(G.yaw) * Math.cos(G.pitch), fy = Math.sin(G.pitch), fz = -Math.cos(G.yaw) * Math.cos(G.pitch), dot = (dx * fx + dy * fy + dz * fz) / (d || 1);
    if (d < 22 && !G.hidden && Pl.lvl === 0) { lvl = clamp(1.1 - d / 22, .15, 1); if (dot > .82) gaze = true; }
    if (!eyesMsg && d < 16) { eyesMsg = true; G.msg('EYES! Ona bakma — gözlerini başka yöne çevir!', 4500); }
    if (gaze) { Pl.hp -= 17 * dt; G.dmgFlash = Math.max(G.dmgFlash, .45); G.shake = Math.max(G.shake, .25); if (Pl.hp <= 0) G.die('Eyes\'a baktın'); }
  }
  eyesLvl += (lvl - eyesLvl) * Math.min(1, dt * 4); if (eyesLvl < .02 && !lvl) eyesLvl = 0;
  Snd.eyesSet(eyesLvl, gaze); $('eyesov').style.opacity = gaze ? .8 : 0;
}

// ---------- oda değişimi ----------
G.onRoomChange = (c, up) => {
  if (G.mode !== 'play') return;
  $('plate').textContent = World.pad(Math.min(c + 1, 51));
  if (up) { if (G.send) G.send({ t: 'reach', n: c }); G.armRoom(c); }
  const R = G.rooms.get(c); if (R) { Snd.setRoom(R.plan.D, R.plan.dark, R.plan.kind === 'hotel' ? 'tile' : 'carpet'); }
  if (c === Plan.LAST) $('notebook').style.display = 'block';
  if (c > 0 && up && c % 5 === 0) Pl.hp = Math.min(100, Pl.hp + 10);
};

// ---------- her karede ----------
G.playTick = dt => {
  if (G.mode !== 'play') return;
  if (pend && !Pl.dead) { pend.t -= dt; if (pend.t <= 0) { const k = pend.kind; pend = null; startEnt(k); } }
  if (ent) updEnt(dt); updSeek(dt); updEyes(dt);
};
G.resetPlay = () => { G.endEntities(); G.fired = {}; G.notes = [null, null, null, null, null]; G.evlog.clear(); eyesMsg = false; $('notebook').style.display = 'none'; };
})();
