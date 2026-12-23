'use strict';
// LocalGrid server — zero dependencies. Run: node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pipeline } = require('stream');

const PORT = +process.env.PORT || 3000;
const HOST = process.env.HOST || '127.0.0.1'; // keep local unless you set HOST=0.0.0.0 (and then set ACCESS_TOKEN)
// Optional auth: set ACCESS_TOKEN (or PASSWORD) to require a login. Off by default.
const TOKEN = process.env.ACCESS_TOKEN || process.env.PASSWORD || '';
// Optional guest mode: visitors without the token can browse and stream, only the token holder can change anything.
const GUESTS = /^(1|true|yes|on)$/i.test(process.env.GUEST_MODE || '');
if (GUESTS && !TOKEN) { console.error('GUEST_MODE needs ACCESS_TOKEN: without a token, every visitor would have full access.'); process.exit(1); }
const COOKIE = 'localgrid_auth';
const sign = v => crypto.createHmac('sha256', TOKEN).update('localgrid-session:' + v).digest('hex');
const SESSION = TOKEN ? sign('v1') : '';
const safeEq = (a, b) => { const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest(); return crypto.timingSafeEqual(x, y); };
const getCookie = (req, name) => { for (const part of (req.headers.cookie || '').split(';')) { const i = part.indexOf('='); if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim(); } return ''; };
const isAuthed = req => {
  if (!TOKEN) return true;
  const c = getCookie(req, COOKIE); if (c && safeEq(c, SESSION)) return true;
  const h = req.headers['x-access-token'] || (/^Bearer (.+)$/i.exec(req.headers.authorization || '') || [])[1];
  return !!h && safeEq(h, TOKEN);
};
/** Everything a guest may request. Anything not listed is refused, so a new route is private until it is added here. */
const guestMay = (method, p) => (method === 'GET' || method === 'HEAD') && (p === '/api/state' || /^\/(files|transcode)\//.test(p) || !p.startsWith('/api/'));
// Throttle failed logins per IP: 5 failures → locked for a minute.
const fails = new Map();
const locked = ip => { const f = fails.get(ip); return f && f.n >= 5 && Date.now() - f.t < 60000; };
const noteFail = ip => { const f = fails.get(ip); fails.set(ip, { n: f && Date.now() - f.t < 60000 ? f.n + 1 : 1, t: Date.now() }); };
const loginPage = msg => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LocalGrid — Sign in</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#111;color:#eee;font:16px system-ui,sans-serif}form{display:flex;flex-direction:column;gap:12px;width:min(320px,86vw)}
input,button{padding:12px;border-radius:8px;border:1px solid #444;background:#1c1c1c;color:#eee;font:inherit}button{background:#3b82f6;border-color:#3b82f6;cursor:pointer}p{margin:0;color:#f87171;min-height:1em}</style></head>
<body><form method="POST" action="/login"><h2 style="margin:0">LocalGrid</h2><input type="password" name="token" placeholder="Access token" autofocus autocomplete="current-password"><button>Sign in</button><p>${msg || ''}</p>${GUESTS ? '<a href="/" style="color:#9ab">Continue as guest</a>' : ''}</form></body></html>`;
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');
const KINDS = ['audio', 'images'];
const store = require('./storage')(DATA); // one folder per artist, see storage.js
const transcoder = require('./transcode')(DATA); // optional ffmpeg, see transcode.js

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.aif': 'audio/aiff', '.aiff': 'audio/aiff',
};

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > limit) { reject(new Error('Body too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function serveFile(req, res, file, cache, mediaOnly) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, { error: 'Not found' });
    let type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    if (mediaOnly && (!/^(audio|image)\//.test(type) || type === 'image/svg+xml')) type = 'application/octet-stream'; // an upload must never run as a page
    const base = { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Accept-Ranges': 'bytes', 'Cache-Control': cache };
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range) {
      let start = range[1] === '' ? Math.max(0, st.size - +range[2]) : +range[1];
      let end = range[1] === '' || range[2] === '' ? st.size - 1 : Math.min(+range[2], st.size - 1);
      if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
      res.writeHead(206, { ...base, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
      return pipeline(fs.createReadStream(file, { start, end }), res, () => { });
    }
    res.writeHead(200, { ...base, 'Content-Length': st.size });
    if (req.method === 'HEAD') return res.end();
    pipeline(fs.createReadStream(file), res, () => { });
  });
}

/* ───── Downloads: single track (original bytes, real name) or zip (stored, no recompression) ───── */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crcUpdate = (crc, buf) => { let c = ~crc; for (let i = 0; i < buf.length; i++) c = CRC_T[(c ^ buf[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
const crcFile = file => new Promise((resolve, reject) => { let c = 0; fs.createReadStream(file).on('data', b => { c = crcUpdate(c, b); }).on('end', () => resolve(c)).on('error', reject); });

const cleanName = (s, fallback = 'Untitled') => (String(s || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^\.+/, '').replace(/[. ]+$/, '').trim().match(/^.{0,150}/u)[0]) || fallback; // /u: never cut an emoji in half
const disposition = name => `attachment; filename="${name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}`;
const trackFile = t => { const f = t && t.fileKey ? store.resolve(t.fileKey) : null; return f && fs.existsSync(f) ? f : null; };
const trackName = t => cleanName(t.title) + (path.extname(t.fileKey || '').toLowerCase());
function uniqueName(used, name) {
  let n = name, i = 2; const ext = path.extname(name), base = name.slice(0, name.length - ext.length);
  while (used.has(n.toLowerCase())) n = `${base} (${i++})${ext}`;
  used.add(n.toLowerCase()); return n;
}

async function sendZip(res, zipName, entries) { // entries: [{name: 'Folder/file.ext', data: Buffer}] or [{name, open: () => absPath}]
  // DOS dates only cover 1980–2107
  const dosDT = d => d.getFullYear() < 1980 ? { time: 0, date: 33 } : ({ time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() });
  res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': disposition(zipName), 'Cache-Control': 'no-store' });
  // Resolves when more can be written; rejects if the client has gone away.
  const write = buf => new Promise((resolve, reject) => {
    if (res.destroyed) return reject(new Error('Client disconnected'));
    if (res.write(buf)) return resolve();
    const done = () => { res.off('drain', done); res.off('close', done); res.destroyed ? reject(new Error('Client disconnected')) : resolve(); };
    res.on('drain', done); res.on('close', done);
  });
  // Zip64: values that don't fit in 32 bits are written as 0xFFFFFFFF and moved to an extra field.
  const MAX32 = 0xFFFFFFFF, cap = n => Math.min(n, MAX32);
  const extra64 = vals => {
    if (!vals.length) return Buffer.alloc(0);
    const x = Buffer.alloc(4 + vals.length * 8); x.writeUInt16LE(1, 0); x.writeUInt16LE(vals.length * 8, 2);
    vals.forEach((v, i) => x.writeBigUInt64LE(BigInt(v), 4 + i * 8)); return x;
  };
  let offset = 0; const central = [];
  for (const e of entries) {
    if (res.destroyed) throw new Error('Client disconnected');
    let st, file; try { file = e.open && e.open(); st = e.data ? { size: e.data.length, mtime: new Date() } : fs.statSync(file); } catch { continue; } // deleted since the list was built
    const x = extra64(st.size >= MAX32 ? [st.size, st.size] : []);
    const crc = e.data ? crcUpdate(0, e.data) : await crcFile(file), { time, date } = dosDT(st.mtime), nm = Buffer.from(e.name, 'utf8');
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(x.length ? 45 : 20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(0, 8); h.writeUInt16LE(time, 10); h.writeUInt16LE(date, 12);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(cap(st.size), 18); h.writeUInt32LE(cap(st.size), 22); h.writeUInt16LE(nm.length, 26); h.writeUInt16LE(x.length, 28);
    await write(h); await write(nm); await write(x);
    if (e.data) await write(e.data);
    else for await (const chunk of fs.createReadStream(e.open())) await write(chunk);
    central.push({ nm, crc, size: st.size, time, date, offset }); offset += 30 + nm.length + x.length + st.size;
  }
  let cdSize = 0;
  for (const c of central) {
    const h = Buffer.alloc(46), x = extra64([...(c.size >= MAX32 ? [c.size, c.size] : []), ...(c.offset >= MAX32 ? [c.offset] : [])]), ver = x.length ? 45 : 20;
    h.writeUInt32LE(0x02014b50, 0); h.writeUInt16LE(ver, 4); h.writeUInt16LE(ver, 6); h.writeUInt16LE(0x0800, 8); h.writeUInt16LE(0, 10); h.writeUInt16LE(c.time, 12); h.writeUInt16LE(c.date, 14);
    h.writeUInt32LE(c.crc, 16); h.writeUInt32LE(cap(c.size), 20); h.writeUInt32LE(cap(c.size), 24); h.writeUInt16LE(c.nm.length, 28); h.writeUInt16LE(x.length, 30); h.writeUInt32LE(cap(c.offset), 42);
    await write(h); await write(c.nm); await write(x); cdSize += 46 + c.nm.length + x.length;
  }
  const count = Math.min(central.length, 0xFFFF);
  if (count === 0xFFFF || offset >= MAX32 || cdSize >= MAX32) { // Zip64 end record + locator
    const z = Buffer.alloc(76), n = BigInt(central.length);
    z.writeUInt32LE(0x06064b50, 0); z.writeBigUInt64LE(44n, 4); z.writeUInt16LE(45, 12); z.writeUInt16LE(45, 14); z.writeBigUInt64LE(n, 24); z.writeBigUInt64LE(n, 32);
    z.writeBigUInt64LE(BigInt(cdSize), 40); z.writeBigUInt64LE(BigInt(offset), 48);
    z.writeUInt32LE(0x07064b50, 56); z.writeBigUInt64LE(BigInt(offset + cdSize), 64); z.writeUInt32LE(1, 72);
    await write(z);
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(count, 8); end.writeUInt16LE(count, 10); end.writeUInt32LE(cap(cdSize), 12); end.writeUInt32LE(cap(offset), 16);
  res.end(end);
}

async function handleDownload(u, res) {
  const db = await store.get();
  const tid = u.searchParams.get('track'), eid = u.searchParams.get('era'), aid = u.searchParams.get('artist');
  if (tid) {
    const t = db.tracks.find(x => x.id === tid), f = trackFile(t);
    if (!f) return send(res, 404, { error: 'No audio file for this track' });
    const st = fs.statSync(f);
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': st.size, 'Content-Disposition': disposition(trackName(t)), 'Cache-Control': 'no-store' });
    return pipeline(fs.createReadStream(f), res, () => { });
  }
  const collect = (tracks, prefix, used) => tracks.map(t => ({ t, file: trackFile(t) })).filter(x => x.file)
    .map(x => ({ name: prefix + uniqueName(used, trackName(x.t)), open: () => trackFile(x.t) }));
  if (eid) {
    const e = db.eras.find(x => x.id === eid); if (!e) return send(res, 404, { error: 'Era not found' });
    const entries = collect(db.tracks.filter(t => t.eraId === e.id), '', new Set());
    if (!entries.length) return send(res, 404, { error: 'No audio files in this era' });
    return sendZip(res, cleanName(e.title, 'Era') + '.zip', entries);
  }
  if (aid) {
    const a = db.artists.find(x => x.id === aid); if (!a) return send(res, 404, { error: 'Artist not found' });
    const folders = new Set(), entries = [];
    for (const e of db.eras.filter(x => x.artistId === a.id)) {
      const dir = uniqueName(folders, cleanName(e.title, 'Era'));
      entries.push(...collect(db.tracks.filter(t => t.artistId === a.id && t.eraId === e.id), dir + '/', new Set()));
    }
    const known = new Set(db.eras.filter(x => x.artistId === a.id).map(x => x.id));
    const loose = db.tracks.filter(t => t.artistId === a.id && !known.has(t.eraId));
    entries.push(...collect(loose, uniqueName(folders, 'Unsorted') + '/', new Set()));
    if (!entries.length) return send(res, 404, { error: 'No audio files for this artist' });
    return sendZip(res, cleanName(a.name, 'Artist') + '.zip', entries);
  }
  send(res, 400, { error: 'Specify track, era or artist' });
}

// Backup: ?mode=full → zip of the whole library; ?mode=json → the same folders with only the JSON files.
async function handleBackup(u, res) {
  const stamp = new Date().toISOString().slice(0, 10), full = u.searchParams.get('mode') === 'full';
  return sendZip(res, `localgrid-${full ? 'backup' : 'info'}-${stamp}.zip`, await store.backup(full));
}
// Export: one artist or era folder as stored, to import into another LocalGrid.
async function handleExport(u, res) {
  const r = await store.exportFolder({ artist: u.searchParams.get('artist'), era: u.searchParams.get('era') });
  if (!r) return send(res, 404, { error: 'Not found' });
  return sendZip(res, cleanName(r.title) + '.localgrid.zip', r.entries);
}

// Guests get a shared copy that is at most 30 s old, so many visitors don't each reread the library from disk.
let guestCopy = { at: 0, version: -1, body: '' };
async function guestState() {
  if (guestCopy.version !== store.version() || Date.now() - guestCopy.at > 30000) {
    const { warnings, ...lib } = await store.get(); // warnings are about folders on this machine
    guestCopy = { at: Date.now(), version: lib.version, body: JSON.stringify({ ...lib, session: { role: 'guest', auth: true, transcode: transcoder.available() } }) };
  }
  return guestCopy.body;
}

const server = http.createServer(async (req, res) => {
  try {
    let u, p; try { u = new URL(req.url, 'http://x'); p = decodeURIComponent(u.pathname); } catch { return send(res, 400, { error: 'Bad URL' }); }

    let guest = false;
    if (TOKEN) {
      const ip = req.socket.remoteAddress || '';
      if (p === '/login' && req.method === 'POST') {
        if (locked(ip)) return send(res, 429, loginPage('Too many attempts. Wait a minute.'), 'text/html; charset=utf-8');
        const given = new URLSearchParams((await readBody(req, 4096)).toString('utf8')).get('token') || '';
        if (!safeEq(given, TOKEN)) { noteFail(ip); return send(res, 401, loginPage('Wrong token.'), 'text/html; charset=utf-8'); }
        fails.delete(ip);
        res.writeHead(303, { Location: '/', 'Set-Cookie': `${COOKIE}=${SESSION}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${60 * 60 * 24 * 90}`, 'Cache-Control': 'no-store' });
        return res.end();
      }
      if (p === '/logout') { res.writeHead(303, { Location: '/', 'Set-Cookie': `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0` }); return res.end(); }
      if (p === '/login' && req.method === 'GET') return send(res, 200, loginPage(''), 'text/html; charset=utf-8');
      guest = GUESTS && !isAuthed(req);
      if (guest && !guestMay(req.method, p)) return send(res, 403, { error: 'Guests can only browse and listen. Sign in to make changes' });
      if (!guest && !isAuthed(req)) {
        if (/^\/(api|files|transcode)\//.test(p)) return send(res, 401, { error: 'Unauthorized' });
        return send(res, 401, loginPage(''), 'text/html; charset=utf-8');
      }
    }

    if (p === '/api/state' && req.method === 'GET') return send(res, 200, guest ? await guestState() : { ...await store.get(), session: { role: 'admin', auth: !!TOKEN, transcode: transcoder.available() } });
    if (p === '/api/state' && (req.method === 'PUT' || req.method === 'PATCH')) { // PUT: the whole library, PATCH: only the artists that changed
      const body = (await readBody(req, 100 * 1024 * 1024)).toString('utf8');
      let j; try { j = JSON.parse(body); } catch { return send(res, 400, { error: 'Invalid JSON' }); }
      if (!j || !Array.isArray(j.artists) || !Array.isArray(j.eras) || !Array.isArray(j.tracks) || (j.removed && !Array.isArray(j.removed))) return send(res, 400, { error: 'Invalid state' });
      const r = await (req.method === 'PUT' ? store.put(j) : store.patch(j));
      if (r.conflict) return send(res, 409, { error: 'Version conflict', version: r.version });
      return send(res, 200, r);
    }
    // Raw-body upload: POST /api/upload?kind=audio|images&ext=mp3&name=My%20Song → streams to data/incoming/.
    // The save that first references the file moves it into its artist or era folder.
    if (p === '/api/upload' && req.method === 'POST') {
      const kind = u.searchParams.get('kind');
      const ext = (u.searchParams.get('ext') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
      if (!KINDS.includes(kind)) return send(res, 400, { error: 'Bad kind' });
      if (ext === 'json' || ext === 'tmp') return send(res, 400, { error: 'Bad file type' });
      const up = store.newUpload(kind, u.searchParams.get('name'), ext), out = fs.createWriteStream(up.part);
      pipeline(req, out, err => {
        try { if (err) throw err; up.commit(); } catch { up.abort(); return send(res, 500, { error: 'Upload failed' }); }
        send(res, 200, { url: up.url, size: out.bytesWritten });
      });
      return;
    }
    if (p === '/api/cleanup' && req.method === 'POST') return send(res, 200, await store.cleanup(u.searchParams.get('dry') === '1'));
    if (p === '/api/backup' && req.method === 'GET') return await handleBackup(u, res);
    if (p === '/api/export' && req.method === 'GET') return await handleExport(u, res);
    if (p === '/api/download' && req.method === 'GET') return await handleDownload(u, res);
    if (p === '/api/file' && req.method === 'DELETE') {
      await store.remove(u.searchParams.get('url')); transcoder.forget(u.searchParams.get('url'));
      return send(res, 200, { ok: true });
    }
    if (p.startsWith('/files/') && (req.method === 'GET' || req.method === 'HEAD')) {
      const f = store.resolve(p); if (!f) return send(res, 404, { error: 'Not found' });
      return serveFile(req, res, f, 'public, max-age=31536000, immutable', true);
    }
    // The same audio as MP3, for browsers that can't play the original. The first request waits for the conversion.
    if (p.startsWith('/transcode/') && (req.method === 'GET' || req.method === 'HEAD')) {
      const src = store.resolve('/files/' + p.slice(11)); if (!src) return send(res, 404, { error: 'Not found' });
      let f; try { f = await transcoder.get(src); } catch (e) { console.warn(`Could not convert ${path.basename(src)}: ${e.message}`); return send(res, 500, { error: 'Conversion failed' }); }
      if (!f) return send(res, 404, { error: 'Conversion is not available' });
      return serveFile(req, res, f, 'public, max-age=31536000, immutable', true);
    }
    if (req.method === 'GET' || req.method === 'HEAD') {
      const rel = p === '/' ? 'index.html' : p.slice(1);
      const f = path.join(PUBLIC, rel);
      if (!f.startsWith(PUBLIC + path.sep)) return send(res, 403, { error: 'Forbidden' });
      return serveFile(req, res, f, 'no-cache');
    }
    send(res, 405, { error: 'Method not allowed' });
  } catch (e) {
    if (!res.destroyed) console.error(e);
    // Once headers are out the only honest failure is to drop the connection; otherwise the client waits forever.
    if (!res.headersSent) send(res, 500, { error: e.message }); else res.destroy();
  }
});

// Read the library before accepting requests: this also converts an old data/db.json and finishes an interrupted save.
Promise.all([transcoder.ready, store.get().catch(e => console.error(`Could not read the library: ${e.message}`))]).then(() => server.listen(PORT, HOST, () => {
  console.log(`LocalGrid running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}\nData: ${DATA}\nAuth: ${TOKEN ? 'ON (ACCESS_TOKEN)' : 'off'}${GUESTS ? ', guests can browse and listen' : ''}\nffmpeg: ${transcoder.available() ? 'found, audio a browser cannot play is converted' : 'not found (optional)'}`);
  if (!TOKEN && !['127.0.0.1', 'localhost', '::1'].includes(HOST)) console.warn('WARNING: listening on a non-local address with no ACCESS_TOKEN set — anyone who can reach this port has full access.');
}));
