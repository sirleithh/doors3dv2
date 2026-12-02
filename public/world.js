// DOORS 3D — Oda inşa edici. Plan (saf veri) -> THREE sahnesi.
// Duvarlar tek düzlem (DoubleSide) + kalın kutu çerçeveler: eş-düzlemli yüzey / dışarıda kalan boşluk / ışınlanma duvarı YOK.
'use strict';
const World = (() => {
const { M, T, bx, cyl, wallQuad, flat, sprite, FACE } = Gfx, P = Plan, H = P.H, DW = P.DW, DH = P.DH;
const pad = n => String(n).padStart(3, '0');
const sphere = (parent, r, mat, x, y, z) => { const g = new THREE.SphereGeometry(r, 12, 10); g.userData.own = true; const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); parent.add(m); return m; };
const WALLI = { lounge: 0, bedroom: 1, dining: 2, study: 3, storage: 3, hall: 0, hotel: 3, library: 3 };

// ---------- mobilyalar (yerel çerçeve: genişlik x, derinlik z, ön = +z) ----------
function mkProp(pr) {
  const g = new THREE.Group(), w = pr.w, d = pr.d, fab = M.fabric[Math.floor((pr.seed || 0) * 4) % 4];
  g.position.set(pr.x, 0, pr.z); g.rotation.y = (pr.face ? FACE[pr.face] : 0) + (pr.rot || 0);
  switch (pr.k) {
    case 'crate': { const s = .92; bx(g, s, s, s, M.woodD, 0, 0, 0); bx(g, s * .62, s * .62, s * .62, M.wood, .08, s, -.05); bx(g, s + .04, .06, .12, M.wood, 0, .2, s / 2 - .02); bx(g, s + .04, .06, .12, M.wood, 0, .68, s / 2 - .02); break; }
    case 'shelf': {
      bx(g, w, 1.9, .04, M.woodD, 0, 0, -d / 2 + .02); bx(g, .05, 1.9, d, M.wood, -(w / 2 - .025), 0, 0); bx(g, .05, 1.9, d, M.wood, w / 2 - .025, 0, 0);
      bx(g, w - .12, 1.8, d - .12, M.books, 0, .06, -.03);
      for (let i = 0; i < 5; i++) bx(g, w - .04, .045, d - .03, M.wood, 0, .02 + i * .46, -.005 + 0);
      bx(g, w + .04, .05, d + .04, M.wood, 0, 1.9, 0); break; }
    case 'bigshelf': {
      const long = Math.max(w, d), segs = Math.ceil(long / 1.5), sl = long / segs;
      for (let i = 0; i < segs; i++) { const c = -long / 2 + sl * (i + .5); if (w > d) bx(g, sl - .01, 2.9, d, M.books, c, 0, 0); else bx(g, w, 2.9, sl - .01, M.books, 0, 0, c); }
      if (w > d) bx(g, w + .06, .08, d + .06, M.woodD, 0, 2.9, 0); else bx(g, w + .06, .08, d + .06, M.woodD, 0, 2.9, 0);
      break; }
    case 'bed': {
      bx(g, w, .34, d, M.woodD, 0, 0, 0); bx(g, w - .1, .22, d - .1, M.fabric[3], 0, .34, .02); bx(g, w - .08, .05, d * .62, fab, 0, .56, d * .17);
      bx(g, .7, .14, .42, M.ceil, -.45, .56, -d / 2 + .4); bx(g, .7, .14, .42, M.ceil, .45, .56, -d / 2 + .4); bx(g, w, .95, .08, M.wood, 0, 0, -d / 2 + .04 - .02); break; }
    case 'armchair': case 'sofa': {
      bx(g, w, .38, d, fab, 0, .12, 0); bx(g, w, .6, .22, fab, 0, .4, -d / 2 + .11 + .005); bx(g, .16, .3, d - .1, fab, -w / 2 + .08 - .01, .38, .02); bx(g, .16, .3, d - .1, fab, w / 2 - .08 + .01, .38, .02);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(q => bx(g, .06, .14, .06, M.woodD, q[0] * (w / 2 - .08), 0, q[1] * (d / 2 - .08))); break; }
    case 'lamp': { cyl(g, .16, .18, .03, M.brass, 0, 0, 0); cyl(g, .018, .018, 1.4, M.brass, 0, .03, 0, 8); const s = cyl(g, .17, .27, .3, M.shade, 0, 1.28, 0, 14); break; }
    case 'plant': { cyl(g, .2, .15, .38, M.pot, 0, 0, 0, 10); for (let i = 0; i < 6; i++) { const a = i * 1.05, s = sphere(g, .17, M.leaf, Math.cos(a) * .14, .62 + (i % 3) * .14, Math.sin(a) * .14); s.scale.set(1, 1.5, 1); } break; }
    case 'dtable': case 'table': {
      bx(g, w, .07, d, M.wood, 0, .74, 0); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(q => bx(g, .09, .74, .09, M.woodD, q[0] * (w / 2 - .12), 0, q[1] * (d / 2 - .12)));
      if (pr.k === 'dtable') { bx(g, w * .7, .01, .5, M.ceil, 0, .815, 0); cyl(g, .035, .035, .26, M.brass, -.3, .81, 0, 8); cyl(g, .035, .035, .26, M.brass, .3, .81, 0, 8); [-.9, .9].forEach(x => { bx(g, .5, .45, .5, M.fabric[1], x, 0, d / 2 + .1); }); }
      else { bx(g, .3, .16, .22, M.books, .1, .81, 0); }
      break; }
    case 'desk': { bx(g, w, 1.0, d - .3, M.woodD, 0, 0, -.1); bx(g, w + .1, .07, d, M.wood, 0, 1.0, 0); cyl(g, .07, .09, .06, M.brass, -.8, 1.07, .1, 12); bx(g, .35, .24, .25, M.metal, .9, 1.07, 0); break; }
    case 'rug': { bx(g, w, .025, d, M.rug[Math.floor((pr.seed || 0) * 3) % 3], 0, 0, 0); break; }
  }
  return g;
}
function mkCloset() {
  const g = new THREE.Group(), t = .04;
  bx(g, 1.2, 2.3, t, M.woodD, 0, 0, -.45 + t / 2); bx(g, t, 2.3, .9, M.wood, -.58, 0, 0); bx(g, t, 2.3, .9, M.wood, .58, 0, 0);
  bx(g, 1.14, .05, .9, M.wood, 0, 2.25, 0); bx(g, 1.14, .04, .86, M.inside, 0, .02, 0);
  bx(g, 1.2, 1.38, t, M.wood, 0, .02, .45 - t / 2); bx(g, 1.2, .6, t, M.wood, 0, 1.7, .45 - t / 2);
  [-.29, .29].forEach(x => { bx(g, .5, 1.0, t + .02, M.woodD, x, .2, .45 - t / 2); bx(g, .5, .34, t + .02, M.woodD, x, 1.82, .45 - t / 2); });
  bx(g, 1.26, .08, .96, M.wood, 0, 2.3, 0); bx(g, .04, .14, .06, M.brass, -.05, .95, .47); bx(g, .04, .14, .06, M.brass, .05, .95, .47);
  return g;
}
function mkDresser(loot) {
  const g = new THREE.Group(), d = new THREE.Group(); bx(g, 1.1, .8, .5, M.wood, 0, 0, 0); bx(g, 1.16, .05, .56, M.woodD, 0, .8, 0);
  [0, 1, 2].forEach(i => { const f = i === 2 ? d : g; bx(f, 1.0, .21, .5 + .03, M.woodD, 0, .06 + i * .24, 0); bx(f, .22, .03, .06, M.brass, 0, .15 + i * .24, .28); });
  g.add(d); g.userData.drawer = d; return g;
}
function mkBreaker() {
  const g = new THREE.Group(); bx(g, .6, .85, .14, M.metal, 0, 0, 0); bx(g, .5, .75, .03, M.iron, 0, .05, .08);
  const lever = new THREE.Group(); lever.position.set(0, .45, .12); cyl(lever, .025, .025, .32, M.brass, 0, 0, 0, 8); sphere(lever, .05, M.black, 0, .34, 0); g.add(lever);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff2a1a })); lamp.position.set(.2, .68, .1); g.add(lamp); g.userData = { lever, lamp };
  return g;
}

// ---------- kapı ----------
function mkDoor(p, parent, n) {
  const dx = p.doorX, d0 = dx - DW / 2, zf = p.zF, iron = p.ev === 'iron', t = .34;
  bx(parent, .16, DH + .16, t, M.woodD, d0 - .04, 0, zf); bx(parent, .16, DH + .16, t, M.woodD, dx + DW / 2 + .04, 0, zf); bx(parent, DW + .36, .16, t, M.woodD, dx, DH, zf);
  const hinge = new THREE.Group(); hinge.position.set(d0 + .04, 0, zf); parent.add(hinge);
  const pw = DW - .12, ph = DH - .04, mat = iron ? M.iron : M.door;
  bx(hinge, pw, ph, .09, mat, pw / 2, .02, 0);
  let lamp = null;
  if (iron) {
    bx(hinge, pw - .2, .09, .12, M.black, pw / 2, 1.2, 0); bx(hinge, .12, ph - .3, .12, M.black, pw * .28, .18, 0);
    lamp = new THREE.Mesh(new THREE.BoxGeometry(.14, .14, .14), new THREE.MeshBasicMaterial({ color: 0xff2a1a })); lamp.position.set(pw - .22, 1.9, .09); hinge.add(lamp);
    bx(hinge, .3, .3, .1, M.black, pw - .22, 1.83, .045);
  } else {
    [1.55, .55].forEach((y, i) => { bx(hinge, pw - .34, i ? .8 : .85, .115, M.woodD, pw / 2, i ? .22 : 1.2, 0); });
    [.045, -.045].forEach(zz => { sphere(hinge, .04, M.brass, pw - .14, 1.0, zz * 1.2); });
    if (p.ev === 'lock' || p.ev === 'library') { bx(hinge, .12, .2, .12, M.brass, pw - .2, 1.2, 0); }
  }
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(.72, .27), new THREE.MeshStandardMaterial({ map: Gfx.plateTex(pad(n + 1)), emissive: 0xffffff, emissiveMap: Gfx.plateTex(pad(n + 1)), emissiveIntensity: .35, roughness: .5 }));
  plaque.position.set(dx, DH + .36, zf + .19); parent.add(plaque);
  return { hinge, lamp, open: false, ang: 0 };
}

// ---------- ana inşa ----------
function build(n, mode) {
  const p = mode === 'hotel' ? P.hotel() : P.room(n), g = new THREE.Group(), W = p.W, zN = p.zN, zF = p.zF, bW = p.bW;
  const R = { n, plan: p, group: g, solids: p.solids.map(s => Object.assign({ off: false }, s)), inter: p.inter.map(i => Object.assign({}, i)), lights: p.lights.map(l => Object.assign({ base: l.i }, l)), time: 0, anim: [], props: {} };
  const wm = M.wall[WALLI[p.theme] != null ? WALLI[p.theme] : 0], isSeek = p.kind === 'seek';
  const floorM = p.kind === 'hotel' ? M.marble : M.carpet[(n + (p.theme === 'bedroom' ? 1 : 0)) % 3];
  // zemin & tavan
  const tile = p.kind === 'hotel' ? 2 : 2;
  if (p.cellar) {
    const s = p.cellar.stair;
    flat(g, -W / 2, zF, s.x0, zN, 0, floorM, tile); flat(g, s.x1, zF, W / 2, zN, 0, floorM, tile); flat(g, s.x0, s.zTop, s.x1, zN, 0, floorM, tile); flat(g, s.x0, zF, s.x1, s.zBot, 0, floorM, tile);
    const cy = p.cellar.y;
    flat(g, -W / 2, zF, s.x0, zN, -.06, M.stoneF, 2.5); flat(g, s.x1, zF, W / 2, zN, -.06, M.stoneF, 2.5); flat(g, s.x0, s.zTop, s.x1, zN, -.06, M.stoneF, 2.5); flat(g, s.x0, zF, s.x1, s.zBot, -.06, M.stoneF, 2.5);
    flat(g, -W / 2, zF, W / 2, zN, cy, M.stoneF, 2.5);
    [[-W / 2, zN, -W / 2, zF], [W / 2, zF, W / 2, zN], [-W / 2, zF, W / 2, zF], [W / 2, zN, -W / 2, zN]].forEach(q => wallQuad(g, q[0], q[1], q[2], q[3], cy, 0, M.wallStone, 2.5, 2.5));
    wallQuad(g, s.x0, s.zTop, s.x0, s.zBot, cy, 0, M.wallStone, 2.5, 2.5); wallQuad(g, s.x1, s.zBot, s.x1, s.zTop, cy, 0, M.wallStone, 2.5, 2.5);
    const N = 16, run = s.len / N, drop = -cy / N;
    for (let i = 0; i < N; i++) { const top = -drop * i - drop / 2; bx(g, s.x1 - s.x0, top - cy, run, M.wood, (s.x0 + s.x1) / 2, cy, s.zTop - (i + .5) * run); }
  } else flat(g, -W / 2, zF, W / 2, zN, 0, floorM, tile);
  flat(g, -bW / 2, zF, bW / 2, zN, H, M.ceil, 2);
  // yan duvarlar + uzak duvar (kapı boşluklu) + yakın duvar (oda 0)
  wallQuad(g, -W / 2, zN, -W / 2, zF, 0, H, wm); wallQuad(g, W / 2, zF, W / 2, zN, 0, H, wm);
  const d0 = p.doorX - DW / 2, d1 = p.doorX + DW / 2;
  wallQuad(g, -bW / 2, zF, d0, zF, 0, H, wm); wallQuad(g, d1, zF, bW / 2, zF, 0, H, wm); wallQuad(g, d0, zF, d1, zF, DH, H, wm);
  if (n === 0) {
    wallQuad(g, -W / 2, zN, -1.1, zN, 0, H, wm); wallQuad(g, 1.1, zN, W / 2, zN, 0, H, wm); wallQuad(g, -1.1, zN, 1.1, zN, 2.55, H, wm);
    bx(g, .18, 2.7, .34, M.brass, -1.15, 0, zN); bx(g, .18, 2.7, .34, M.brass, 1.15, 0, zN); bx(g, 2.5, .18, .34, M.brass, 0, 2.55, zN);
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(.6, .22), new THREE.MeshStandardMaterial({ map: Gfx.plateTex('◂ ▸'), emissive: 0x554422, roughness: .5 })); disp.position.set(0, 2.9, zN - .19); disp.rotation.y = Math.PI; g.add(disp);
  }
  R.door = mkDoor(p, g, n);
  // yan duvar süsü: dolgu şeridi (ince kutu, duvardan ayrık)
  for (const sx of [-1, 1]) { bx(g, .1, .16, zN - zF, M.woodD, sx * (W / 2 - .05), H - .16, (zN + zF) / 2); }
  // mobilya, dolap, çekmece
  p.props.forEach(pr => g.add(mkProp(pr)));
  p.closets.forEach(c => { const m = mkCloset(); m.position.set(c.x, 0, c.z); m.rotation.y = FACE[c.face]; g.add(m); R.props[c.id] = m; });
  p.drawers.forEach(d => { const m = mkDresser(d.loot); m.position.set(d.x, 0, d.z); m.rotation.y = FACE[d.face]; g.add(m); R.props[d.id] = m; });
  // tablolar
  p.paintings.forEach(q => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(q.w, q.h), new THREE.MeshStandardMaterial({ map: Gfx.paintingTex(q.seed), roughness: .8 }));
    m.position.set(q.side * (W / 2 - .06), q.y, q.z); m.rotation.y = -q.side * Math.PI / 2; g.add(m);
    bx(g, .05, q.h + .12, q.w + .12, M.brass, q.side * (W / 2 - .03), q.y - q.h / 2 - .06, q.z);
  });
  // ışık armatürleri
  p.lights.forEach(l => { if (l.cellar) { sphere(g, .07, M.bulb, l.x, l.y, l.z); } else if (l.y > H - 1.3) { cyl(g, .015, .015, .5, M.brass, l.x, l.y + .1, l.z, 6); cyl(g, .3, .12, .1, M.brass, l.x, l.y, l.z, 14); sphere(g, .09, M.bulb, l.x, l.y - .02, l.z); } });
  // --- özel odalar
  if (p.cellar) {
    const cy = p.cellar.y, b = p.cellar.breaker;
    const br = mkBreaker(); br.position.set(b.x, cy + 1.05, zF + .08); g.add(br); R.breaker = br.userData;
    for (let i = 0; i < 4; i++) cyl(g, .12, .12, W, M.metal, 0, cy + 2.5 + i * .01, zF + 1 + i * 3.5, 8).rotation.z = Math.PI / 2;
    p.solids.filter(s => s.lvl === 1 && s.x1 - s.x0 < 1.3 && s.z1 - s.z0 < 1.3 && s.x1 - s.x0 > .5).forEach(s => { const c = bx(g, s.x1 - s.x0, 2.9, s.z1 - s.z0, M.stone, (s.x0 + s.x1) / 2, cy, (s.z0 + s.z1) / 2); });
    p.solids.filter(s => s.lvl === 1 && (s.x1 - s.x0 > 4) && (s.z1 - s.z0) < .4 && s.z0 > zF && s.z1 < zN - .1).forEach(s => bx(g, s.x1 - s.x0, 2.9, s.z1 - s.z0, M.stone, (s.x0 + s.x1) / 2, cy, (s.z0 + s.z1) / 2));
    R.ironLamp = R.door.lamp;
  }
  if (isSeek) buildSeek(g, p, R);
  if (p.kind === 'library') buildLibrary(g, p, R);
  if (p.kind === 'hotel') buildHotel(g, p, R);
  if (p.eyes) { R.eyes = Ents.mkEyes(); R.eyes.group.position.set(p.eyes.x, p.eyes.y, p.eyes.z); g.add(R.eyes.group); }
  return R;
}
function buildSeek(g, p, R) {
  const wm = M.wall[3];
  p.walls.forEach(w => wallQuad(g, w.x0, w.z0, w.x1, w.z1, 0, H, wm));
  const sm = new THREE.MeshBasicMaterial({ map: Gfx.labelTex('✕', '#ff3322', '#220000', 128, 128, 'bold 110px Arial'), transparent: false });
  p.stubs.forEach(s => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), sm); const ex = s.x + s.dir * 2.3 - s.dir * .04 * 0; m.position.set(s.x + s.dir * 3.0, 1.6, s.z); m.rotation.y = -s.dir * Math.PI / 2; g.add(m); });
  // kemerli küçük tabelalar yok; ışık armatürleri (hasarlı avizeler)
}
function buildLibrary(g, p, R) {
  p.books.forEach(b => {
    const m = bx(g, .08, .34, .26, new THREE.MeshStandardMaterial({ color: 0x3a2a60, emissive: 0xffe08a, emissiveIntensity: .9 }), b.x, b.y - .17, b.z); m.position.x += b.ax * .03; R.props[b.id] = m;
    const s = sprite(Gfx.T.glow, .9, .9, 0xffe08a, .6, THREE.AdditiveBlending); s.position.set(b.x + b.ax * .25, b.y, b.z); g.add(s);
  });
  const pos = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.25), new THREE.MeshStandardMaterial({ map: Gfx.posterTex(p.lib), roughness: .8 })); pos.position.set(p.W / 2 - .05, 1.6, p.zN - 2.5); pos.rotation.y = -Math.PI / 2; g.add(pos);
  bx(g, .24, .34, .08, M.metal, 1.5, 1.1, p.zF + .08); const kp = bx(g, .18, .1, .01, new THREE.MeshBasicMaterial({ color: 0x66ff88 }), 1.5, 1.3, p.zF + .13);
}
function buildHotel(g, p) {
  const sign = (txt, w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: Gfx.labelTex(txt, '#e9c46a', '#1a0f08', 512, 128, 'bold 64px Georgia,serif'), emissive: 0x332211, roughness: .6 })); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
  sign('RESEPSİYON', 2.4, .6, -6.94, 2.3, -6.2, Math.PI / 2); sign('H O T E L', 3.4, .85, 0, 2.65, p.zF + .2, 0);
  for (const x of [-3.2, 3.2]) { bx(g, .5, H, .5, M.woodD, x, 0, -9); bx(g, .62, .15, .62, M.brass, x, 0, -9); bx(g, .62, .15, .62, M.brass, x, H - .45, -9); }
}

// ---------- yer yüksekliği (merdiven rampası) ----------
function groundAt(R, x, z, lvl) {
  const p = R.plan; if (!p.cellar) return 0; const s = p.cellar.stair;
  if (x >= s.x0 && x <= s.x1 && z <= s.zTop && z >= s.zBot) return p.cellar.y * Math.max(0, Math.min(1, (s.zTop - z) / s.len));
  return lvl === 1 ? p.cellar.y : 0;
}
function dispose(R) { R.group.traverse(o => { if (o.geometry && o.geometry.userData && o.geometry.userData.own) o.geometry.dispose(); }); }
return { build, groundAt, dispose, pad };
})();
if (typeof window !== 'undefined') window.World = World;
