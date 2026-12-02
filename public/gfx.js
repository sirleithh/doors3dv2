// DOORS 3D — Grafik altyapısı: yüksek çözünürlüklü, mipmaplı canvas texture'ları, malzemeler, geometri yardımcıları.
// Titreme/mozaik önlemleri: NEAREST yok, mipmap + anisotropi, UV metre cinsinden, eş-düzlemli yüzey yok.
'use strict';
const Gfx = (() => {
const T = {}, M = {}; let ANISO = 4, ready = false;
const H = 3.2;
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function tex(c, rep) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO; t.encoding = THREE.sRGBEncoding; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; if (rep) t.repeat.set(rep[0], rep[1]); return t; }
function grain(ctx, w, h, a) { const d = ctx.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) { const n = (Math.random() - .5) * a; p[i] += n; p[i + 1] += n; p[i + 2] += n; } ctx.putImageData(d, 0, 0); }
function stains(ctx, w, h, n, a) { for (let i = 0; i < n; i++) { const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 90, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,0,0,' + a * Math.random() + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); } }

// ---- duvar kâğıdı + ahşap lambri (3m x 3.2m tek karo; lambri doku içinde -> ayrı düzlem yok)
function wallTex(base, accent, stripe) {
  const c = cv(512, 512), x = c.getContext('2d'), W = 512, Hh = 512, wain = 188;
  x.fillStyle = base; x.fillRect(0, 0, W, Hh);
  for (let i = 0; i < W; i += 64) { x.fillStyle = stripe; x.fillRect(i, 0, 22, Hh - wain); }
  x.strokeStyle = accent; x.fillStyle = accent;
  for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) {
    const cx = 85 + i * 170.67, cy = 70 + r * 80; x.globalAlpha = .45; x.lineWidth = 2;
    x.beginPath(); x.moveTo(cx, cy - 26); x.lineTo(cx + 20, cy); x.lineTo(cx, cy + 26); x.lineTo(cx - 20, cy); x.closePath(); x.stroke();
    x.beginPath(); x.arc(cx, cy, 4, 0, 7); x.fill();
    x.beginPath(); x.moveTo(cx + 85, cy + 40 - 14); x.lineTo(cx + 85 + 10, cy + 40); x.lineTo(cx + 85, cy + 40 + 14); x.lineTo(cx + 85 - 10, cy + 40); x.closePath(); x.globalAlpha = .25; x.stroke();
  }
  x.globalAlpha = 1; stains(x, W, Hh - wain, 12, .16);
  const wy = Hh - wain;                                  // lambri
  x.fillStyle = '#2d1b10'; x.fillRect(0, wy, W, wain);
  for (let i = 0; i < 3; i++) { const px = i * 170.67 + 14; x.fillStyle = '#3a2315'; x.fillRect(px, wy + 34, 142, wain - 62); x.strokeStyle = '#1c0f08'; x.lineWidth = 3; x.strokeRect(px, wy + 34, 142, wain - 62); x.strokeStyle = 'rgba(255,200,140,.12)'; x.lineWidth = 1.5; x.strokeRect(px + 7, wy + 41, 128, wain - 76); }
  x.fillStyle = '#573720'; x.fillRect(0, wy, W, 20); x.fillStyle = 'rgba(255,210,150,.2)'; x.fillRect(0, wy, W, 3); x.fillStyle = '#150b06'; x.fillRect(0, wy + 20, W, 4);
  x.fillStyle = '#1e1109'; x.fillRect(0, Hh - 26, W, 26); x.fillStyle = 'rgba(255,210,150,.12)'; x.fillRect(0, Hh - 26, W, 2);
  x.fillStyle = '#4b3018'; x.fillRect(0, 0, W, 10);      // tavan silmesi şeridi
  grain(x, W, Hh, 14); return tex(c);
}
function carpetTex(base, a1, a2) {
  const c = cv(512, 512), x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  x.strokeStyle = a1; x.lineWidth = 3; x.globalAlpha = .5;
  for (let i = -512; i < 1024; i += 128) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 512, 512); x.stroke(); x.beginPath(); x.moveTo(i + 512, 0); x.lineTo(i, 512); x.stroke(); }
  x.globalAlpha = 1; x.fillStyle = a2;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const cx = 64 + i * 128, cy = 64 + j * 128; x.save(); x.translate(cx, cy); x.globalAlpha = .55;
    for (let k = 0; k < 8; k++) { x.rotate(Math.PI / 4); x.beginPath(); x.ellipse(0, -15, 6, 15, 0, 0, 7); x.fill(); }
    x.restore();
  }
  x.globalAlpha = 1; grain(x, 512, 512, 26); return tex(c);
}
function plasterTex(base) { const c = cv(256, 256), x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 256, 256); x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 3; x.strokeRect(2, 2, 252, 252); x.strokeStyle = 'rgba(255,255,255,.08)'; x.strokeRect(8, 8, 240, 240); stains(x, 256, 256, 6, .2); grain(x, 256, 256, 12); return tex(c); }
function woodTex(base, dark) {
  const c = cv(256, 256), x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) { x.strokeStyle = Math.random() < .5 ? dark : 'rgba(255,220,170,.12)'; x.globalAlpha = .1 + Math.random() * .25; x.lineWidth = .6 + Math.random() * 2; const px = Math.random() * 256; x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + 8, 80, px - 8, 160, px + 4, 256); x.stroke(); }
  x.globalAlpha = 1; grain(x, 256, 256, 10); return tex(c);
}
function stoneTex(base) {
  const c = cv(512, 512), x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 8; r++) { const off = (r % 2) * 32; for (let i = -1; i < 8; i++) { const sh = 70 + Math.random() * 30; x.fillStyle = 'rgb(' + sh + ',' + (sh - 3) + ',' + (sh - 8) + ')'; x.fillRect(i * 64 + off + 2, r * 64 + 2, 60, 60); } }
  x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 3; for (let r = 0; r <= 8; r++) { x.beginPath(); x.moveTo(0, r * 64); x.lineTo(512, r * 64); x.stroke(); }
  stains(x, 512, 512, 18, .35); grain(x, 512, 512, 22); return tex(c);
}
function metalTex(base, rivets) {
  const c = cv(256, 512), x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 140; i++) { x.fillStyle = 'rgba(255,255,255,' + Math.random() * .06 + ')'; x.fillRect(0, Math.random() * 512, 256, 1 + Math.random() * 2); }
  if (rivets) { x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 6; x.strokeRect(10, 10, 236, 492); x.lineWidth = 3; x.strokeRect(34, 40, 188, 430); for (let i = 0; i < 6; i++) for (const px of [22, 234]) { x.fillStyle = '#3a3a3c'; x.beginPath(); x.arc(px, 30 + i * 90, 5, 0, 7); x.fill(); } stains(x, 256, 512, 10, .3); }
  grain(x, 256, 512, 12); return tex(c);
}
function booksTex() {
  const c = cv(512, 256), x = c.getContext('2d'), cols = ['#5a1a1a', '#1f3a2a', '#2a2a55', '#6a4a1a', '#3a1a3a', '#1a4a4a', '#5a3a2a', '#222'];
  x.fillStyle = '#1a0f08'; x.fillRect(0, 0, 512, 256);
  for (let r = 0; r < 4; r++) { let px = 2; while (px < 508) { const w = 8 + Math.random() * 16, h = 46 + Math.random() * 14; x.fillStyle = cols[(Math.random() * cols.length) | 0]; x.fillRect(px, r * 64 + 62 - h, w - 1, h); x.fillStyle = 'rgba(230,200,120,.5)'; x.fillRect(px + 2, r * 64 + 62 - h + 6, w - 5, 2); x.fillRect(px + 2, r * 64 + 62 - 10, w - 5, 2); px += w; }
    x.fillStyle = '#4a2f18'; x.fillRect(0, r * 64 + 62, 512, 4); }
  grain(x, 512, 256, 14); return tex(c);
}
function marbleTex() { const c = cv(512, 512), x = c.getContext('2d'); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#2a2a2e' : '#d8d3c8'; x.fillRect(i * 256, j * 256, 256, 256); } for (let k = 0; k < 40; k++) { x.strokeStyle = 'rgba(90,90,100,' + Math.random() * .25 + ')'; x.lineWidth = Math.random() * 2; x.beginPath(); const sx = Math.random() * 512; x.moveTo(sx, 0); x.bezierCurveTo(sx + 40, 150, sx - 40, 350, sx + 10, 512); x.stroke(); } x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 3; x.strokeRect(0, 0, 512, 512); x.beginPath(); x.moveTo(256, 0); x.lineTo(256, 512); x.moveTo(0, 256); x.lineTo(512, 256); x.stroke(); grain(x, 512, 512, 12); return tex(c); }
const pCache = {};
function paintingTex(sd) {
  const key = Math.round(sd * 6); if (pCache[key]) return pCache[key]; const seed = key + 1;
  const c = cv(256, 192), x = c.getContext('2d'); const r = (() => { let s = seed * 9973 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const g = x.createLinearGradient(0, 0, 0, 192); g.addColorStop(0, 'hsl(' + (30 + r() * 40) + ',30%,' + (25 + r() * 20) + '%)'); g.addColorStop(1, 'hsl(' + (100 + r() * 60) + ',25%,18%)'); x.fillStyle = g; x.fillRect(0, 0, 256, 192);
  for (let i = 0; i < 6; i++) { x.fillStyle = 'hsla(' + (r() * 360) + ',25%,' + (20 + r() * 30) + '%,.6)'; x.beginPath(); x.moveTo(r() * 256, 192); x.lineTo(r() * 256, 60 + r() * 80); x.lineTo(r() * 256, 192); x.fill(); }
  grain(x, 256, 192, 20); return (pCache[key] = tex(c));
}
const plateCache = {};
function plateTex(txt) {
  if (plateCache[txt]) return plateCache[txt];
  const c = cv(256, 96), x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 96); g.addColorStop(0, '#e3c576'); g.addColorStop(1, '#8a6a2a'); x.fillStyle = g; x.fillRect(0, 0, 256, 96);
  x.strokeStyle = '#4a3512'; x.lineWidth = 8; x.strokeRect(4, 4, 248, 88); x.fillStyle = '#2b1d08'; x.font = 'bold 56px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 128, 52);
  return (plateCache[txt] = tex(c));
}
function labelTex(txt, fg, bg, w, h, font) { const c = cv(w, h), x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = font || 'bold 64px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, h / 2 + 4); return tex(c); }
function posterTex(lib) {
  const c = cv(512, 640), x = c.getContext('2d'); x.fillStyle = '#e4d5a8'; x.fillRect(0, 0, 512, 640); x.strokeStyle = '#6b4a1e'; x.lineWidth = 10; x.strokeRect(8, 8, 496, 624);
  x.fillStyle = '#3a2810'; x.font = 'bold 34px Georgia,serif'; x.textAlign = 'center'; x.fillText('ŞİFRE ANAHTARI', 256, 60);
  x.font = 'bold 64px "Segoe UI Symbol","DejaVu Sans",Arial,sans-serif'; lib.symbols.forEach((s, i) => { const cx = 140 + (i % 2) * 230, cy = 150 + Math.floor(i / 2) * 120; x.fillText(s + ' = ' + lib.digits[i], cx + 40, cy); });
  grain(x, 512, 640, 10); return tex(c);
}
function eyeTex() {
  const c = cv(256, 256), x = c.getContext('2d'); x.fillStyle = '#e9e2d8'; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = 'rgba(190,40,40,.5)'; x.lineWidth = 2; for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28; x.beginPath(); x.moveTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110); x.lineTo(128 + Math.cos(a + .1) * 40, 128 + Math.sin(a + .1) * 40); x.stroke(); }
  const g = x.createRadialGradient(128, 128, 8, 128, 128, 56); g.addColorStop(0, '#000'); g.addColorStop(.35, '#000'); g.addColorStop(.38, '#7a3bd0'); g.addColorStop(1, '#2a0f55'); x.fillStyle = g; x.beginPath(); x.arc(128, 128, 56, 0, 7); x.fill();
  x.fillStyle = '#000'; x.beginPath(); x.ellipse(128, 128, 14, 34, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.arc(112, 108, 9, 0, 7); x.fill();
  return tex(c);
}
function faceTex(kind) {
  const c = cv(256, 256), x = c.getContext('2d'); x.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) { const px = 128 + (Math.random() - .5) * 190, py = 128 + (Math.random() - .5) * 190, r = 30 + Math.random() * 60, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, kind === 'ambush' ? 'rgba(10,30,15,.4)' : 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
  x.fillStyle = kind === 'ambush' ? '#b6ffb0' : '#fff';
  x.beginPath(); x.ellipse(92, 104, 17, 22, -.15, 0, 7); x.fill(); x.beginPath(); x.ellipse(164, 104, 17, 22, .15, 0, 7); x.fill();
  x.beginPath(); x.moveTo(78, 164); x.quadraticCurveTo(128, 205, 178, 164); x.quadraticCurveTo(128, 182, 78, 164); x.fill();
  x.fillStyle = '#000'; for (let i = 0; i < 6; i++) x.fillRect(92 + i * 14, 166 + (i % 2) * 3, 4, 14);
  return tex(c);
}
function glowTex() { const c = cv(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; }
function seekEyeTex() { const c = cv(128, 128), x = c.getContext('2d'); x.fillStyle = 'rgba(0,0,0,0)'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(64, 64, 52, 40, 0, 0, 7); x.fill(); x.fillStyle = '#000'; x.beginPath(); x.arc(64, 64, 22, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; }

function init(renderer) {
  if (ready) return; ready = true;
  try { ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch (e) {}
  T.wall = [wallTex('#2f4a3a', '#a8c8a0', 'rgba(255,255,255,.035)'), wallTex('#5a2029', '#e0b0a0', 'rgba(255,255,255,.03)'), wallTex('#2c3a4a', '#a0b8d0', 'rgba(255,255,255,.035)'), wallTex('#4e3d24', '#d8c090', 'rgba(255,255,255,.03)')];
  T.carpet = [carpetTex('#5a1a1c', '#7a2a2c', '#9a3a30'), carpetTex('#1e3a2a', '#2f5a40', '#4a7a50'), carpetTex('#1c2a46', '#2f4470', '#5a70a0')];
  T.ceil = plasterTex('#8d8068'); T.wood = woodTex('#7a5230', '#2a170a'); T.woodD = woodTex('#4a2d18', '#150a04'); T.stone = stoneTex('#6e6a64'); T.stoneF = stoneTex('#55524e');
  T.iron = metalTex('#4a4c50', true); T.metal = metalTex('#8a8d90', false); T.books = booksTex(); T.marble = marbleTex(); T.eye = eyeTex();
  T.fRush = faceTex('rush'); T.fAmb = faceTex('ambush'); T.glow = glowTex(); T.seekEye = seekEyeTex();
  T.door = woodTex('#6b4526', '#25140a');
  const S = (map, o) => new THREE.MeshStandardMaterial(Object.assign({ map, roughness: .92, metalness: 0 }, o || {}));
  M.wall = T.wall.map(t => S(t, { side: THREE.DoubleSide })); M.wallStone = S(T.stone, { side: THREE.DoubleSide });
  M.carpet = T.carpet.map(t => S(t, { side: THREE.DoubleSide })); M.ceil = S(T.ceil, { side: THREE.DoubleSide, color: 0xd8d0c0 });
  M.marble = S(T.marble, { side: THREE.DoubleSide, roughness: .35, metalness: .1 }); M.stoneF = S(T.stoneF, { side: THREE.DoubleSide });
  M.wood = S(T.wood); M.woodD = S(T.woodD); M.door = S(T.door); M.iron = S(T.iron, { roughness: .55, metalness: .6 }); M.metal = S(T.metal, { roughness: .35, metalness: .7 });
  M.books = S(T.books, { roughness: .85 }); M.stone = S(T.stone);
  M.brass = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: .35, metalness: .85 });
  M.black = new THREE.MeshStandardMaterial({ color: 0x0b0a0a, roughness: 1 }); M.inside = new THREE.MeshStandardMaterial({ color: 0x1b120b, roughness: 1 });
  M.leaf = new THREE.MeshStandardMaterial({ color: 0x2e5a32, roughness: .9 }); M.pot = new THREE.MeshStandardMaterial({ color: 0x6a3a22, roughness: .8 });
  M.shade = new THREE.MeshStandardMaterial({ color: 0xf2e2bf, emissive: 0xffd9a0, emissiveIntensity: .8, roughness: .9 });
  M.bulb = new THREE.MeshBasicMaterial({ color: 0xffeccc });
  M.fabric = [0x7a3a3a, 0x3a5a4a, 0x4a4a6a, 0x6a5a3a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
  M.rug = [0x6a2428, 0x2a4a3a, 0x3a3a60].map(c => new THREE.MeshStandardMaterial({ color: c, map: T.carpet[0], roughness: 1 }));
}

// ---- geometri yardımcıları
const _bg = {};
function box(w, h, d) { const k = w + '|' + h + '|' + d; return _bg[k] || (_bg[k] = new THREE.BoxGeometry(w, h, d)); }
// y0 = taban yüksekliği; merkez x,z
function bx(parent, w, h, d, mat, x, y0, z) { const m = new THREE.Mesh(box(w, h, d), mat); m.position.set(x, y0 + h / 2, z); parent.add(m); return m; }
function cyl(parent, r0, r1, h, mat, x, y0, z, seg) { const cg = new THREE.CylinderGeometry(r0, r1, h, seg || 12); cg.userData.own = true; const m = new THREE.Mesh(cg, mat); m.position.set(x, y0 + h / 2, z); parent.add(m); return m; }
// dikey duvar düzlemi: (x0,z0)->(x1,z1), y0..y1; UV metre/karo cinsinden
function wallQuad(parent, x0, z0, x1, z1, y0, y1, mat, tu, tv) {
  const L = Math.hypot(x1 - x0, z1 - z0); if (L < 1e-4 || y1 - y0 < 1e-4) return null;
  const g = new THREE.BufferGeometry(), nx = -(z1 - z0) / L, nz = (x1 - x0) / L;
  g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz], 3));
  tu = tu || 3; tv = tv || H;
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, y0 / tv, L / tu, y0 / tv, L / tu, y1 / tv, 0, y1 / tv], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.userData.own = true; const m = new THREE.Mesh(g, mat); parent.add(m); return m;
}
// yatay düzlem (zemin/tavan)
function flat(parent, x0, z0, x1, z1, y, mat, tile) {
  if (x1 - x0 < 1e-4 || z1 - z0 < 1e-4) return null;
  const g = new THREE.BufferGeometry(); tile = tile || 2;
  g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([x0 / tile, -z1 / tile, x1 / tile, -z1 / tile, x1 / tile, -z0 / tile, x0 / tile, -z0 / tile], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.userData.own = true; const m = new THREE.Mesh(g, mat); parent.add(m); return m;
}
function sprite(tx, w, h, color, opacity, blend) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, color: color == null ? 0xffffff : color, transparent: true, opacity: opacity == null ? 1 : opacity, depthWrite: false, blending: blend || THREE.NormalBlending, fog: true })); s.scale.set(w, h, 1); return s; }
const FACE = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 };
return { T, M, init, tex, bx, cyl, box, wallQuad, flat, sprite, cv, plateTex, labelTex, paintingTex, posterTex, FACE, H, get ready() { return ready; } };
})();
if (typeof window !== 'undefined') window.Gfx = Gfx;
