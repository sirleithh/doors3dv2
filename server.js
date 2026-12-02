// DOORS 3D — 1-4 kişilik ortak harita sunucusu. Hiçbir paket gerektirmez (Node.js >= 18).
// Çalıştır:  node server.js   ->  http://localhost:3000
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const TARGET = Number(process.env.TARGET) || 50;   // Son oda (kütüphane) numarası
const COUNT_MS = 3500;                              // Oda dolduktan sonra asansörün kapanma süresi
const DESCEND_MS = 10500;                           // Asansör iniş süresi
const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };

// ---------- HTTP: public/ klasörünü sunar ----------
const server = http.createServer((req, res) => {
  let url = '/';
  try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch (e) {}
  if (url === '/health') { res.writeHead(200); return res.end('ok'); }
  if (url === '/') url = '/index.html';
  const file = path.join(PUB, path.normalize(url));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end('403'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// ---------- Elle yazılmış minimal WebSocket ----------
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const clients = new Set();

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || String(req.headers.upgrade).toLowerCase() !== 'websocket') { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  new Client(socket);
});

class Client {
  constructor(sock) {
    this.sock = sock; this.buf = Buffer.alloc(0); this.alive = true; this.room = null; this.idx = -1; this.name = 'Oyuncu';
    clients.add(this);
    sock.setNoDelay(true);
    sock.on('data', d => { this.buf = Buffer.concat([this.buf, d]); this.parse(); });
    sock.on('close', () => this.close());
    sock.on('error', () => this.close());
  }
  parse() {
    while (this.buf.length >= 2) {
      const b0 = this.buf[0], b1 = this.buf[1];
      const op = b0 & 15, masked = !!(b1 & 128);
      let len = b1 & 127, off = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; len = Number(this.buf.readBigUInt64BE(2)); off = 10; }
      if (len > 65536) { this.sock.destroy(); return; }
      const mlen = masked ? 4 : 0;
      if (this.buf.length < off + mlen + len) return;
      const payload = Buffer.from(this.buf.subarray(off + mlen, off + mlen + len));
      if (masked) { const m = this.buf.subarray(off, off + 4); for (let i = 0; i < payload.length; i++) payload[i] ^= m[i & 3]; }
      this.buf = this.buf.subarray(off + mlen + len);
      if (op === 8) { try { this.sock.end(); } catch (e) {} this.close(); return; }
      if (op === 9) { this.frame(10, payload); continue; }
      if (op === 1) { try { this.onMsg(JSON.parse(payload.toString('utf8'))); } catch (e) {} }
    }
  }
  frame(op, payload) {
    if (!this.alive) return;
    const len = payload.length; let header;
    if (len < 126) header = Buffer.from([0x80 | op, len]);
    else if (len < 65536) { header = Buffer.alloc(4); header[0] = 0x80 | op; header[1] = 126; header.writeUInt16BE(len, 2); }
    else { header = Buffer.alloc(10); header[0] = 0x80 | op; header[1] = 127; header.writeBigUInt64BE(BigInt(len), 2); }
    try { this.sock.write(Buffer.concat([header, payload])); } catch (e) {}
  }
  send(obj) { this.frame(1, Buffer.from(JSON.stringify(obj))); }
  close() { if (!this.alive) return; this.alive = false; clients.delete(this); leave(this); }
  setName(m) { this.name = String(m.name || 'Oyuncu').replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 14) || 'Oyuncu'; }

  onMsg(m) {
    const r = this.room;
    switch (m.t) {
      case 'create': { leave(this); this.setName(m); const nr = newRoom(clampSize(m.size)); addPlayer(nr, this); break; }
      case 'join': {
        leave(this); this.setName(m);
        const nr = rooms.get(String(m.code || '').toUpperCase().trim());
        if (!nr || nr.phase !== 'wait' || nr.players.filter(Boolean).length >= nr.size) { this.send({ t: 'err', msg: 'Oda bulunamadı, dolu ya da çoktan başladı.' }); break; }
        addPlayer(nr, this); break;
      }
      case 'queue': {
        leave(this); this.setName(m);
        const sz = clampSize(m.size), q = queues[sz];
        q.push(this); this.send({ t: 'queued', size: sz });
        if (q.length >= sz) {
          const nr = newRoom(sz);
          for (let i = 0; i < sz; i++) addPlayer(nr, q.shift());
        }
        break;
      }
      case 'cancel': leave(this); break;
      case 'state': case 'ev': {
        if (!r || r.phase !== 'play') break;
        m.i = this.idx;
        for (const p of r.players) if (p && p !== this) p.send(m);
        break;
      }
      case 'reach': {
        if (!r || r.phase !== 'play' || r.over) break;
        const n = m.n | 0;
        if (n > r.max && n <= r.max + 1) { r.max = n; broadcast(r, { t: 'reach', n, i: this.idx }); }
        if (n > TARGET) finish(r, true, 'win');
        break;
      }
      case 'dead': { if (r && r.phase === 'play') broadcast(r, { t: 'dead', i: this.idx }, this); break; }
    }
  }
}

// ---------- Oda yönetimi ----------
const rooms = new Map();
const queues = { 1: [], 2: [], 3: [], 4: [] };
function clampSize(s) { s = Number(s) | 0; return s < 1 ? 1 : s > 4 ? 4 : s; }
function broadcast(r, obj, except) { for (const p of r.players) if (p && p.alive && p !== except) p.send(obj); }
function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; let c;
  do { c = ''; for (let i = 0; i < 4; i++) c += chars[crypto.randomInt(chars.length)]; } while (rooms.has(c));
  return c;
}
function newRoom(size) {
  const r = { code: genCode(), size, players: [null, null, null, null], phase: 'wait', over: false, max: 0, seed: crypto.randomInt(1, 2147483646), timers: [] };
  rooms.set(r.code, r); return r;
}
function names(r) { return r.players.map(p => p ? p.name : null); }
function addPlayer(r, c) {
  const i = r.players.findIndex(p => !p);
  r.players[i] = c; c.room = r; c.idx = i;
  c.send({ t: 'joined', idx: i, code: r.code, size: r.size, seed: r.seed, target: TARGET });
  broadcast(r, { t: 'players', names: names(r), size: r.size });
  if (r.players.filter(Boolean).length >= r.size) {
    r.phase = 'lobby';
    broadcast(r, { t: 'full' });
    r.timers.push(setTimeout(() => {
      if (r.phase !== 'lobby') return;
      r.phase = 'descend'; broadcast(r, { t: 'descend' });
      r.timers.push(setTimeout(() => { if (r.phase !== 'descend') return; r.phase = 'play'; broadcast(r, { t: 'begin' }); }, DESCEND_MS));
    }, COUNT_MS));
  }
}
function finish(r, win, reason) {
  if (r.over) return; r.over = true;
  broadcast(r, { t: 'over', win, reason });
  r.timers.forEach(clearTimeout);
  setTimeout(() => rooms.delete(r.code), 8000);
}
function leave(c) {
  for (const k in queues) { const i = queues[k].indexOf(c); if (i >= 0) queues[k].splice(i, 1); }
  const r = c.room; if (!r) return;
  const i = r.players.indexOf(c); if (i >= 0) r.players[i] = null;
  c.room = null; c.idx = -1;
  const left = r.players.filter(Boolean).length;
  if (r.phase === 'wait') { if (!left) rooms.delete(r.code); else broadcast(r, { t: 'players', names: names(r), size: r.size }); return; }
  if (r.phase === 'lobby' || r.phase === 'descend') {            // inişten önce biri çıktı: oda tekrar bekleme durumuna döner
    r.timers.forEach(clearTimeout); r.timers = [];
    if (!left) { rooms.delete(r.code); return; }
    r.phase = 'wait'; broadcast(r, { t: 'players', names: names(r), size: r.size }); broadcast(r, { t: 'reopen' }); return;
  }
  broadcast(r, { t: 'left', i });
  if (!left) { r.over = true; rooms.delete(r.code); }
}

setInterval(() => { for (const c of clients) c.frame(9, Buffer.alloc(0)); }, 20000);
server.listen(PORT, () => console.log('DOORS 3D sunucusu hazır: http://localhost:' + PORT));
