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
// Throttle failed logins per IP: 5 failures → locked for a minute.
const fails = new Map();
const locked = ip => { const f = fails.get(ip); return f && f.n >= 5 && Date.now() - f.t < 60000; };
const noteFail = ip => { const f = fails.get(ip); fails.set(ip, { n: f && Date.now() - f.t < 60000 ? f.n + 1 : 1, t: Date.now() }); };
const loginPage = msg => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LocalGrid — Sign in</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#111;color:#eee;font:16px system-ui,sans-serif}form{display:flex;flex-direction:column;gap:12px;width:min(320px,86vw)}
input,button{padding:12px;border-radius:8px;border:1px solid #444;background:#1c1c1c;color:#eee;font:inherit}button{background:#3b82f6;border-color:#3b82f6;cursor:pointer}p{margin:0;color:#f87171;min-height:1em}</style></head>
<body><form method="POST" action="/login"><h2 style="margin:0">LocalGrid</h2><input type="password" name="token" placeholder="Access token" autofocus autocomplete="current-password"><button>Sign in</button><p>${msg || ''}</p></form></body></html>`;
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA, 'db.json');
const UPLOADS = path.join(DATA, 'uploads');
const KINDS = ['audio', 'images'];

for (const k of KINDS) fs.mkdirSync(path.join(UPLOADS, k), { recursive: true });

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

// Atomic JSON write (temp file + rename), serialized so concurrent saves can't interleave.
let writing = Promise.resolve();
const writeDB = text => {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, text); fs.renameSync(tmp, DB_FILE);
};
// Optimistic concurrency: db.json carries `version`; a PUT must send the version it last loaded.
// Check + write happen together inside the serialized chain so two tabs can't both pass the check.
const currentVersion = () => { try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')).version || 1; } catch { return 1; } };
const putState = j => (writing = writing.then(() => {
  const cur = currentVersion();
  if (j.version !== cur) return { conflict: true, version: cur };
  j.version = cur + 1;
  writeDB(JSON.stringify(j, null, 2));
  return { ok: true, version: j.version };
}));

// Resolve a "/files/<kind>/<name>" URL to a safe absolute path (or null).
function filePath(url) {
  const m = /^\/files\/(audio|images)\/([\w.-]+)$/.exec(url || '');
  if (!m || m[2].includes('..')) return null;
  return path.join(UPLOADS, m[1], m[2]);
}

// Orphan cleanup: delete files in data/uploads/ that no string in db.json references.
// Walks every string in the DB (not just known field names) so a new field can't cause data loss.
// Runs inside the `writing` chain so it can't interleave with a state save, and skips files younger than
// GRACE_MS: an upload lands on disk before the client's debounced save references it.
const GRACE_MS = 10 * 60 * 1000;
const cleanupUploads = dry => (writing = writing.then(() => {
  const db = fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) : {};
  const used = new Set();
  const walk = v => {
    if (typeof v === 'string') { const f = filePath(v); if (f) used.add(f); }
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(db);
  const removed = []; let bytes = 0, kept = 0;
  for (const kind of KINDS) {
    const dir = path.join(UPLOADS, kind);
    for (const name of fs.readdirSync(dir)) {
      const f = path.join(dir, name);
      let st; try { st = fs.statSync(f); } catch { continue; }
      if (!st.isFile()) continue;
      if (used.has(f) || Date.now() - st.mtimeMs < GRACE_MS) { kept++; continue; }
      if (!dry) { try { fs.unlinkSync(f); } catch { continue; } }
      removed.push(`/files/${kind}/${name}`); bytes += st.size;
    }
  }
  return { dryRun: !!dry, removed: removed.length, bytes, kept, files: removed };
}));

function serveFile(req, res, file, cache) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, { error: 'Not found' });
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const base = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': cache };
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range) {
      let start = range[1] === '' ? Math.max(0, st.size - +range[2]) : +range[1];
      let end = range[1] === '' || range[2] === '' ? st.size - 1 : Math.min(+range[2], st.size - 1);
      if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
      res.writeHead(206, { ...base, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
      return pipeline(fs.createReadStream(file, { start, end }), res, () => { });
    }
    res.writeHead(200, { ...base, 'Content-Length': st.size });
    pipeline(fs.createReadStream(file), res, () => { });
  });
}

/* ───── Downloads: single track (original bytes, real name) or zip (stored, no recompression) ───── */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crcUpdate = (crc, buf) => { let c = ~crc; for (let i = 0; i < buf.length; i++) c = CRC_T[(c ^ buf[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
const crcFile = file => new Promise((resolve, reject) => { let c = 0; fs.createReadStream(file).on('data', b => { c = crcUpdate(c, b); }).on('end', () => resolve(c)).on('error', reject); });

const cleanName = (s, fallback = 'Untitled') => (String(s || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^\.+/, '').replace(/[. ]+$/, '').trim().slice(0, 150)) || fallback;
const disposition = name => `attachment; filename="${name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}`;
const trackFile = t => { const f = t && t.fileKey ? filePath(t.fileKey) : null; return f && fs.existsSync(f) ? f : null; };
const trackName = t => cleanName(t.title) + (path.extname(t.fileKey || '').toLowerCase());
function uniqueName(used, name) {
  let n = name, i = 2; const ext = path.extname(name), base = name.slice(0, name.length - ext.length);
  while (used.has(n.toLowerCase())) n = `${base} (${i++})${ext}`;
  used.add(n.toLowerCase()); return n;
}

async function sendZip(res, zipName, entries) { // entries: [{name: 'Folder/file.ext', file: absPath}]
  const dosDT = d => ({ time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() });
  res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': disposition(zipName), 'Cache-Control': 'no-store' });
  const write = buf => res.write(buf) ? null : new Promise(r => res.once('drain', r));
  let offset = 0; const central = [];
  for (const e of entries) {
    const st = fs.statSync(e.file), crc = await crcFile(e.file), { time, date } = dosDT(st.mtime), nm = Buffer.from(e.name, 'utf8');
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(0, 8); h.writeUInt16LE(time, 10); h.writeUInt16LE(date, 12);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(st.size, 18); h.writeUInt32LE(st.size, 22); h.writeUInt16LE(nm.length, 26); h.writeUInt16LE(0, 28);
    await write(h); await write(nm);
    await new Promise((resolve, reject) => {
      const rs = fs.createReadStream(e.file);
      rs.on('data', c => { if (!res.write(c)) { rs.pause(); res.once('drain', () => rs.resume()); } });
      rs.on('end', resolve); rs.on('error', reject); res.on('close', () => rs.destroy());
    });
    central.push({ nm, crc, size: st.size, time, date, offset }); offset += 30 + nm.length + st.size;
  }
  let cdSize = 0;
  for (const c of central) {
    const h = Buffer.alloc(46);
    h.writeUInt32LE(0x02014b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(20, 6); h.writeUInt16LE(0x0800, 8); h.writeUInt16LE(0, 10); h.writeUInt16LE(c.time, 12); h.writeUInt16LE(c.date, 14);
    h.writeUInt32LE(c.crc, 16); h.writeUInt32LE(c.size, 20); h.writeUInt32LE(c.size, 24); h.writeUInt16LE(c.nm.length, 28); h.writeUInt32LE(c.offset, 42);
    await write(h); await write(c.nm); cdSize += 46 + c.nm.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length, 8); end.writeUInt16LE(central.length, 10); end.writeUInt32LE(cdSize, 12); end.writeUInt32LE(offset, 16);
  res.end(end);
}

async function handleDownload(u, res) {
  const db = fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) : { artists: [], eras: [], tracks: [] };
  const tid = u.searchParams.get('track'), eid = u.searchParams.get('era'), aid = u.searchParams.get('artist');
  if (tid) {
    const t = db.tracks.find(x => x.id === tid), f = trackFile(t);
    if (!f) return send(res, 404, { error: 'No audio file for this track' });
    const st = fs.statSync(f);
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': st.size, 'Content-Disposition': disposition(trackName(t)), 'Cache-Control': 'no-store' });
    return pipeline(fs.createReadStream(f), res, () => { });
  }
  const collect = (tracks, prefix, used) => tracks.map(t => ({ t, file: trackFile(t) })).filter(x => x.file)
    .map(x => ({ name: prefix + uniqueName(used, trackName(x.t)), file: x.file }));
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

// Backup: ?mode=db → just db.json; ?mode=full → zip of all of data/ (db.json + uploads, original bytes).
async function handleBackup(u, res) {
  const stamp = new Date().toISOString().slice(0, 10), full = u.searchParams.get('mode') === 'full';
  // Snapshot db.json inside the write chain so a concurrent save can't tear it (and the zip's CRC stays valid).
  const snap = path.join(require('os').tmpdir(), `localgrid-db-${crypto.randomUUID()}.json`);
  await (writing = writing.then(() => { if (fs.existsSync(DB_FILE)) fs.copyFileSync(DB_FILE, snap); else fs.writeFileSync(snap, '{}'); }));
  const cleanup = () => fs.unlink(snap, () => { });
  res.on('close', cleanup);
  if (!full) {
    const st = fs.statSync(snap);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': st.size, 'Content-Disposition': disposition(`localgrid-db-${stamp}.json`), 'Cache-Control': 'no-store' });
    return pipeline(fs.createReadStream(snap), res, () => { });
  }
  const entries = [{ name: 'data/db.json', file: snap }];
  for (const kind of KINDS) {
    const dir = path.join(UPLOADS, kind);
    for (const name of fs.readdirSync(dir)) {
      const f = path.join(dir, name);
      try { if (fs.statSync(f).isFile()) entries.push({ name: `data/uploads/${kind}/${name}`, file: f }); } catch { }
    }
  }
  return sendZip(res, `localgrid-backup-${stamp}.zip`, entries);
}

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x'); const p = decodeURIComponent(u.pathname);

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
      if (!isAuthed(req)) {
        if (p.startsWith('/api/') || p.startsWith('/files/')) return send(res, 401, { error: 'Unauthorized' });
        return send(res, 401, loginPage(''), 'text/html; charset=utf-8');
      }
    }

    if (p === '/api/state' && req.method === 'GET') {
      if (!fs.existsSync(DB_FILE)) return send(res, 200, { version: 1, artists: [], eras: [], tracks: [], settings: { compact: false } });
      const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); db.version = db.version || 1;
      return send(res, 200, db);
    }
    if (p === '/api/state' && req.method === 'PUT') {
      const body = (await readBody(req, 100 * 1024 * 1024)).toString('utf8');
      const j = JSON.parse(body);
      if (!Array.isArray(j.artists) || !Array.isArray(j.eras) || !Array.isArray(j.tracks)) return send(res, 400, { error: 'Invalid state' });
      const r = await putState(j);
      if (r.conflict) return send(res, 409, { error: 'Version conflict', version: r.version });
      return send(res, 200, r);
    }
    // Raw-body upload: POST /api/upload?kind=audio|images&ext=mp3  → streams straight to disk
    if (p === '/api/upload' && req.method === 'POST') {
      const kind = u.searchParams.get('kind');
      const ext = (u.searchParams.get('ext') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
      if (!KINDS.includes(kind)) return send(res, 400, { error: 'Bad kind' });
      const name = crypto.randomUUID() + (ext ? '.' + ext : '');
      const dest = path.join(UPLOADS, kind, name);
      const out = fs.createWriteStream(dest);
      pipeline(req, out, err => {
        if (err) { fs.unlink(dest, () => { }); return send(res, 500, { error: 'Upload failed' }); }
        send(res, 200, { url: `/files/${kind}/${name}`, size: out.bytesWritten });
      });
      return;
    }
    if (p === '/api/cleanup' && req.method === 'POST') return send(res, 200, await cleanupUploads(u.searchParams.get('dry') === '1'));
    if (p === '/api/backup' && req.method === 'GET') return await handleBackup(u, res);
    if (p === '/api/download' && req.method === 'GET') return await handleDownload(u, res);
    if (p === '/api/file' && req.method === 'DELETE') {
      const f = filePath(u.searchParams.get('url'));
      if (!f) return send(res, 400, { error: 'Bad path' });
      fs.unlink(f, () => send(res, 200, { ok: true }));
      return;
    }
    if (p.startsWith('/files/') && (req.method === 'GET' || req.method === 'HEAD')) {
      const f = filePath(p); if (!f) return send(res, 404, { error: 'Not found' });
      return serveFile(req, res, f, 'public, max-age=31536000, immutable');
    }
    if (req.method === 'GET' || req.method === 'HEAD') {
      const rel = p === '/' ? 'index.html' : p.slice(1);
      const f = path.join(PUBLIC, rel);
      if (!f.startsWith(PUBLIC + path.sep)) return send(res, 403, { error: 'Forbidden' });
      return serveFile(req, res, f, 'no-cache');
    }
    send(res, 405, { error: 'Method not allowed' });
  } catch (e) {
    console.error(e); if (!res.headersSent) send(res, 500, { error: e.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`LocalGrid running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}\nData: ${DATA}\nAuth: ${TOKEN ? 'ON (ACCESS_TOKEN)' : 'off'}`);
  if (!TOKEN && !['127.0.0.1', 'localhost', '::1'].includes(HOST)) console.warn('WARNING: listening on a non-local address with no ACCESS_TOKEN set — anyone who can reach this port has full access.');
});
