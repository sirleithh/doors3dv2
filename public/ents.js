// DOORS 3D — Yaratık, oyuncu avatarı ve asansör modelleri.
'use strict';
const Ents = (() => {
const { M, T, bx, cyl, flat, wallQuad, sprite } = Gfx;
const sph = (r, mat) => { const g = new THREE.SphereGeometry(r, 14, 10); g.userData.own = true; return new THREE.Mesh(g, mat); };

function mkEyes() {
  const group = new THREE.Group(), core = sph(.55, M.black); core.scale.set(1, 1.15, 1); group.add(core);
  const halo = sprite(T.glow, 5, 5, 0x7a4bff, .55, THREE.AdditiveBlending); group.add(halo);
  const eyes = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2, r = .5 + (i % 3) * .12, e = sprite(T.seekEye, .5 + (i % 4) * .08, .5 + (i % 4) * .08, 0xffffff, 1); e.position.set(Math.cos(a) * r, Math.sin(a * 1.7) * .55, Math.sin(a) * r * .8 + .35);
    e.material.depthWrite = true; group.add(e); eyes.push({ s: e, a, r });
  }
  const big = sprite(T.seekEye, 1.1, 1.1, 0xd6c8ff, 1); big.position.set(0, .05, .8); group.add(big);
  return { group, update(t) { group.position.y += 0; eyes.forEach((e, i) => { e.s.position.y = Math.sin(t * 1.4 + i * 1.3) * .5; const k = 1 + .08 * Math.sin(t * 3 + i); e.s.scale.set(e.s.scale.x * 0 + (.5 + (i % 4) * .08) * k, (.5 + (i % 4) * .08) * k, 1); }); halo.material.opacity = .45 + .15 * Math.sin(t * 2.2); } };
}
function mkRush(kind) {
  const group = new THREE.Group(), cloud = sprite(T.glow, 7.5, 7.5, 0x000000, .9); group.add(cloud);
  const face = sprite(kind === 'ambush' ? T.fAmb : T.fRush, 3.6, 3.6, 0xffffff, 1); face.position.z = .05; group.add(face);
  const extra = [];
  if (kind === 'ambush') for (let i = 0; i < 6; i++) { const f = sprite(T.fAmb, 1, 1, 0xffffff, .9); extra.push(f); group.add(f); }
  return { group, update(t) { face.material.rotation = Math.sin(t * 25) * .05; cloud.material.rotation = t * 2; extra.forEach((f, i) => f.position.set(Math.cos(t * 5 + i * 1.05) * 2.2, Math.sin(t * 4 + i * 1.3) * 1.6, .1)); } };
}
function mkSeek() {
  const group = new THREE.Group(), black = M.black;
  cyl(group, .28, .34, 1.5, black, 0, .5, 0, 10); const head = sph(.34, black); head.position.y = 2.2; head.scale.set(1, 1.2, 1); group.add(head);
  const eye = sprite(T.seekEye, 1.2, 1.2, 0xffffff, 1); eye.position.set(0, 2.25, .3); group.add(eye);
  const arms = []; for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * .36, 1.9, 0); bx(a, .12, 1.5, .12, black, 0, -1.5, 0); group.add(a); arms.push(a); }
  const ink = sprite(T.glow, 3.2, 3.2, 0x000000, .9); ink.position.y = .1; group.add(ink);
  return { group, update(t, speed) { arms[0].rotation.x = Math.sin(t * 10) * .6; arms[1].rotation.x = -Math.sin(t * 10) * .6; head.rotation.z = Math.sin(t * 7) * .12; group.position.y = Math.abs(Math.sin(t * 10)) * .08 * (speed ? 1 : 0); } };
}
function mkAvatar(name, color) {
  const group = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color, roughness: .8 });
  cyl(group, .26, .3, 1.15, mat, 0, .1, 0, 10); const h = sph(.2, new THREE.MeshStandardMaterial({ color: 0xe8c9a6, roughness: .8 })); h.position.y = 1.45; group.add(h);
  const c = Gfx.cv(256, 64), x = c.getContext('2d'); x.font = 'bold 34px Georgia,serif'; x.textAlign = 'center'; x.fillStyle = '#000'; x.fillText(name, 130, 44); x.fillStyle = '#fff'; x.fillText(name, 128, 42);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; const l = sprite(t, 1.4, .35, 0xffffff, 1); l.position.y = 1.95; l.material.depthTest = false; l.renderOrder = 10; group.add(l);
  return { group };
}

// ---------- asansör kabini (z: 0 .. 2.7, oda 0'ın arkasında) ----------
function buildElevator() {
  const g = new THREE.Group();
  flat(g, -1.1, 0, 1.1, 2.7, 0, M.marble, 2); flat(g, -1.1, 0, 1.1, 2.7, 2.6, M.metal, 2);
  bx(g, .2, 2.6, 2.4, M.woodD, -1.2, 0, 1.5); bx(g, .2, 2.6, 2.4, M.woodD, 1.2, 0, 1.5); bx(g, 2.6, 2.6, .2, M.woodD, 0, 0, 2.8);
  bx(g, 1.9, .05, .06, M.brass, 0, 1.0, 2.66); bx(g, 1.5, 1.2, .02, M.metal, 0, .9, 2.69);
  const c = Gfx.cv(128, 64), x = c.getContext('2d'), tx = new THREE.CanvasTexture(c); tx.encoding = THREE.sRGBEncoding;
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(.4, .2), new THREE.MeshBasicMaterial({ map: tx })); disp.position.set(-1.095, 1.9, 1.1); disp.rotation.y = Math.PI / 2; g.add(disp);
  for (let i = 0; i < 6; i++) { const b = cyl(g, .03, .03, .02, M.brass, -1.09, 1.3 + (i % 3) * .1, .9 + Math.floor(i / 3) * .15, 10); b.rotation.z = Math.PI / 2; }
  const dl = new THREE.Group(), dr = new THREE.Group(); g.add(dl, dr);
  bx(dl, 1.1, 2.5, .06, M.metal, 0, 0, 0); bx(dr, 1.1, 2.5, .06, M.metal, 0, 0, 0); bx(dl, .02, 2.2, .08, M.black, .54, .1, 0); bx(dr, .02, 2.2, .08, M.black, -.54, .1, 0);
  dl.position.set(-.55, 0, .1); dr.position.set(.55, 0, .1);
  bx(g, 1.3, 2.6, .1, M.woodD, -1.75, 0, .2); bx(g, 1.3, 2.6, .1, M.woodD, 1.75, 0, .2);
  function setNumber(txt) { x.fillStyle = '#100800'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#ffb040'; x.font = 'bold 44px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 64, 34); tx.needsUpdate = true; }
  setNumber('G');
  let open = 0;
  return { group: g, light: { x: 0, y: 2.3, z: 1.4, c: 0xffe0b0, i: .9, d: 7 }, setNumber, get open() { return open; }, setOpen(t) { open = Math.max(0, Math.min(1, t)); dl.position.x = -.55 - 1.05 * open; dr.position.x = .55 + 1.05 * open; } };
}
return { mkEyes, mkRush, mkSeek, mkAvatar, buildElevator };
})();
if (typeof window !== 'undefined') window.Ents = Ents;
