'use strict';
// LocalGrid storage — one folder per artist, one subfolder per era, media next to the JSON that describes it:
//
//   data/library.json                      settings, version
//   data/artists/<artist id>/artist.json   the artist, plus tracks that have no era
//   data/artists/<artist id>/photo-….jpg   artist photo, banner, audio of tracks without an era
//   data/artists/<artist id>/<era id>/era.json   the era and its tracks
//   data/artists/<artist id>/<era id>/…    cover art and audio of that era
//   data/incoming/                         uploads that no saved artist, era or track uses yet
//
// The rest of the app sees one state object ({artists, eras, tracks, settings, version}); this file splits and joins it.
// Every media file name is unique in the library, so its URL (/files/<name>) stays the same when the file changes folder.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ID = /^[\w-]{1,64}$/;                 // artist and era ids are folder names
const NAME = /^[A-Za-z0-9_-][\w.-]{0,199}$/; // media file names
const MEDIA = /\.(mp3|flac|wav|m4a|ogg|aac|opus|aiff?|jpe?g|png|gif|webp)$/i;
const GRACE_MS = 10 * 60 * 1000;            // an upload lands on disk before the save that references it

module.exports = function createStore(DATA) {
  const ARTISTS = path.join(DATA, 'artists'), INCOMING = path.join(DATA, 'incoming');
  const LIB = path.join(DATA, 'library.json'), JOURNAL = path.join(DATA, 'pending-save.json');
  const OLD_DB = path.join(DATA, 'db.json'), OLD_UPLOADS = path.join(DATA, 'uploads');
  for (const d of [ARTISTS, INCOMING]) fs.mkdirSync(d, { recursive: true });

  let files = new Map(); // media name → absolute path
  let mem = null;        // { version, settings, state, texts: Map(path under artists/ → JSON text), sums: Map(same path → hash of it), warnings }

  // Everything that touches the library runs one at a time. A failed task never blocks the ones after it.
  let chain = Promise.resolve();
  const enqueue = fn => { const p = chain.then(fn); chain = p.catch(() => { }); return p; };

  const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
  const writeAtomic = (f, text) => { fs.writeFileSync(f + '.tmp', text); fs.renameSync(f + '.tmp', f); };
  const list = dir => { try { return fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } };
  const rmdirIfEmpty = d => { try { fs.rmdirSync(d); } catch { } };
  const nameOf = url => { const m = /^\/files\/([^/]+)$/.exec(url || ''); return m && NAME.test(m[1]) ? m[1] : ''; };
  const urlOf = name => typeof name === 'string' && NAME.test(name) ? '/files/' + name : '';
  const resolve = url => files.get(nameOf(url)) || null;
  const sha = v => crypto.createHash('sha1').update(v).digest('hex');
  const setText = (rel, text) => { mem.texts.set(rel, text); mem.sums.set(rel, sha(text)); };
  // Built from per-file hashes, so a save only has to hash the files it wrote
  const digest = () => sha([...mem.sums].map(([k, v]) => k + ' ' + v).sort().join('\n'));
  const saveLib = () => writeAtomic(LIB, JSON.stringify({ format: 1, version: mem.version, settings: mem.settings, digest: digest() }, null, 2));

  /** "My Song (v2).mp3" → "My-Song-v2" */
  const slug = (s, fallback) => String(s || '').replace(/\.[a-z0-9]{1,8}$/i, '').replace(/-[0-9a-f]{8}$/, '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '') || fallback;

  /* ── State ⇄ folders ── */
  /** Which JSON files make up this state, and which folder (relative to artists/) each media file belongs in. */
  function split(state) {
    const texts = new Map(), place = new Map(), seen = new Set();
    const own = (url, dir) => { const n = nameOf(url); if (n && !place.has(n)) place.set(n, dir); return n; };
    const checkId = id => { if (typeof id !== 'string' || !ID.test(id)) throw new Error('Invalid artist or era id'); const k = id.toLowerCase(); if (seen.has(k)) throw new Error('Duplicate id ' + id); seen.add(k); };
    const trackOut = (t, dir) => { const { artistId, eraId, fileKey, ...rest } = t; return { ...rest, file: own(fileKey, dir) }; };
    const erasOf = new Map(), tracksOf = new Map();
    const push = (map, k, v) => map.has(k) ? map.get(k).push(v) : map.set(k, [v]);
    const eraOwner = new Map(state.eras.map(e => [e.id, e.artistId]));
    state.eras.forEach(e => push(erasOf, e.artistId, e));
    state.tracks.forEach(t => push(tracksOf, t.eraId && eraOwner.get(t.eraId) === t.artistId ? 'e/' + t.eraId : 'a/' + t.artistId, t));
    for (const a of state.artists) {
      checkId(a.id);
      const { image, banner, ...rest } = a;
      texts.set(a.id + '/artist.json', JSON.stringify({ format: 1, ...rest, image: own(image, a.id), banner: own(banner, a.id), tracks: (tracksOf.get('a/' + a.id) || []).map(t => trackOut(t, a.id)) }, null, 2));
      for (const e of erasOf.get(a.id) || []) {
        checkId(e.id);
        const dir = a.id + '/' + e.id, { artistId, cover, ...er } = e;
        texts.set(dir + '/era.json', JSON.stringify({ format: 1, ...er, cover: own(cover, dir), tracks: (tracksOf.get('e/' + e.id) || []).map(t => trackOut(t, dir)) }, null, 2));
      }
    }
    return { texts, place };
  }

  /** Read one artist folder. The folder name is the id. Throws if anything in it can't be understood. */
  function readArtist(id) {
    const out = { artist: null, eras: [], tracks: [], texts: new Map(), refs: [] }; // refs: [media name, folder]
    const read = rel => {
      const text = fs.readFileSync(path.join(ARTISTS, rel), 'utf8'); out.texts.set(rel, text);
      let j; try { j = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new Error(`${rel} is not valid JSON`); }
      if (!j || typeof j !== 'object' || (j.tracks && !Array.isArray(j.tracks))) throw new Error(`${rel} has an unexpected shape`);
      return j;
    };
    const media = (name, dir) => { const url = urlOf(name); if (url) out.refs.push([name, dir]); return url; };
    const addTracks = (ts, eraId, dir) => { for (const { file, ...t } of ts || []) { if (!ID.test(t.id || '')) throw new Error(`${dir} has a track without a valid id`); out.tracks.push({ ...t, title: String(t.title ?? ''), artistId: id, eraId, fileKey: media(file, dir) }); } };
    const { format, tracks, ...a } = read(id + '/artist.json');
    out.artist = { ...a, id, name: String(a.name ?? ''), image: media(a.image, id), banner: media(a.banner, id) };
    addTracks(tracks, null, id);
    for (const d of list(path.join(ARTISTS, id))) {
      if (!d.isDirectory() || !fs.existsSync(path.join(ARTISTS, id, d.name, 'era.json'))) continue;
      if (!ID.test(d.name)) throw new Error(`era folder "${d.name}" may only use letters, numbers, - and _`);
      const dir = id + '/' + d.name, { format: f, tracks: ts, ...e } = read(dir + '/era.json');
      out.eras.push({ ...e, id: d.name, artistId: id, title: String(e.title ?? ''), cover: media(e.cover, dir) });
      addTracks(ts, d.name, dir);
    }
    return out;
  }

  /** Read the whole library from disk. Folders that can't be read are reported and left exactly as they are. */
  function scan() {
    const state = { artists: [], eras: [], tracks: [] }, texts = new Map(), warnings = [], ids = new Set(), found = new Map(), dirs = [];
    for (const d of list(ARTISTS)) {
      if (!d.isDirectory() || !fs.existsSync(path.join(ARTISTS, d.name, 'artist.json'))) continue;
      let r;
      try {
        if (!ID.test(d.name)) throw new Error('the folder name may only use letters, numbers, - and _');
        r = readArtist(d.name);
        const mine = new Set();
        const claim = k => { if (ids.has(k) || mine.has(k)) throw new Error('it holds a copy of something already in the library. Use Import to add copies'); mine.add(k); };
        r.eras.forEach(e => claim('e/' + e.id)); r.tracks.forEach(t => claim('t/' + t.id));
        const own = new Map(r.refs.map(([n, dir]) => [n + '\0' + dir, [n, path.join(ARTISTS, dir, n)]]).filter(([, [, f]]) => fs.existsSync(f)));
        for (const [n] of own.values()) claim('f/' + n);
        mine.forEach(k => ids.add(k)); own.forEach(([n, f]) => found.set(n, f));
      } catch (e) { warnings.push(`Skipped folder artists/${d.name}: ${e.message}`); continue; }
      state.artists.push(r.artist); state.eras.push(...r.eras); state.tracks.push(...r.tracks);
      r.texts.forEach((v, k) => { texts.set(k, v); dirs.push(path.join(ARTISTS, path.dirname(k))); });
    }
    // Then everything else, for files that are not (yet) in the folder that references them
    for (const dir of [...dirs, INCOMING]) for (const f of list(dir)) if (f.isFile() && NAME.test(f.name) && !/\.(json|tmp)$/i.test(f.name) && !found.has(f.name)) found.set(f.name, path.join(dir, f.name));
    return { state, texts, warnings, found };
  }

  /**
   * Make the folders of the artists in `next` match it. JSON files listed in `known` that `next` no longer has are removed; every other
   * file is left alone, so `next` can be a part of the library, and folders added by hand are safe.
   */
  function apply(next, version, known) {
    const { texts, place } = split(next);
    for (const rel of texts.keys()) fs.mkdirSync(path.join(ARTISTS, path.dirname(rel)), { recursive: true });
    for (const [name, dir] of place) {
      const from = files.get(name), to = path.join(ARTISTS, dir, name); if (!from || from === to) continue;
      // A file that can't be moved right now (in use on Windows) still works where it is, and is tried again on the next save
      try { fs.renameSync(from, to); files.set(name, to); } catch (e) { console.warn(`Could not move ${name}: ${e.message}`); }
    }
    for (const [rel, text] of texts) if (mem.texts.get(rel) !== text) { writeAtomic(path.join(ARTISTS, rel), text); setText(rel, text); }
    const gone = known.filter(rel => !texts.has(rel) && mem.texts.has(rel)).sort((a, b) => b.length - a.length); // eras before their artist
    for (const rel of gone) {
      const f = path.join(ARTISTS, rel), dir = path.dirname(f), old = JSON.parse(mem.texts.get(rel).replace(/^\uFEFF/, ''));
      // Media nothing uses any more waits in incoming/ until the client or the cleanup deletes it
      for (const name of [old.image, old.banner, old.cover, ...(old.tracks || []).map(t => t.file)]) {
        if (!name || place.has(name) || !files.has(name) || path.dirname(files.get(name)) !== dir) continue;
        try { const to = path.join(INCOMING, name); fs.renameSync(files.get(name), to); files.set(name, to); } catch (e) { console.warn(`Could not move ${name}: ${e.message}`); }
      }
      try { fs.unlinkSync(f); } catch (e) { if (e.code !== 'ENOENT') throw e; }
      mem.texts.delete(rel); mem.sums.delete(rel); rmdirIfEmpty(dir);
    }
    for (const rel of texts.keys()) if (rel.endsWith('/artist.json')) rmdirIfEmpty(path.join(ARTISTS, path.dirname(rel)));
    mem.settings = next.settings || {}; mem.version = version;
    saveLib(); // last: its version is what marks the save as complete
  }

  /** (Re)read the library. Changes made outside the app get a new version, so an open tab can't overwrite them. */
  function load() {
    if (fs.existsSync(OLD_DB) && (!fs.existsSync(LIB) || !list(ARTISTS).some(d => fs.existsSync(path.join(ARTISTS, d.name, 'artist.json'))))) migrate();
    const fresh = !fs.existsSync(LIB), lib = fresh ? { version: 1, settings: { compact: false } } : readJson(LIB);
    const read = () => { const s = scan(); files = s.found; mem = { version: lib.version || 1, settings: lib.settings || {}, state: s.state, texts: new Map(), sums: new Map(), warnings: s.warnings }; s.texts.forEach((t, rel) => setText(rel, t)); };
    read();
    if (fs.existsSync(JOURNAL)) { // a save was cut short: finish it
      const j = readJson(JOURNAL);
      if (j.version === mem.version + 1) { apply(j.state, j.version, j.known); lib.version = mem.version; lib.settings = mem.settings; read(); lib.digest = digest(); }
      fs.unlinkSync(JOURNAL);
    }
    if (fresh) saveLib();
    else if (lib.digest !== digest()) { mem.version++; saveLib(); }
    mem.warnings.forEach(w => console.warn(w));
    return mem;
  }

  /** One-time move from the old layout (data/db.json + data/uploads/) into artist folders. Safe to repeat if interrupted. */
  function migrate() {
    const db = readJson(OLD_DB);
    if (!Array.isArray(db.artists) || !Array.isArray(db.eras) || !Array.isArray(db.tracks)) throw new Error('data/db.json is not a LocalGrid database');
    console.log('Moving the library into one folder per artist…');
    try { fs.unlinkSync(LIB); } catch { }
    files = scan().found;
    // File names are derived from the old ones, so a second run after an interruption finds what the first one moved
    const conv = (url, label) => {
      const m = /^\/files\/(audio|images)\/([\w.-]+)$/.exec(url || ''); if (!m || m[2].includes('..')) return url || '';
      const ext = path.extname(m[2]), base = path.basename(m[2], ext), sfx = /^[0-9a-f]{8}-/.test(base) ? base.slice(0, 8) : crypto.createHash('sha1').update(base).digest('hex').slice(0, 8);
      const name = `${slug(label, m[1] === 'audio' ? 'track' : 'image')}-${sfx}${ext}`, old = path.join(OLD_UPLOADS, m[1], m[2]);
      if (fs.existsSync(old)) files.set(name, old);
      return '/files/' + name;
    };
    const artists = db.artists.map(a => ({ ...a, image: conv(a.image, 'photo'), banner: conv(a.banner, 'banner') }));
    const have = new Set(artists.map(a => a.id)), lost = [...db.eras, ...db.tracks].filter(x => !have.has(x.artistId)); // left over from an artist that no longer exists
    const owner = id => ID.test(id || '') ? id : 'recovered';
    for (const id of new Set(lost.map(x => owner(x.artistId)))) artists.push({ id, name: 'Recovered', bio: 'Found without an artist when the library was converted.', image: '', banner: '', color: '' });
    const next = { artists, eras: db.eras.map(e => ({ ...e, artistId: owner(e.artistId), cover: conv(e.cover, 'cover') })),
      tracks: db.tracks.map(t => ({ ...t, artistId: owner(t.artistId), fileKey: conv(t.fileKey, t.fileName || t.title) })), settings: db.settings || { compact: false } };
    mem = { version: 0, settings: {}, state: null, texts: new Map(), sums: new Map(), warnings: [] };
    apply(next, (db.version || 1) + 1, []);
    fs.renameSync(OLD_DB, OLD_DB + '.bak');
    for (const d of [path.join(OLD_UPLOADS, 'audio'), path.join(OLD_UPLOADS, 'images'), OLD_UPLOADS]) rmdirIfEmpty(d);
    console.log(`Done: ${next.artists.length} artist(s), ${next.eras.length} era(s), ${next.tracks.length} track(s). The old database is kept as data/db.json.bak.`);
  }

  /* ── Public API ── */
  const current = () => ({ version: mem.version, ...mem.state, settings: mem.settings });

  /** The library as one object, freshly read from disk. */
  const get = () => enqueue(() => { load(); return { ...current(), warnings: mem.warnings }; });

  /** Save `next`, touching only the JSON files in `known` and the ones it needs itself. */
  function commit(next, known) {
    const version = mem.version + 1;
    for (const rel of split(next).texts.keys()) if (!mem.texts.has(rel) && fs.existsSync(path.join(ARTISTS, rel))) throw new Error(`The folder artists/${path.dirname(rel)} already exists. Refresh the page and try again`);
    writeAtomic(JOURNAL, JSON.stringify({ version, known, state: next }));
    apply(next, version, known);
    fs.unlinkSync(JOURNAL);
    return { ok: true, version };
  }
  const guarded = fn => j => enqueue(() => { if (!mem) load(); return j.version === mem.version ? fn(j) : { conflict: true, version: mem.version }; });

  /** Replace the whole library. It must carry the version it was based on. */
  const put = guarded(j => commit({ artists: j.artists, eras: j.eras, tracks: j.tracks, settings: j.settings }, [...mem.texts.keys()]));

  /** Save only some artists, each with all of its eras and tracks, and delete the artists in `removed`. Same version rule as put(). */
  const patch = guarded(j => {
    const ids = new Set(j.artists.map(a => a.id)), touched = new Set([...ids, ...(j.removed || [])]);
    if ([...j.eras, ...j.tracks].some(x => !ids.has(x.artistId))) throw new Error('Every era and track must come with its artist');
    return commit({ artists: j.artists, eras: j.eras, tracks: j.tracks, settings: j.settings || mem.settings }, [...mem.texts.keys()].filter(rel => touched.has(rel.slice(0, rel.indexOf('/')))));
  });

  /** Where to write a new upload. Call commit() once it is complete. */
  function newUpload(kind, label, ext) {
    let name; do name = `${slug(label, kind === 'audio' ? 'track' : 'image')}-${crypto.randomBytes(4).toString('hex')}${ext ? '.' + ext : ''}`; while (files.has(name));
    const file = path.join(INCOMING, name), part = file + '.tmp';
    return { part, url: '/files/' + name, commit: () => { fs.renameSync(part, file); files.set(name, file); }, abort: () => fs.unlink(part, () => { }) };
  }

  const remove = url => enqueue(() => {
    const name = nameOf(url), f = files.get(name); if (!f) return;
    try { fs.unlinkSync(f); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    files.delete(name); if (path.dirname(f) !== INCOMING) rmdirIfEmpty(path.dirname(f));
  });

  /** Delete audio and images in the library's folders that nothing references. */
  const cleanup = dry => enqueue(() => {
    load();
    // A skipped folder may use files we would take for unused
    if (mem.warnings.length) throw new Error(mem.warnings[0]);
    const { place } = split(current()), used = new Set([...place.keys()].map(n => files.get(n)));
    const removed = []; let bytes = 0, kept = 0;
    const dirs = [...new Set([...mem.texts.keys()].map(k => path.join(ARTISTS, path.dirname(k))))];
    const all = [...dirs.flatMap(d => list(d).filter(f => f.isFile() && MEDIA.test(f.name)).map(f => path.join(d, f.name))),
      ...[INCOMING, path.join(OLD_UPLOADS, 'audio'), path.join(OLD_UPLOADS, 'images')].flatMap(d => list(d).filter(f => f.isFile() && f.name !== '.gitkeep').map(f => path.join(d, f.name)))];
    for (const f of all) {
      let st; try { st = fs.statSync(f); } catch { continue; }
      if (used.has(f) || Date.now() - Math.max(st.mtimeMs, st.ctimeMs) < GRACE_MS) { kept++; continue; }
      if (!dry) { try { fs.unlinkSync(f); } catch { continue; } if (files.get(path.basename(f)) === f) files.delete(path.basename(f)); }
      removed.push(path.relative(DATA, f).split(path.sep).join('/')); bytes += st.size;
    }
    return { dryRun: !!dry, removed: removed.length, bytes, kept, files: removed };
  });

  // Zip entries: {name, data} for JSON (a snapshot) or {name, open} for media (looked up when its turn comes, as a save may move it meanwhile).
  const mediaEntry = (name, media) => ({ name, open: () => files.get(media) });
  /** An artist folder, or a single era folder, exactly as stored. */
  const exportFolder = ({ artist, era }) => enqueue(() => {
    load();
    const e = era && mem.state.eras.find(x => x.id === era), a = mem.state.artists.find(x => x.id === (e ? e.artistId : artist)); if (!a || (era && !e)) return null;
    const root = e ? `${a.id}/${e.id}` : a.id, strip = e ? a.id.length + 1 : 0, inside = p => p === root || p.startsWith(root + '/');
    const out = [];
    for (const [rel, text] of mem.texts) if (inside(path.posix.dirname(rel))) out.push({ name: rel.slice(strip), data: Buffer.from(text) });
    for (const [name, dir] of split(current()).place) if (inside(dir) && files.has(name)) out.push(mediaEntry(`${dir}/${name}`.slice(strip), name));
    return { title: e ? `${a.name} - ${e.title}` : a.name, entries: out };
  });
  /** Everything in data/, or only the JSON files. */
  const backup = full => enqueue(() => {
    load();
    const out = [{ name: 'data/library.json', data: fs.readFileSync(LIB) }];
    const walk = rel => { for (const d of list(path.join(ARTISTS, rel))) {
      const p = rel ? rel + '/' + d.name : d.name, f = path.join(ARTISTS, p);
      if (d.isDirectory()) walk(p);
      else if (!d.isFile() || d.name.endsWith('.tmp')) continue;
      else if (d.name.endsWith('.json')) out.push({ name: 'data/artists/' + p, data: fs.readFileSync(f) });
      else if (full) out.push(files.get(d.name) === f ? mediaEntry('data/artists/' + p, d.name) : { name: 'data/artists/' + p, open: () => f });
    } };
    walk(''); return out;
  });

  const version = () => mem ? mem.version : 0;
  return { version, get, put, patch, resolve, newUpload, remove, cleanup, exportFolder, backup };
};
