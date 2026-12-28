'use strict';
/* LocalGrid — local-first music archive. State is a JSON blob and uploads are files, both stored by server.js in data/. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

const I = {
  link: '<svg viewBox="0 0 24 24"><path d="M14 3v2h3.6l-9.8 9.8 1.4 1.4L19 6.4V10h2V3zM5 5h6V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6h-2v6H5z"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.5 6L18 18V6z"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24"><path d="M10.6 9.2 5.4 4 4 5.4l5.2 5.2zM14.5 4l2.5 2.5L4 19.6 5.4 21l13-13L21 10.5V4zm.5 11.4-1.4 1.4 3.4 3.4L14.5 20H21v-6.5l-2.5 2.5z"/></svg>',
  loop: '<svg viewBox="0 0 24 24"><path d="M7 7h10v3l4-4-4-4v3H5v6h2zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2z"/></svg>',
  queue: '<svg viewBox="0 0 24 24"><path d="M3 6h13v2H3zm0 5h13v2H3zm0 5h8v2H3zm14-1v6l5-3z"/></svg>',
  vol: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4z"/></svg>',
  mute: '<svg viewBox="0 0 24 24"><path d="M16.5 12A4.5 4.5 0 0 0 14 8v2.2l2.5 2.5zM19 12a7 7 0 0 1-.9 3.4l1.5 1.5A9 9 0 0 0 21 12a9 9 0 0 0-7-8.8v2.1a7 7 0 0 1 5 6.7zM4.3 3 3 4.3 7.7 9H3v6h4l5 5v-6.7l4.3 4.3a7 7 0 0 1-2.3 1.3v2.1a9 9 0 0 0 3.6-1.8l2.1 2.1 1.3-1.3L12 8zM12 4 9.9 6.1 12 8.2z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><path d="M11 7h2v2h-2zm0 4h2v6h-2zm1-9a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16z"/></svg>',
  dots: '<svg viewBox="0 0 24 24"><path d="M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>',
  search: '<svg viewBox="0 0 24 24"><path d="M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 14 15.5l.3.3v.8l5 5 1.5-1.5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"/></svg>',
  grid: '<svg viewBox="0 0 24 24"><path d="M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z"/></svg>',
  dense: '<svg viewBox="0 0 24 24"><path d="M3 3h5v5H3zm6.5 0h5v5h-5zM16 3h5v5h-5zM3 9.5h5v5H3zm6.5 0h5v5h-5zm6.5 0h5v5h-5zM3 16h5v5H3zm6.5 0h5v5h-5zm6.5 0h5v5h-5z"/></svg>',
  expand: '<svg viewBox="0 0 24 24"><path d="M4 4h6v2H6v4H4zm10 0h6v6h-2V6h-4zM4 14h2v4h4v2H4zm14 0h2v6h-6v-2h4z"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="m12 17.3 6.2 3.7-1.6-7L22 9.2l-7.2-.6L12 2 9.2 8.6 2 9.2l5.5 4.8-1.7 7z"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z"/></svg>',
  gear: '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  logo: '<svg viewBox="0 0 32 32"><path d="M4 4h11v11H4zM17 4h11v11H17zM4 17h11v11H4z" fill="#fff"/><rect x="17" y="17" width="11" height="11" fill="#6c8cff"/></svg>',
};

const BUCKETS = [['released', 'Released'], ['unreleased', 'Unreleased'], ['tracklist', 'Tracklist'], ['stems', 'Stems & Edits'], ['media', 'Media']];
const TABS = [['all', 'All'], ['unreleased', 'Unreleased'], ['released', 'Released'], ['grails', 'Best Of / Grails'], ['tracklist', 'Tracklists'], ['stems', 'Stems & Edits'], ['media', 'Media']];
const QUALITIES = ['', 'Lossless', 'CDQ', 'HQ', 'LQ', 'Snippet'];
const TYPES = ['', 'Leak', 'Demo', 'Stem', 'OG File', 'Studio', 'Live', 'Remix', 'Edit', 'Release'];

/* ───────────── Storage ───────────── */
let state = { artists: [], eras: [], tracks: [], settings: { compact: false } };
const SETTING_DEFAULTS = { gapless: true, crossfade: 0, autoNext: true, colorMode: 'track' };
/** Settings with defaults filled in (older saved libraries lack the newer keys). */
const S = () => ({ ...SETTING_DEFAULTS, ...state.settings });
/** Title colour per the "track title colour" setting: era = always the era's colour, track = the track's own colour, play = own colour, era colour while it's the current track. */
function ttColor(t, te = tEra(t)) {
  const m = S().colorMode;
  if (m === 'era') return te?.color || t.color || '';
  if (m === 'play') return cur === t.id ? (te?.color || t.color || '') : (t.color || '');
  return t.color || '';
}
/** What this visitor may do, from the server. Hiding buttons is only for looks: the server refuses changes from guests itself. */
let session = { role: 'admin', auth: false, transcode: false };
const isGuest = () => session.role === 'guest';
async function loadState() {
  const r = await fetch('/api/state'), j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error || 'Could not load data'), { server: true });
  const { warnings = [], session: ses, ...rest } = j; state = { ...state, ...rest }; session = { ...session, ...ses };
  if (isGuest()) try { state.settings = { ...state.settings, ...JSON.parse(localStorage.lgGuestSettings || '{}') }; } catch { }
  saved = snapshot(byArtist()); savedSettings = JSON.stringify(state.settings);
  warnings.forEach(w => { console.warn(w); toast('⚠ ' + w, 9000); });
}
let saveT = 0, saving = Promise.resolve();
let dirty = false, inflight = false, saveFailed = false, pendingDel = [];
// Only artists that changed are sent, each with its eras and tracks. `saved` holds what the server has (artist id → JSON), to compare with.
let saved = new Map(), savedSettings = '', dirtyAll = false, bigInflight = false; const dirtyIds = new Set();
const mark = id => {
  if (isGuest()) { if (id === '') localStorage.lgGuestSettings = JSON.stringify(state.settings); return; } // a guest's settings stay in their browser
  dirty = true; if (id === undefined) dirtyAll = true; else if (id) dirtyIds.add(id);
};
/**
 * save(): discrete actions (clicks, deletes, form submits), near-instant. Pass an artist id when nothing outside that artist changed,
 * or '' when only settings did, to skip comparing the rest; without one every artist is compared, so nothing can be missed.
 */
const save = (id, ms = 150) => { mark(id); clearTimeout(saveT); saveT = setTimeout(flush, ms); };
/** For sliders and per-keystroke inputs: longer debounce. */
const saveTyping = id => save(id, 700);
/** For imports: saves every couple of seconds while tracks keep coming, not once per track. */
const saveSoon = id => { mark(id); if (!saveT) saveT = setTimeout(flush, 2000); };
/** Artist id → [artist, its eras, its tracks] */
function byArtist() {
  const m = new Map(state.artists.map(a => [a.id, [a, [], []]]));
  for (const e of state.eras) m.get(e.artistId)?.[1].push(e);
  for (const t of state.tracks) m.get(t.artistId)?.[2].push(t);
  return m;
}
const snapshot = groups => new Map([...groups].map(([id, g]) => [id, JSON.stringify(g)]));
/** What has to be sent for the server to catch up; body is null when nothing changed. */
function pendingPatch() {
  const all = dirtyAll || pendingDel.length > 0; // files may only be deleted once every reference to them is known to be saved
  let groups;
  if (!all && dirtyIds.size <= 1) { const [id] = dirtyIds, a = artist(id); groups = new Map(a ? [[id, [a, state.eras.filter(e => e.artistId === id), state.tracks.filter(t => t.artistId === id)]]] : []); }
  else { groups = byArtist(); if (!all) for (const id of groups.keys()) if (!dirtyIds.has(id)) groups.delete(id); }
  const changed = [...snapshot(groups)].filter(([id, text]) => saved.get(id) !== text);
  const ids = new Set(state.artists.map(a => a.id)), removed = [...saved.keys()].filter(id => !ids.has(id)), settings = JSON.stringify(state.settings);
  const parts = changed.map(([id]) => groups.get(id));
  const body = changed.length || removed.length || settings !== savedSettings ? JSON.stringify({ version: state.version, settings: state.settings, removed,
    artists: parts.map(p => p[0]), eras: parts.flatMap(p => p[1]), tracks: parts.flatMap(p => p[2]) }) : null;
  return { body, changed, removed, settings, dels: pendingDel.length }; // dels: files queued later wait for the next save
}
const usedFiles = () => new Set([...state.artists.flatMap(a => [a.image, a.banner]), ...state.eras.map(e => e.cover), ...state.tracks.map(t => t.fileKey)]);
function flush() {
  clearTimeout(saveT); saveT = 0;
  // Body is built when the request actually fires, so it carries the latest server version.
  saving = saving.then(async () => {
    if (!dirty) return; // nothing changed: don't bump the version and make other tabs stale
    inflight = true;
    try {
      const p = pendingPatch(), used = pendingDel.length ? usedFiles() : null;
      dirty = dirtyAll = false; dirtyIds.clear();
      if (p.body) {
        const keepalive = fitsKeepalive(p.body); bigInflight = !keepalive;
        const r = await fetch('/api/state', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: p.body, keepalive });
        if (r.status === 409) return toast('Archive updated in another tab—refresh to avoid overwriting.');
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || '');
        state.version = (await r.json()).version;
        p.changed.forEach(([id, text]) => saved.set(id, text)); p.removed.forEach(id => saved.delete(id)); savedSettings = p.settings;
      }
      saveFailed = false;
      if (used) { // The saved library no longer mentions these files, so they can really go now.
        const checked = pendingDel.splice(0, p.dels); pendingDel.unshift(...checked.filter(u => used.has(u)));
        checked.filter(u => !used.has(u)).forEach(u => fetch('/api/file?url=' + encodeURIComponent(u), { method: 'DELETE' }).catch(() => { }));
      }
    } catch (e) { dirty = dirtyAll = saveFailed = true; toast('⚠ Failed to save to server' + (e instanceof TypeError || !e.message ? '' : ': ' + e.message), 5000); }
    finally { inflight = bigInflight = false; }
  });
  return saving;
}
/** Browsers let a request outlive the page only if its body is under 64 KB. */
const fitsKeepalive = body => new Blob([body]).size < 60000;
/** Upload a File/Blob to the server; resolves to its URL (/files/<name>). It moves into the artist's folder with the next save that uses it. */
async function uploadFile(kind, blob, name = '') {
  const ext = (name.match(/\.([a-z0-9]{1,8})$/i) || [, kind === 'images' ? 'jpg' : ''])[1];
  const r = await fetch(`/api/upload?kind=${kind}&ext=${encodeURIComponent(ext)}&name=${encodeURIComponent([...name].slice(0, 120).join(''))}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: blob });
  if (!r.ok) throw new Error('Upload failed'); return (await r.json()).url;
}
/** Delete an upload once a save that no longer references it has succeeded (see flush). Deleting right away would lose the file if that save is rejected. Call save() after. */
const delFile = url => { if (url && url.startsWith('/files/')) pendingDel.push(url); };

/* ───────────── Helpers ───────────── */
const artist = id => state.artists.find(a => a.id === id);
/** Lookup by id in a list that only ever grows by push() or is replaced: the index follows along instead of searching every time. */
function indexed(list) {
  let src = null, n = 0, map;
  return id => {
    const l = list(); if (l !== src || l.length < n) { src = l; n = 0; map = new Map(); }
    for (; n < l.length; n++) if (!map.has(l[n].id)) map.set(l[n].id, l[n]);
    return map.get(id);
  };
}
const era = indexed(() => state.eras);
/** A track's era, only if it really belongs to the same artist. */
const tEra = t => { const e = t && era(t.eraId); return e && e.artistId === t.artistId ? e : undefined; };
const track = indexed(() => state.tracks);
/** Has audio that can be played. A track marked Not available never does, it has links instead. */
const playable = t => !!(t && t.fileKey && !t.unavailable);
/** A web address that is safe to open, or ''. Links can come from imported folders, so javascript: and the like must not get through. */
const safeUrl = u => { try { const x = new URL(String(u).trim()); return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };
const linksOf = t => (Array.isArray(t.links) ? t.links : []).map(l => ({ url: safeUrl(l?.url), label: typeof l?.label === 'string' ? l.label : '' })).filter(l => l.url);
const linkName = l => l.label || new URL(l.url).hostname.replace(/^www\./, '');
const fmt = s => { if (!isFinite(s) || s == null) return '–:––'; s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const hue = str => { let h = 0; for (const c of str || '') h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const placeholder = (name, sq = true) => {
  const h = hue(name), ini = (name || '?').split(/\s+/).map(w => [...w][0] || '').slice(0, 2).join('').toUpperCase(); // by code point: half an emoji makes encodeURIComponent throw
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='hsl(${h},55%,38%)'/><stop offset='1' stop-color='hsl(${(h + 50) % 360},60%,20%)'/></linearGradient></defs><rect width='200' height='200' fill='url(#g)'/><text x='100' y='122' font-family='Arial' font-weight='800' font-size='72' fill='rgba(255,255,255,.75)' text-anchor='middle'>${esc(ini)}</text></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
};
const img = (src, name) => `<img src="${src || placeholder(name)}" alt="" draggable="false">`;
const artistImg = a => a.image || placeholder(a.name);
const cstyle = c => /^#[0-9a-f]{6}$/i.test(c || '') ? ` style="color:${c}"` : '';
const eraImg = e => e.cover || placeholder(e.title + 'e');

function toast(msg, ms = 2600) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; $('#toasts').append(t);
  setTimeout(() => t.remove(), ms);
}

/** Read an image File → downscaled JPEG data URL */
function readImage(file, max = 640) {
  if (/^image\/(gif|webp)$/.test(file.type)) return Promise.resolve(file); // keep animation intact
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => {
      const im = new Image();
      im.onload = () => {
        const sc = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); 
        let type = 'image/jpeg'; // JPEG has no transparency, so see-through PNGs would turn black
        if (file.type === 'image/png') { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) { type = 'image/png'; break; } }
        c.toBlob(b => b ? res(b) : rej(new Error('encode')), type, .86);
      };
      im.onerror = rej; im.src = fr.result;
    };
    fr.onerror = rej; fr.readAsDataURL(file);
  });
}

/** Dominant (saturation-weighted) color of an image URL */
const colorCache = new Map();
function dominant(src, fallbackKey) {
  const fb = `hsl(${hue(fallbackKey)},60%,55%)`;
  if (!src) return Promise.resolve(fb);
  if (colorCache.has(src)) return Promise.resolve(colorCache.get(src));
  return new Promise(res => {
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 32;
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 32, 32);
        const d = x.getImageData(0, 0, 32, 32).data; let r = 0, g = 0, b = 0, w = 0;
        for (let i = 0; i < d.length; i += 4) {
          const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
          const sat = mx ? (mx - mn) / mx : 0, wt = sat * sat * (mx / 255) + .01;
          r += d[i] * wt; g += d[i + 1] * wt; b += d[i + 2] * wt; w += wt;
        }
        const out = `rgb(${Math.round(r / w)},${Math.round(g / w)},${Math.round(b / w)})`;
        colorCache.set(src, out); res(out);
      } catch { res(fb); }
    };
    im.onerror = () => res(fb); im.src = src;
  });
}

function makeDrop(el, input, onFiles) {
  el.addEventListener('click', e => { if (e.target !== input) input.click(); });
  input.addEventListener('change', () => { if (input.files.length) onFiles([...input.files]); input.value = ''; });
  ['dragenter', 'dragover'].forEach(ev => el.addEventListener(ev, e => { e.preventDefault(); el.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => el.addEventListener(ev, e => { e.preventDefault(); el.classList.remove('over'); }));
  el.addEventListener('drop', e => { const f = [...e.dataTransfer.files]; if (f.length) onFiles(f); });
}

/* ───────────── Drawer / menu ───────────── */
let closeDrawerFn = null;
function openDrawer({ title, body, footer = '', cls = '' }) {
  closeDrawer();
  const root = $('#drawerRoot');
  root.innerHTML = `<div class="overlay"></div><aside class="drawer ${cls}" role="dialog" aria-label="${esc(title)}"><header><h3>${esc(title)}</h3><button class="icon-btn" data-close>${I.x}</button></header><div class="body">${body}</div>${footer ? `<footer>${footer}</footer>` : ''}</aside>`;
  const close = () => { root.innerHTML = ''; closeDrawerFn = null; };
  closeDrawerFn = close;
  $('.overlay', root).onclick = close; $('[data-close]', root).onclick = close;
  return $('.drawer', root);
}
const closeDrawer = () => closeDrawerFn && closeDrawerFn();

function openMenu(anchor, items) {
  if (!items.length) return;
  const root = $('#menuRoot'); const pt = anchor.getBoundingClientRect ? null : anchor; const r = pt ? null : anchor.getBoundingClientRect();
  root.innerHTML = `<div class="menu">${items.map((it, i) => `<button data-i="${i}" class="${it.danger ? 'danger' : ''}">${esc(it.label)}</button>`).join('')}</div>`;
  const m = $('.menu', root);
  if (pt) { // opened at the cursor (right-click)
    m.style.top = Math.max(8, Math.min(pt.y, innerHeight - m.offsetHeight - 8)) + 'px';
    m.style.left = Math.max(8, Math.min(pt.x, innerWidth - m.offsetWidth - 8)) + 'px';
  } else {
    m.style.top = Math.min(r.bottom + 4, innerHeight - m.offsetHeight - 100) + 'px';
    m.style.left = Math.max(8, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)) + 'px';
  }
  m.onclick = e => { const b = e.target.closest('button'); if (b) { root.innerHTML = ''; items[b.dataset.i].fn(); } };
  document.removeEventListener('click', closeMenu); // a listener left by an earlier menu would close this one at once
  setTimeout(() => document.addEventListener('click', closeMenu, { once: true }), 0);
}
/** Every external link goes through this warning. */
function leaveSite(url) {
  url = safeUrl(url); if (!url) return toast('That link is not valid');
  const dr = openDrawer({ title: 'You are leaving this site', cls: 'modal', body: `
    <p style="margin:0">This link goes to <b>${esc(new URL(url).hostname)}</b>, which is not part of LocalGrid. Only continue if you trust it.</p><div class="leave-url mono">${esc(url)}</div>`,
    footer: '<button class="btn" data-close2>Stay here</button><button class="btn primary" id="leaveOk">Continue</button>' });
  $('[data-close2]', dr).onclick = closeDrawer; $('#leaveOk', dr).focus();
  $('#leaveOk', dr).onclick = () => { closeDrawer(); window.open(url, '_blank', 'noopener,noreferrer'); };
}
/** The link button of a track that is not available: straight to the warning, or a choice first when there are several. */
function openLinks(t, anchor) {
  const ls = linksOf(t); if (!ls.length) return toast('Not available, and no link was added');
  if (ls.length === 1) return leaveSite(ls[0].url);
  openMenu(anchor, ls.map(l => ({ label: linkName(l), fn: () => leaveSite(l.url) })));
}
const closeMenu = () => { $('#menuRoot').innerHTML = ''; };

/* ───────────── Router + views ───────────── */
// q: home search. aq: artist page search, during which searchOpen (not openEras) says which eras are open.
const ui = { q: '', aq: '', tab: 'all', openEras: new Set(), searchOpen: null, openRows: new Set() };
const openSet = () => ui.aq.trim() ? ui.searchOpen : ui.openEras;
const route = () => { const m = location.hash.match(/^#\/artist\/(.+)$/); return m ? { name: 'artist', id: m[1] } : { name: 'home' }; };
window.addEventListener('hashchange', () => { closeFs(); ui.tab = 'all'; ui.aq = ''; ui.searchOpen = null; ui.openRows.clear(); blockH.clear(); window.scrollTo(0, 0); render(); });

function topbar(extra = '') {
  return `<div class="topbar glass">
    <div class="logo" data-home>${I.logo}<span>LocalGrid</span></div>
    <button class="icon-btn gear-btn" data-settings title="Settings" aria-label="Settings">${I.gear}</button>
    ${extra}${isGuest() ? '<a class="btn" href="/login">Sign in</a>' : session.auth ? '<a class="btn" href="/logout" id="signOut">Sign out</a>' : ''}</div>`;
}

function render() {
  blockObs?.disconnect(); blockObs = null;
  const r = route(), app = $('#app');
  if (r.name === 'artist' && artist(r.id)) renderArtist(app, artist(r.id));
  else { if (r.name === 'artist') { location.hash = '#/'; return; } renderHome(app); }
  $('[data-home]', app)?.addEventListener('click', () => location.hash = '#/');
  updatePlayingUI();
}

/** Artist id → {tracks, eras, unreleased}, counted in one pass. */
function allStats() {
  const m = new Map(state.artists.map(a => [a.id, { tracks: 0, eras: 0, unreleased: 0 }]));
  for (const e of state.eras) { const s = m.get(e.artistId); if (s) s.eras++; }
  for (const t of state.tracks) { const s = m.get(t.artistId); if (s) { s.tracks++; if (t.bucket === 'unreleased') s.unreleased++; } }
  return m;
}

/* ── Search: every word of the query has to be found, allowing for typos ── */
/** Lower case, without accents, apostrophes or punctuation. Text that is nothing but punctuation is kept as it is. */
const norm = s => { s = String(s ?? '').toLowerCase(); return s.normalize('NFKD').replace(/[\u0300-\u036f'’`]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().normalize('NFC') || s.trim(); };
const docs = new Map(); // text → its searchable forms, worked out once
function doc(s) {
  let d = docs.get(s);
  if (!d) { const text = norm(s), words = text.split(' '); docs.set(s, d = { text, joined: words.join(''), words, pairs: words.slice(1).map((w, i) => words[i] + w) }); }
  return d;
}
/** Typos needed to turn q into w or into the start of w (a word still being typed): wrong, missing, extra or swapped letters. More than max is Infinity. */
function typos(q, w, max) {
  if (w.length < q.length - max) return Infinity;
  let before, prev = Array.from({ length: Math.min(w.length, q.length + max) + 1 }, (_, j) => j);
  for (let i = 1; i <= q.length; i++) {
    const row = [i]; let low = i;
    for (let j = 1; j < prev.length; j++) {
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (q[i - 1] === w[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && q[i - 1] === w[j - 2] && q[i - 2] === w[j - 1]) d = Math.min(d, before[j - 2] + 1);
      row[j] = d; if (d < low) low = d;
    }
    if (low > max) return Infinity;
    before = prev; prev = row;
  }
  const best = Math.min(...prev);
  return best > max ? Infinity : best;
}
/** Short words and numbers have to be right, apart from two swapped letters ("teh") or a dropped double letter ("lop") in a three letter word. */
function wordTypos(q, w) {
  if (/^\d+$/.test(q) || q.length < 3) return Infinity;
  if (q.length > 3) return typos(q, w, q.length < 8 ? 1 : 2);
  const swapped = w.length === 3 && [q[1] + q[0] + q[2], q[0] + q[2] + q[1]].includes(w);
  const undoubled = w.length === 4 && [...q].some((c, i) => q.slice(0, i) + c + q.slice(i) === w); // "lop" for "loop"
  return swapped || undoubled ? 1 : Infinity;
}
/** A function giving the number of typos between the query and a title plus other text (rest is only asked for when needed): 0 is exact, Infinity no match. */
function matcher(query) {
  const words = norm(query).split(' ').map(q => ({ q, seen: new Map() }));
  const cost = ({ q, seen }, d) => {
    if (d.text.includes(q) || (q.length > 3 && d.joined.includes(q))) return 0;
    let best = Infinity;
    for (const list of q.length > 5 ? [d.words, d.pairs] : [d.words]) for (const w of list) {
      let c = seen.get(w); if (c === undefined) seen.set(w, c = wordTypos(q, w));
      if (c < best) best = c;
    }
    return best;
  };
  return (title, rest) => {
    const td = doc(title); let sum = 0, rd;
    for (const w of words) {
      let c = cost(w, td);
      if (c && rest) c = Math.min(c, cost(w, rd ??= doc(rest())));
      if ((sum += c) === Infinity) break;
    }
    return sum;
  };
}
/** Only the matches with the fewest typos, so near misses never pad out a search that found what was asked for. */
function closest(items, costOf) {
  let best = Infinity, out = [];
  for (const x of items) { const c = costOf(x); if (c < best) { best = c; out = []; } if (c === best && c < Infinity) out.push(x); }
  return { list: out, typos: out.length ? best : 0 };
}
const closeNote = '<p class="close-note">No exact match. Showing close matches.</p>';

/** Tracks matching the query by title, features, version, era or artist. Matches in the title come first. */
const MAX_HITS = 100;
function searchTracks(q) {
  const match = matcher(q), names = new Map(state.artists.map(a => [a.id, a.name])), nq = norm(q), out = [[], [], [], []];
  const found = closest(state.tracks, t => { const an = names.get(t.artistId); return an === undefined ? Infinity : match(t.title, () => [an, tEra(t)?.title, t.altTitles, t.features, t.version].join('\n')); });
  for (const t of found.list) { const title = doc(t.title).text; out[title === nq ? 0 : title.startsWith(nq) ? 1 : title.includes(nq) ? 2 : 3].push(t); }
  return { list: out.flat(), typos: found.typos };
}
/** An artist page's eras that match by name or year (with all their tracks) or hold matching tracks (with just those). */
function searchEras(q, groups) {
  const match = matcher(q);
  const scored = groups.map(g => ({ g, own: g.e ? match(g.e.title, () => [g.e.yearStart, g.e.yearEnd].join(' ')) : Infinity, ts: g.ts.map(t => match(t.title, () => [tEra(t)?.title, t.altTitles, t.features, t.version].join('\n'))) }));
  const best = scored.reduce((m, s) => s.ts.reduce((n, c) => Math.min(n, c), Math.min(m, s.own)), Infinity);
  const list = best === Infinity ? [] : scored.map(s => s.own === best ? s.g : { e: s.g.e, ts: s.g.ts.filter((t, i) => s.ts[i] === best) })
    .filter((g, i) => g.ts.length || (scored[i].own === best && ui.tab === 'all'));
  return { list, typos: list.length ? best : 0 };
}
/** Go to the artist page with this track in view. */
function revealTrack(t) {
  ui.openEras.add(tEra(t)?.id || 'none'); ui.reveal = t.id;
  const to = '#/artist/' + t.artistId; if (location.hash !== to) location.hash = to; else { ui.tab = 'all'; render(); }
}
function showRevealed(groups) {
  const id = ui.reveal; ui.reveal = null; if (!id) return;
  const g = groups.find(g => g.ts.some(t => t.id === id)); if (!g) return;
  const box = $(`.era[data-key="${g.e ? g.e.id : 'none'}"] .era-rows`), i = g.ts.findIndex(t => t.id === id), block = $(`.rows[data-from="${i - i % BLOCK}"]`, box);
  if (block && fillBlock(block)) updatePlayingUI();
  const row = $(`.row[data-tid="${id}"]`, box); if (!row) return;
  row.scrollIntoView({ block: 'center' }); row.parentElement.classList.add('found');
}

function renderHome(app) {
  const stats = allStats();
  const q = ui.q.trim().toLowerCase();
  const found = q ? searchTracks(q) : { list: [], typos: 0 }, hits = found.list.slice(0, MAX_HITS); shownIds = hits.map(t => t.id);
  const match = q && matcher(q), named = q ? closest(state.artists, a => match(a.name)) : { list: [...state.artists], typos: 0 };
  const list = named.list.sort((a, b) => a.name.localeCompare(b.name));
  app.innerHTML = `<div class="view">
    <div class="glow" style="--accent:#6c8cff;opacity:.5"></div>
    ${topbar(`<div class="search">${I.search}<input type="search" id="q" placeholder="Search artists, eras and tracks…" value="${esc(ui.q)}" autocomplete="off"><kbd>/</kbd></div>
      <button class="icon-btn" id="densityBtn" title="Toggle grid density">${state.settings.compact ? I.dense : I.grid}</button>
      ${isGuest() ? '' : `<button class="btn" id="backupBtn" title="Download a backup of your archive">Export Backup</button>
      <button class="btn" id="cleanBtn" title="Delete uploaded files no longer used by any artist or track">Clean unused files</button>
      <button class="btn" id="importBtn" title="Artist folders, music folders or a spreadsheet">Import</button>
      <button class="btn primary" id="addArtist">${I.plus} Add Artist</button>`}`)}
    <div class="page">
      ${(list.length ? named : found).typos ? closeNote : ''}
      ${list.length || !q ? `<h2>Artists <span style="color:var(--muted);font-weight:500">${list.length}</span></h2>` : ''}
      ${!list.length && hits.length ? '' : list.length ? `<div class="grid ${state.settings.compact ? 'compact' : ''}">${list.map(a => { const s = stats.get(a.id); return `
        <div class="acard" data-id="${a.id}"><div class="img">${img(a.image, a.name)}</div><b${cstyle(a.color)}>${esc(a.name)}</b>
        <small>${s.tracks} track${s.tracks === 1 ? '' : 's'} · ${s.eras} era${s.eras === 1 ? '' : 's'}</small></div>`; }).join('')}</div>`
      : `<div class="empty"><h3>${state.artists.length ? 'Nothing matches' : isGuest() ? 'Nothing here yet' : 'Your archive is empty'}</h3>
        <p>${state.artists.length ? 'Try a different search.' : isGuest() ? 'Check back later.' : 'Add an artist, create eras, then drop in your own audio files. Everything stays on this device.'}</p>
        ${state.artists.length || isGuest() ? '' : `<button class="btn primary" id="addArtist2">${I.plus} Add your first artist</button><button class="btn" id="sample">Load sample (no audio)</button>`}</div>`}
      ${hits.length ? `<h2 class="sr">Tracks <span style="color:var(--muted);font-weight:500">${found.list.length}</span></h2>${list.length && found.typos && !named.typos ? closeNote : ''}
        <div id="hits">${hits.map((t, i) => trackRow(t, i + 1, true)).join('')}</div>${found.list.length > hits.length ? `<p style="color:var(--muted)">Showing the first ${MAX_HITS}. Add another word to narrow it down.</p>` : ''}` : ''}
    </div></div>`;
  if (hits.length) { bindRows($('#hits')); updatePlayingUI(); }
  const q$ = $('#q'); q$.addEventListener('input', e => { ui.q = e.target.value; const p = e.target.selectionStart; renderHome(app); const n = $('#q'); n.focus(); n.setSelectionRange(p, p); bindHomeCommon(); });
  bindHomeCommon();
}
function bindHomeCommon() {
  if (!isGuest()) bindHomeEditing();
  bindHomeBrowsing();
}
function bindHomeEditing() {
  $('#addArtist').onclick = () => artistForm();
  $('#importBtn').onclick = ev => openMenu(ev.currentTarget, importMenuItems());
  $('#addArtist2') && ($('#addArtist2').onclick = () => artistForm());
  $('#sample') && ($('#sample').onclick = loadSample);
  $('#backupBtn').onclick = ev => openMenu(ev.currentTarget, [
    { label: 'Full backup — every artist folder (.zip)', fn: async () => { await flush(); toast('Preparing full backup…'); backup('full'); } },
    { label: 'Info only — no audio or images (.zip)', fn: async () => { await flush(); backup('json'); } }]);
  $('#cleanBtn').onclick = async () => {
    try {
      await flush(); // make sure the server's copy includes the latest edits before scanning
      const mb = n => (n / 1048576).toFixed(1) + ' MB';
      const post = async url => { const r = await fetch(url, { method: 'POST' }), j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
      const dry = await post('/api/cleanup?dry=1');
      if (!dry.removed) return toast('No unused files found');
      if (!confirm(`Permanently delete ${dry.removed} unused file(s), freeing ${mb(dry.bytes)}?`)) return;
      const r = await post('/api/cleanup');
      toast(`Deleted ${r.removed} unused file(s), freed ${mb(r.bytes)}`);
    } catch (e) { toast('Cleanup failed: ' + e.message, 6000); }
  };
}
function bindHomeBrowsing() {
  $('#densityBtn').onclick = () => { state.settings.compact = !state.settings.compact; save(''); render(); };
  $$('.acard').forEach(c => {
    c.onclick = () => location.hash = '#/artist/' + c.dataset.id;
    c.oncontextmenu = ev => { ev.preventDefault(); const a = artist(c.dataset.id); openMenu({ x: ev.clientX, y: ev.clientY }, [
      { label: 'Open', fn: () => location.hash = '#/artist/' + a.id }, ...(isGuest() ? [] : artistExportItems(a))]); };
  });
  $('[data-home]')?.addEventListener('click', () => location.hash = '#/');
}

function filterTracks(ts, tab) {
  switch (tab) {
    case 'grails': return ts.filter(t => t.grail);
    case 'all': return ts;
    default: return ts.filter(t => t.bucket === tab);
  }
}

function renderArtist(app, a) {
  const all = state.tracks.filter(t => t.artistId === a.id);
  const visible = filterTracks(all, ui.tab);
  const eras = state.eras.filter(e => e.artistId === a.id).sort((x, y) => (x.yearStart || 9999) - (y.yearStart || 9999) || x.title.localeCompare(y.title));
  const s = { tracks: all.length, eras: eras.length, unreleased: all.filter(t => t.bucket === 'unreleased').length };
  const groups = eras.map(e => ({ e, ts: [] })), groupOf = new Map(groups.map(g => [g.e.id, g])), loose = [];
  for (const t of visible) (groupOf.get(t.eraId)?.ts || loose).push(t);
  if (loose.length) groups.push({ e: null, ts: loose });

  app.innerHTML = `<div class="view ${a.banner ? 'hasbanner' : ''}" id="artistView">
    ${a.banner ? `<div class="banner"><img src="${a.banner}" alt="" draggable="false"></div>` : ''}
    <div class="glow" id="glow"></div>
    ${topbar(`<div class="search">${I.search}<input type="search" id="q" placeholder="Search eras and tracks…" aria-label="Search this artist’s eras and tracks" value="${esc(ui.aq)}" autocomplete="off"><kbd>/</kbd></div><button class="btn" id="back">← All artists</button>`)}
    <section class="hero">
      <div class="pic">${img(a.image, a.name)}</div>
      <div><div class="kicker">Artist archive</div><h1${cstyle(a.color)}>${esc(a.name)}</h1>
        <div class="stats"><div><b>${s.tracks}</b><span>Total tracks</span></div><div><b>${s.eras}</b><span>Eras</span></div><div><b>${s.unreleased}</b><span>Unreleased</span></div></div>
        ${a.bio ? `<p class="bio">${esc(a.bio)}</p>` : ''}
        ${isGuest() ? '' : `<div class="actions"><button class="btn primary" id="addEra">${I.plus} Add Era</button><button class="btn" id="addTrack">${I.plus} Add Track</button><button class="btn" id="batch">Batch Upload</button><button class="btn" id="importBtn">Import</button><button class="btn" id="exportBtn">Export</button><button class="btn" id="editArtist">Edit Artist</button></div>`}
      </div></section>
    <nav class="tabs glass" id="tabs">${TABS.map(([k, l]) => `<button class="tab ${ui.tab === k ? 'active' : ''}" data-tab="${k}">${l}<small>${filterTracks(all, k).length}</small></button>`).join('')}</nav>
    <div class="page" id="eras"></div>
  </div>`;

  // accent glow from artist image (era hover/open can retint)
  dominant(a.banner || a.image, a.name).then(c => $('#artistView')?.style.setProperty('--glow', c));

  $('#back').onclick = () => location.hash = '#/';
  if (!isGuest()) {
    $('#addEra').onclick = () => eraForm(a.id);
    $('#addTrack').onclick = () => trackForm({ artistId: a.id });
    $('#batch').onclick = () => batchForm(a.id);
    $('#importBtn').onclick = ev => openMenu(ev.currentTarget, importMenuItems(a.id));
    $('#editArtist').onclick = () => artistForm(a);
    $('#exportBtn').onclick = ev => openMenu(ev.currentTarget, artistExportItems(a));
    $('.hero', app).oncontextmenu = ev => { if (ev.target.closest('button')) return; ev.preventDefault(); openMenu({ x: ev.clientX, y: ev.clientY }, [
      ...artistExportItems(a), { label: 'Edit artist', fn: () => artistForm(a) }]); };
  }
  $$('#tabs .tab').forEach(b => b.onclick = () => { ui.tab = b.dataset.tab; ui.searchOpen = null; render(); });
  const draw = () => drawEras(a, groups, all.length);
  $('#q').addEventListener('input', e => {
    ui.aq = e.target.value; ui.searchOpen = null; draw(); updatePlayingUI();
    const top = $('#eras').offsetTop - 61 - $('#tabs').offsetHeight; if (scrollY > top) window.scrollTo(0, top); // results start just under the stuck tabs (their own offsetTop moves with them)
  });
  draw();
}
/** The era list of an artist page. Redrawn on its own while searching, so the search box keeps its focus. */
const AUTO_OPEN_ROWS = 400;
function drawEras(a, groups, total) {
  blockObs?.disconnect(); blockObs = null;
  const q = ui.aq.trim(), box = $('#eras');
  const found = q ? searchEras(q, groups) : { list: groups.filter(g => g.ts.length || (ui.tab === 'all' && g.e)), typos: 0 };
  const shown = found.list;
  shownIds = shown.flatMap(g => g.ts.map(t => t.id));
  if (q && !ui.searchOpen) { // open the results, as long as that doesn't mean drawing thousands of rows
    let rows = 0; ui.searchOpen = new Set();
    for (const g of shown) { rows += Math.min(g.ts.length, 3 * BLOCK); if (rows > AUTO_OPEN_ROWS && ui.searchOpen.size) break; ui.searchOpen.add(g.e ? g.e.id : 'none'); }
  }
  box.innerHTML = shown.length ? (found.typos ? closeNote : '') + shown.map(g => eraSection(g.e, g.ts, a)).join('') :
    `<div class="empty"><h3>${q ? 'Nothing matches' : total ? 'Nothing in this tab' : 'No eras or tracks yet'}</h3><p>${q ? (ui.tab === 'all' ? 'Try a different search.' : 'Try a different search, or the All tab.') : total ? 'Try another category.' : isGuest() ? 'Check back later.' : 'Create an era first, then add or batch-upload tracks into it.'}</p></div>`;
  bindEras(box, new Map(shown.map(g => [g.e ? g.e.id : 'none', g.ts])));
  showRevealed(shown);
}

function eraSection(e, ts, a) {
  const key = e ? e.id : 'none', open = openSet().has(key);
  const years = e ? (e.yearStart ? (e.yearEnd && e.yearEnd !== e.yearStart ? `${e.yearStart}–${e.yearEnd}` : e.yearStart) : 'Undated') : '';
  const head = e ? `<div class="era-head" data-era="${e.id}">
      <div class="cover">${img(e.cover, e.title + 'e')}</div>
      <div class="grow"><h3${cstyle(e.color)}>${esc(e.title)}</h3><div class="yr mono">${esc(years)} · ${ts.length} track${ts.length === 1 ? '' : 's'}</div>
      ${e.notes ? `<p class="lore">${esc(e.notes)}</p>` : ''}</div>
      ${isGuest() ? '' : `<button class="icon-btn" data-eramenu="${e.id}">${I.dots}</button>`}
      <span class="chev-wrap" title="Open / close">${I.chev.replace('<svg', '<svg class="chev"')}</span></div>`
    : `<div class="era-head"><div class="grow"><h3>Unsorted</h3><div class="yr">No era assigned · ${ts.length} tracks</div></div><span class="chev-wrap">${I.chev.replace('<svg', '<svg class="chev"')}</span></div>`;
  return `<section class="era ${open ? 'open' : ''}" data-key="${key}">${head}
    <div class="era-body"><div class="tl-head"><span>#</span><span></span><span>Title</span><span>Details</span><span>Date</span><span></span><span style="text-align:right">Time</span><span></span></div>
    <div class="era-rows">${open ? eraRows(ts, key) : ''}</div></div></section>`;
}
const eraRows = (ts, key) => ts.length > 3 * BLOCK ? blocks(ts, key) : ts.length ? ts.map((t, i) => trackRow(t, i + 1)).join('') : '<div class="feat" style="padding:16px 12px;color:var(--muted)">No tracks in this category.</div>';

/* ── Long eras: rows are drawn in blocks. Only blocks near the screen hold rows, the others are empty boxes of the same height ── */
const BLOCK = 50, NEAR = 1000; // px beyond the screen that stay drawn
let rowH = 54, blockObs = null;
const blockH = new Map(), blockOf = new WeakMap(); // last known heights; box → {ts, from, id}
const blockId = (key, from) => ui.tab + '/' + ui.aq.trim() + '/' + key + '/' + from;
const blockGuess = (id, n) => blockH.get(id) ?? n * rowH;
const blocks = (ts, key) => Array.from({ length: Math.ceil(ts.length / BLOCK) }, (_, i) => `<div class="rows" data-from="${i * BLOCK}" style="height:${blockGuess(blockId(key, i * BLOCK), Math.min(BLOCK, ts.length - i * BLOCK))}px"></div>`).join('');
function fillBlock(el) {
  const b = blockOf.get(el); if (!b || el.firstElementChild) return false;
  el.innerHTML = b.ts.slice(b.from, b.from + BLOCK).map((t, i) => trackRow(t, b.from + i + 1)).join('');
  el.style.height = ''; bindRows(el); return true;
}
function emptyBlock(el) {
  const b = blockOf.get(el); if (!b || !el.firstElementChild || el.contains(document.activeElement)) return;
  const h = el.getBoundingClientRect().height; // 0 while the era is closed
  if (h) { blockH.set(b.id, h); if (!$('.detail', el)) rowH = h / el.childElementCount; }
  el.style.height = (h || blockGuess(b.id, el.childElementCount)) + 'px'; el.textContent = '';
}
/** Start drawing the blocks of an open era, right away for those on screen. */
function watchBlocks(box, key, ts) {
  const els = $$('.rows', box); if (!els.length) return;
  els.forEach(el => blockOf.set(el, { ts, from: +el.dataset.from, id: blockId(key, +el.dataset.from) }));
  els.filter(el => { const r = el.getBoundingClientRect(); return r.bottom > -NEAR && r.top < innerHeight + NEAR; }).forEach(fillBlock);
  blockObs ||= new IntersectionObserver(list => {
    let drawn = false; for (const e of list) if (e.isIntersecting) drawn = fillBlock(e.target) || drawn; else emptyBlock(e.target);
    if (drawn) updatePlayingUI();
  }, { rootMargin: NEAR + 'px 0px' });
  els.forEach(el => blockObs.observe(el));
}

/** Order tracks so versions sit under their parent. A version is only nested when its parent is visible here and is itself top-level. */
function groupVersions(ts) {
  const byId = new Map(ts.map(t => [t.id, t])), kids = new Map();
  const isChild = t => { const p = t.parentId && byId.get(t.parentId); return !!p && !p.parentId; };
  ts.forEach(t => { if (isChild(t)) (kids.get(t.parentId) || kids.set(t.parentId, []).get(t.parentId)).push(t); });
  const out = []; let n = 0;
  ts.forEach(t => { if (isChild(t)) return; out.push({ t, n: ++n, child: false }); (kids.get(t.id) || []).forEach(c => out.push({ t: c, n: '↳', child: true })); });
  return out;
}
/** where: also show artist and era, for lists outside the artist page. */
function trackRow(t, n, where) {
  const te = tEra(t), ta = artist(t.artistId);
  const open = ui.openRows.has(t.id);
  const na = !!t.unavailable, feat = t.features ? 'feat. ' + esc(t.features) : '', from = where ? `<span class="where">${esc([ta?.name, te?.title].filter(Boolean).join(' · '))}</span>` : '';
  return `<div class="row-wrap ${open ? 'open' : ''} ${na ? 'na' : ''}" data-wid="${t.id}"><div class="row ${t.fileKey || na ? '' : 'nofile'}" data-tid="${t.id}">
    <div>${na ? `<button class="lbtn" data-links title="Not available here. Open a link" aria-label="Open link for ${esc(t.title)}">${I.link}</button>` : `<span class="num mono">${n}</span><button class="pbtn" data-play>${I.play}</button>`}</div>
    <div class="tcover">${img(te ? te.cover : ta?.image, (te?.title || ta?.name || '') + (te ? 'e' : ''))}</div>
    <div class="tcol"><div class="title"><span class="tt"${cstyle(ttColor(t, te))}>${esc(t.title)}</span>${t.grail ? `<span class="star" title="Grail">${I.star}</span>` : ''}</div><div class="feat">${[from, feat].filter(Boolean).join(' · ') || '&nbsp;'}</div></div>
    <div class="badges">${na ? '<span class="badge na-tag">Not available</span>' : ''}${t.version ? `<span class="badge v-tag">${esc(t.version)}</span>` : ''}${t.quality ? `<span class="badge q-${esc(t.quality)}">${esc(t.quality)}</span>` : ''}${t.type ? `<span class="badge t-tag">${esc(t.type)}</span>` : ''}</div>
    <div class="date mono">${esc(t.date || '')}</div>
    <button class="icon-btn" data-info title="Details">${I.info}</button>
    <div class="dur mono">${fmt(t.duration)}</div>
    <button class="icon-btn" data-menu>${I.dots}</button></div>
    ${open ? trackDetail(t) : ''}</div>`;
}
function trackDetail(t) {
  const f = (k, v) => v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>` : '';
  const sz = t.size ? (t.size / 1048576).toFixed(2) + ' MB' : '';
  const ls = linksOf(t);
  return `<dl class="detail">${f('Alternate titles', t.altTitles)}${f('Category', BUCKETS.find(b => b[0] === t.bucket)?.[1])}${f('Source', t.source)}${f('Notes', t.notes)}${ls.length ? `<div><dt>${ls.length === 1 ? 'Link' : 'Links'}</dt><dd>${ls.map(l => `<a href="${esc(l.url)}" data-ext rel="noopener noreferrer">${esc(linkName(l))}</a>`).join('<br>')}</dd></div>` : ''}${f('File', t.unavailable ? 'Not available' : t.fileName ? `${t.fileName}${sz ? ' · ' + sz : ''}` : 'No audio attached')}${f('File type', t.mime)}</dl>`;
}

/** tracks: era key → its tracks in this tab. A closed era has no rows in the page until it is opened. */
function bindEras(app, tracks) {
  $$('.era', app).forEach(sec => {
    const key = sec.dataset.key;
    const hd = $('.era-head', sec);
    hd.onclick = ev => { if (ev.target.closest('[data-eramenu]')) return; 
      if (openSet().has(key)) openSet().delete(key);
      else { openSet().add(key); const box = $('.era-rows', sec), fresh = !box.firstElementChild;
        if (fresh) { box.innerHTML = eraRows(tracks.get(key), key); bindRows(box); }
        sec.classList.add('open'); if (fresh) { watchBlocks(box, key, tracks.get(key)); updatePlayingUI(); }
        return;
      }
      sec.classList.remove('open'); };
    if (openSet().has(key)) watchBlocks($('.era-rows', sec), key, tracks.get(key));
    const em = $('[data-eramenu]', sec); if (em) em.onclick = ev => { ev.stopPropagation(); openMenu(em, eraMenuItems(era(em.dataset.eramenu))); };
    if (em) hd.oncontextmenu = ev => { ev.preventDefault(); openMenu({ x: ev.clientX, y: ev.clientY }, eraMenuItems(era(em.dataset.eramenu))); };
    const h = $('.era-head[data-era]', sec); if (h) {
      h.addEventListener('mouseenter', () => { const e = era(h.dataset.era); dominant(e.cover, e.title + 'e').then(c => $('#artistView')?.style.setProperty('--glow', c)); });
    }
  });
  bindRows(app);
}
function bindRows(root) {
  $$('.row', root).forEach(row => {
    const t = track(row.dataset.tid);
    const lb = $('[data-links]', row), pb = $('[data-play]', row);
    row.ondblclick = ev => { if (!ev.target.closest('button, .detail')) lb ? openLinks(t, lb) : playFromList(t.id); };
    if (lb) lb.onclick = ev => { ev.stopPropagation(); openLinks(t, lb); };
    if (pb) pb.onclick = () => (cur === t.id ? togglePlay() : playFromList(t.id));
    $('[data-info]', row).onclick = () => { ui.openRows.has(t.id) ? ui.openRows.delete(t.id) : ui.openRows.add(t.id); const w = row.parentElement; w.classList.toggle('open'); const ex = $('.detail', w); if (ex) ex.remove(); else w.insertAdjacentHTML('beforeend', trackDetail(t)); };
    $('[data-menu]', row).onclick = ev => { ev.stopPropagation(); openMenu(ev.currentTarget, trackMenuItems(t)); };
    row.oncontextmenu = ev => { ev.preventDefault(); openMenu({ x: ev.clientX, y: ev.clientY }, trackMenuItems(t)); };
    if (isGuest()) return;
    row.addEventListener('dragover', ev => { if ([...ev.dataTransfer.types].includes('Files')) { ev.preventDefault(); row.classList.add('over'); } });
    row.addEventListener('dragleave', () => row.classList.remove('over'));
    row.addEventListener('drop', ev => { ev.preventDefault(); row.classList.remove('over'); const f = ev.dataTransfer.files[0]; if (f) attachAudio(t, f); });
  });
}

/* ───────────── Downloads ───────────── */
async function download(query) {
  await flush(); // the server names and finds files from its saved copy
  const a = document.createElement('a'); a.href = '/api/download?' + query; a.download = ''; document.body.appendChild(a); a.click(); a.remove();
}
function backup(mode) {
  const a = document.createElement('a'); a.href = '/api/backup?mode=' + mode; a.download = ''; document.body.appendChild(a); a.click(); a.remove();
}
/** The artist's or era's own folder, zipped as it is on the server, for importing into another LocalGrid. */
async function exportFolder(query) {
  await flush();
  const a = document.createElement('a'); a.href = '/api/export?' + query; a.download = ''; document.body.appendChild(a); a.click(); a.remove();
}
const artistExportItems = a => [
  { label: 'Export artist folder (.zip)', fn: () => exportFolder('artist=' + encodeURIComponent(a.id)) },
  { label: 'Download music only (.zip)', fn: () => downloadArtist(a) }];
const importMenuItems = artistId => [
  { label: artistId ? 'LocalGrid era or artist folder / .zip' : 'LocalGrid artist folder / .zip', fn: () => archiveForm(artistId) },
  { label: 'Music folders', fn: () => folderForm(artistId) },
  { label: 'Spreadsheet (CSV)', fn: () => csvForm(artistId) }];
const hasAudio = ts => ts.some(t => t.fileKey);
function downloadTrack(t) { if (!t.fileKey) return toast('No audio file attached to this track'); download('track=' + encodeURIComponent(t.id)); }
function downloadEra(e) { if (!hasAudio(state.tracks.filter(t => t.eraId === e.id))) return toast('No audio files in this era'); download('era=' + encodeURIComponent(e.id)); }
function downloadArtist(a) { if (!hasAudio(state.tracks.filter(t => t.artistId === a.id))) return toast('No audio files for this artist'); download('artist=' + encodeURIComponent(a.id)); }

function trackMenuItems(t) {
  const go = route().name === 'home' ? [{ label: 'Show on artist page', fn: () => revealTrack(t) }] : [];
  const listen = t.unavailable ? linksOf(t).map(l => ({ label: 'Open ' + linkName(l), fn: () => leaveSite(l.url) }))
    : [{ label: 'Play next', fn: () => { queueInsertNext(t.id); } }, { label: 'Add to queue', fn: () => { queue.push(t.id); toast('Added to queue'); renderQueueIfOpen(); } }];
  if (isGuest()) return [...go, ...listen];
  return [...go, ...listen, ...(t.fileKey ? [{ label: 'Download', fn: () => downloadTrack(t) }] : []),
    { label: 'Edit track', fn: () => trackForm(t) }, { label: 'Add version of this track', fn: () => trackForm({ artistId: t.artistId, eraId: t.eraId, title: t.title, bucket: t.bucket }) }, { label: t.grail ? 'Remove from Grails' : 'Mark as Grail', fn: () => { t.grail = !t.grail; save(t.artistId); render(); } },
    { label: 'Delete track', danger: true, fn: () => deleteTrack(t) }];
}
function eraMenuItems(e) {
  return [
    { label: 'Export era folder (.zip)', fn: () => exportFolder('era=' + encodeURIComponent(e.id)) }, { label: 'Download music only (.zip)', fn: () => downloadEra(e) },
    { label: 'Edit era', fn: () => eraForm(e.artistId, e) }, { label: 'Add track here', fn: () => trackForm({ artistId: e.artistId, eraId: e.id }) },
    { label: 'Batch upload here', fn: () => batchForm(e.artistId, e.id) }, { label: 'Delete era', danger: true, fn: () => deleteEra(e) }];
}

/* ───────────── Mutations ───────────── */
async function deleteTrack(t) {
  if (!confirm(`Delete "${t.title}"?`)) return;
  if (cur === t.id) stopPlayer();
  if (spareId === t.id) dropSpare();
  delFile(t.fileKey);
  state.tracks.forEach(x => { if (x.parentId === t.id) x.parentId = null; });
  state.tracks = state.tracks.filter(x => x.id !== t.id); queue = queue.filter(i => i !== t.id); save(); render();
}
async function deleteEra(e) {
  const n = state.tracks.filter(t => t.eraId === e.id).length;
  if (!confirm(`Delete era "${e.title}"? ${n ? n + ' track(s) will become Unsorted.' : ''}`)) return;
  state.tracks.forEach(t => { if (t.eraId === e.id) t.eraId = null; });
  delFile(e.cover); state.eras = state.eras.filter(x => x.id !== e.id); save(); render();
}
async function deleteArtist(a) {
  if (!confirm(`Delete "${a.name}" and ALL their eras and tracks (including stored audio)?`)) return;
  for (const t of state.tracks.filter(t => t.artistId === a.id)) { delFile(t.fileKey); if (cur === t.id) stopPlayer(); if (spareId === t.id) dropSpare(); }
  for (const e of state.eras.filter(e => e.artistId === a.id)) delFile(e.cover);
  delFile(a.image); delFile(a.banner);
  state.tracks = state.tracks.filter(t => t.artistId !== a.id); state.eras = state.eras.filter(e => e.artistId !== a.id);
  state.artists = state.artists.filter(x => x.id !== a.id); queue = queue.filter(track); save(); closeDrawer(); location.hash = '#/'; render();
}

/* ───────────── Forms ───────────── */
function imageField(label, current, name, cls = '') {
  return `<div class="field"><label>${label} <span style="font-weight:400">(JPG, PNG, GIF, WebP)</span></label><div class="drop ${cls} ${current ? 'has' : ''}" id="${name}Drop">${current ? `<img src="${current}">` : 'Drag &amp; drop an image here, or click to browse'}<input type="file" accept="image/*"></div></div>`;
}
/** Color picker (native color wheel) + hex box + clear. Returns {html, get(dr)} */
function colorField(label, id, current) {
  const ok = /^#[0-9a-f]{6}$/i.test(current || '');
  return `<div class="field colorfield"><label>${label}</label><div class="crow">
    <input type="color" id="${id}" value="${ok ? current : '#ffffff'}" data-set="${ok ? 1 : 0}">
    <input type="text" id="${id}_hex" class="mono" maxlength="7" placeholder="Default (white)" value="${ok ? current : ''}">
    <button type="button" class="btn" id="${id}_clr">Reset</button><span class="csample" id="${id}_s"${cstyle(current)}>Preview</span></div></div>`;
}
function wireColor(dr, id) {
  const c = $('#' + id, dr), h = $('#' + id + '_hex', dr), s = $('#' + id + '_s', dr);
  const paint = v => { s.style.color = v || ''; };
  c.oninput = () => { h.value = c.value; c.dataset.set = 1; paint(c.value); };
  h.oninput = () => { let v = h.value.trim(); if (v && v[0] !== '#') v = '#' + v; if (/^#[0-9a-f]{6}$/i.test(v)) { c.value = v; c.dataset.set = 1; paint(v); } else if (!v) { c.dataset.set = 0; paint(''); } };
  $('#' + id + '_clr', dr).onclick = () => { h.value = ''; c.dataset.set = 0; paint(''); };
}
const getColor = (dr, id) => { const c = $('#' + id, dr); return c.dataset.set === '1' ? c.value : ''; };
/** Image drop zone. Picked images are only previewed; setter(blob) hands over the blob to upload on Save. */
function wireImage(dr, name, setter) {
  const el = $(`#${name}Drop`, dr);
  const handler = async files => {
    const f = files.find(f => f.type.startsWith('image/')); if (!f) return toast('That is not an image');
    let blob; try { blob = await readImage(f, name === 'bn' ? 1920 : 640); } catch { return toast('Could not read that image'); }
    setter(blob); const url = URL.createObjectURL(blob);
    let im = $('img', el);
    if (!im) { // swap the hint text for a preview; keep the input so its listeners aren't bound twice
      [...el.childNodes].forEach(n => { if (n.nodeName !== 'INPUT') n.remove(); });
      im = document.createElement('img'); el.prepend(im); el.classList.add('has');
    }
    im.src = url; im.style.opacity = '';
  };
  makeDrop(el, $('input', el), handler);
}
/** Upload a pending image blob (if any), replacing and deleting the old file. */
async function commitImage(blob, oldUrl, label) {
  if (!blob) return oldUrl;
  if (blob === 'clear') { delFile(oldUrl); return ''; }
  const ext = { 'image/gif': 'gif', 'image/webp': 'webp', 'image/png': 'png' }[blob.type] || 'jpg';
  const url = await uploadFile('images', blob, label + '.' + ext); delFile(oldUrl); return url;
}

const folderNote = dir => `<small style="color:var(--muted)">Stored in <span class="mono">data/artists/${esc(dir)}</span></small>`;

function artistForm(a) {
  let pending = null, pendingBn = null; const image = a?.image || '', banner = a?.banner || '';
  const dr = openDrawer({ title: a ? 'Edit Artist' : 'Add Artist', body: `
    ${imageField('Banner', banner, 'bn', 'wide')}
    ${banner ? '<button type="button" class="btn" id="bnClr" style="align-self:flex-start;margin-top:-8px">Remove banner</button>' : ''}
    ${imageField('Artist photo', image, 'img')}
    <div class="field"><label>Name</label><input type="text" id="f_name" value="${esc(a?.name)}" placeholder="Artist name"></div>
    ${colorField('Name color', 'f_color', a?.color)}
    <div class="field"><label>Bio / notes</label><textarea id="f_bio">${esc(a?.bio)}</textarea></div>
    ${a ? folderNote(a.id) : ''}`,
    footer: `${a ? '<button class="btn danger" id="del" style="margin-right:auto">Delete artist</button>' : ''}<button class="btn" data-close2>Cancel</button><button class="btn primary" id="ok">Save</button>` });
  wireImage(dr, 'img', b => pending = b); wireImage(dr, 'bn', b => pendingBn = b); wireColor(dr, 'f_color'); $('#f_name', dr).focus();
  if (a && banner) $('#bnClr', dr).onclick = () => { pendingBn = 'clear'; const im = $('#bnDrop img', dr); if (im) im.style.opacity = .15; toast('Banner will be removed when you press Save'); };
  $('[data-close2]', dr).onclick = closeDrawer;
  if (a) $('#del', dr).onclick = () => deleteArtist(a);
  $('#ok', dr).onclick = async () => {
    const name = $('#f_name', dr).value.trim(); if (!name) return toast('Name is required');
    $('#ok', dr).disabled = true;
    let img, bn; const discard = () => { if (img && img !== image) delFile(img); if (bn && bn !== banner) delFile(bn); save(); };
    try { img = await commitImage(pending, image, 'photo'); bn = await commitImage(pendingBn, banner, 'banner'); } catch { discard(); $('#ok', dr).disabled = false; return toast('Image upload failed'); }
    if (!dr.isConnected) return discard(); // cancelled while uploading
    const o = a || { id: uid() }; Object.assign(o, { name, bio: $('#f_bio', dr).value.trim(), image: img, banner: bn, color: getColor(dr, 'f_color') });
    if (!a) state.artists.push(o); save(); closeDrawer(); if (!a) location.hash = '#/artist/' + o.id; else render();
  };
}

function eraForm(artistId, e) {
  let pending = null; const cover = e?.cover || '';
  const dr = openDrawer({ title: e ? 'Edit Era' : 'Create Era', body: `
    ${imageField('Cover art', cover, 'cv')}
    <div class="field"><label>Era title</label><input type="text" id="f_title" value="${esc(e?.title)}" placeholder="e.g. The Early Sessions"></div>
    ${colorField('Title color', 'f_color', e?.color)}
    <div class="two"><div class="field"><label>Year start</label><input type="number" id="f_ys" value="${e?.yearStart || ''}" placeholder="2016"></div>
    <div class="field"><label>Year end</label><input type="number" id="f_ye" value="${e?.yearEnd || ''}" placeholder="2018"></div></div>
    <div class="field"><label>Lore / notes</label><textarea id="f_notes" rows="6">${esc(e?.notes)}</textarea></div>
    ${e ? folderNote(e.artistId + '/' + e.id) : ''}`,
    footer: `<button class="btn" data-close2>Cancel</button><button class="btn primary" id="ok">Save</button>` });
  wireImage(dr, 'cv', b => pending = b); wireColor(dr, 'f_color'); $('#f_title', dr).focus();
  $('[data-close2]', dr).onclick = closeDrawer;
  $('#ok', dr).onclick = async () => {
    const title = $('#f_title', dr).value.trim(); if (!title) return toast('Title is required');
    $('#ok', dr).disabled = true;
    let cv; try { cv = await commitImage(pending, cover, 'cover'); } catch { $('#ok', dr).disabled = false; return toast('Image upload failed'); }
    if (!dr.isConnected) { if (cv && cv !== cover) delFile(cv); return save(); } // cancelled while uploading
    const o = e || { id: uid(), artistId };
    Object.assign(o, { title, color: getColor(dr, 'f_color'), cover: cv, yearStart: +$('#f_ys', dr).value || null, yearEnd: +$('#f_ye', dr).value || null, notes: $('#f_notes', dr).value.trim() });
    if (!e) state.eras.push(o); save(); closeDrawer(); render();
  };
}

const opts = (arr, sel) => arr.map(v => { const [val, lab] = Array.isArray(v) ? v : [v, v || '—']; return `<option value="${esc(val)}" ${val === sel ? 'selected' : ''}>${esc(lab)}</option>`; }).join('');
const eraOpts = (artistId, sel) => `<option value="">— Unsorted —</option>` + state.eras.filter(e => e.artistId === artistId).sort((a, b) => (a.yearStart || 9999) - (b.yearStart || 9999)).map(e => `<option value="${e.id}" ${e.id === sel ? 'selected' : ''}>${esc(e.title)}</option>`).join('');
const probeDuration = file => new Promise(res => {
  const a = new Audio(), u = URL.createObjectURL(file); a.preload = 'metadata';
  a.onloadedmetadata = () => { res(isFinite(a.duration) ? a.duration : null); URL.revokeObjectURL(u); }; a.onerror = () => { res(null); URL.revokeObjectURL(u); }; a.src = u;
});
const stripExt = n => n.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/^\d+[\s.\-]+/, '').trim();

/* ── Metadata: filename conventions + embedded tags (ID3v2/ID3v1 for MP3, Vorbis comments for FLAC) ── */
const QUAL_ALIAS = { cdq: 'CDQ', hq: 'HQ', lq: 'LQ', lossless: 'Lossless', flac: 'Lossless', snippet: 'Snippet', snip: 'Snippet' };
const TYPE_ALIAS = { leak: 'Leak', leaked: 'Leak', demo: 'Demo', stem: 'Stem', stems: 'Stem', 'og file': 'OG File', og: 'OG File', ogf: 'OG File', studio: 'Studio', live: 'Live', remix: 'Remix', edit: 'Edit', release: 'Release', released: 'Release' };
// Parses names like "01 - Artist - Track Name (feat. X) [V2] [CDQ] [2019-04-12].mp3". Returns {artist, title, features, quality, type, date}
function parseFilename(name) {
  const out = { artist: '', title: '', features: '', quality: '', type: '', date: '' };
  let s = name.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
  s = s.replace(/^\d{1,3}\s*[-.)]\s+|^0\d{1,2}\s+(?=\D)/, '');
  const keep = [];
  s = s.replace(/[\[(]([^\[\]()]*)[\])]/g, (m, inner) => {
    const t = inner.trim(), k = t.toLowerCase().replace(/[.]/g, '');
    let f = t.match(/^(?:feat|ft|featuring|with|w\/)\.?\s+(.+)$/i);
    if (f) { out.features = out.features ? out.features + ', ' + f[1].trim() : f[1].trim(); return ' '; }
    if (QUAL_ALIAS[k]) { out.quality ||= QUAL_ALIAS[k]; return ' '; }
    if (TYPE_ALIAS[k]) { out.type ||= TYPE_ALIAS[k]; return ' '; }
    if (/^(19|20)\d\d([-./]\d{1,2}([-./]\d{1,2})?)?$/.test(t)) { out.date ||= t.replace(/[./]/g, '-'); return ' '; }
    return m; // unknown tag such as [V2] or (Remix) stays in the title
  });
  s = s.replace(/\s+(?:feat|ft|featuring)\.?\s+(.+)$/i, (m, f) => { out.features ||= f.trim(); return ''; });
  s = s.replace(/\s+/g, ' ').replace(/\s+([\])])/g, '$1').trim();
  const parts = s.split(/\s+[-–—]\s+/);
  if (parts.length > 1) { out.artist = parts.shift().trim(); s = parts.join(' - '); }
  out.title = s.trim();
  return out;
}
const readBuf = async (file, a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer());
function decodeText(bytes, enc) {
  if (!bytes.length) return '';
  const lbl = enc === 1 ? (bytes[0] === 0xFE && bytes[1] === 0xFF ? 'utf-16be' : 'utf-16le') : enc === 2 ? 'utf-16be' : enc === 3 ? 'utf-8' : 'windows-1252';
  if (enc === 1 && (bytes[0] === 0xFF || bytes[0] === 0xFE)) bytes = bytes.subarray(2);
  return new TextDecoder(lbl).decode(bytes).replace(/\0+$/, '').trim();
}
async function readID3v2(file) {
  const h = await readBuf(file, 0, 10);
  if (h[0] !== 0x49 || h[1] !== 0x44 || h[2] !== 0x33) return null;
  const ver = h[3], size = (h[6] << 21) | (h[7] << 14) | (h[8] << 7) | h[9];
  const b = await readBuf(file, 10, 10 + Math.min(size, 16 << 20)), tags = {};
  const idLen = ver === 2 ? 3 : 4, hdr = ver === 2 ? 6 : 10; let p = 0;
  while (p + hdr <= b.length && b[p] !== 0) {
    const id = String.fromCharCode(...b.subarray(p, p + idLen));
    const fs = ver === 2 ? (b[p + 3] << 16) | (b[p + 4] << 8) | b[p + 5]
      : ver === 4 ? (b[p + 4] << 21) | (b[p + 5] << 14) | (b[p + 6] << 7) | b[p + 7]
      : ((b[p + 4] << 24) | (b[p + 5] << 16) | (b[p + 6] << 8) | b[p + 7]) >>> 0;
    const d = b.subarray(p + hdr, p + hdr + fs); p += hdr + fs;
    if (!d.length) continue;
    if (/^(TIT2|TT2|TPE1|TP1|TYER|TYE|TDRC|TDRL|TORY)$/.test(id)) tags[id] = decodeText(d.subarray(1), d[0]).split('\0')[0];
    else if (/^(COMM|COM)$/.test(id) && d.length > 4) {
      const body = d.subarray(4), enc = d[0], wide = enc === 1 || enc === 2; let i = 0;
      while (i < body.length && !(body[i] === 0 && (!wide || (body[i + 1] === 0 && i % 2 === 0)))) i++;
      const txt = decodeText(body.subarray(i + (wide ? 2 : 1)), enc); if (txt && !tags.COMM) tags.COMM = txt;
    }
  }
  return { title: tags.TIT2 || tags.TT2, artist: tags.TPE1 || tags.TP1, year: tags.TDRC || tags.TDRL || tags.TYER || tags.TYE || tags.TORY, comment: tags.COMM };
}
async function readID3v1(file) {
  if (file.size < 128) return null;
  const b = await readBuf(file, file.size - 128, file.size);
  if (b[0] !== 0x54 || b[1] !== 0x41 || b[2] !== 0x47) return null;
  const f = (a, z) => decodeText(b.subarray(a, z), 0).split('\0')[0].trim(); // ID3v1.1 hides the track number after a NUL
  return { title: f(3, 33), artist: f(33, 63), year: f(93, 97), comment: f(97, 127) };
}
async function readFlac(file) {
  const h = await readBuf(file, 0, 4);
  if (String.fromCharCode(...h) !== 'fLaC') return null;
  let p = 4;
  for (let n = 0; n < 64 && p + 4 <= file.size; n++) {
    const bh = await readBuf(file, p, p + 4), type = bh[0] & 0x7F, last = bh[0] & 0x80, len = (bh[1] << 16) | (bh[2] << 8) | bh[3];
    if (type === 4) {
      const b = await readBuf(file, p + 4, p + 4 + Math.min(len, 4 << 20)), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), td = new TextDecoder();
      let i = 4 + dv.getUint32(0, true); const cnt = dv.getUint32(i, true); i += 4; const v = {};
      for (let c = 0; c < cnt && i + 4 <= b.length; c++) {
        const l = dv.getUint32(i, true); i += 4; const s = td.decode(b.subarray(i, i + l)); i += l;
        const eq = s.indexOf('='); if (eq > 0) { const k = s.slice(0, eq).toUpperCase(); v[k] ||= s.slice(eq + 1).trim(); }
      }
      return { title: v.TITLE, artist: v.ARTIST, year: v.DATE || v.YEAR, comment: v.COMMENT || v.DESCRIPTION };
    }
    if (last) break; p += 4 + len;
  }
  return null;
}
async function readTags(file) {
  try {
    if (/\.flac$/i.test(file.name)) return await readFlac(file);
    if (/\.mp3$/i.test(file.name) || !/\.\w+$/.test(file.name)) return (await readID3v2(file)) || (await readID3v1(file));
    return await readID3v2(file); // some wav/aiff/aac files carry ID3 too
  } catch { return null; }
}
// Combine embedded tags (preferred) with filename conventions. Returns fields ready to merge into a row.
async function fileMeta(file) {
  const fn = parseFilename(file.name), tg = await readTags(file) || {};
  const ym = (tg.year || '').match(/^(?:19|20)\d\d(?:-\d\d(?:-\d\d)?)?/);
  const tfn = tg.title ? parseFilename(tg.title + '.x') : null; // tag titles may also carry (feat. X) / [CDQ]
  const useTag = !!(tfn && tfn.title);
  const title = useTag ? (tfn.artist ? tfn.artist + ' - ' + tfn.title : tfn.title) : fn.title || stripExt(file.name);
  return { fnArtist: useTag ? '' : fn.artist, tagArtist: tg.artist || '', title, features: tfn?.features || fn.features, quality: tfn?.quality || fn.quality,
    type: tfn?.type || fn.type, date: ym ? ym[0] : fn.date, notes: tg.comment || '' };
}

/** Candidate parents: top-level tracks of the same artist, excluding self and tracks that already have versions of their own. */
function parentOpts(t) {
  const hasKids = new Set(state.tracks.filter(x => x.parentId).map(x => x.parentId));
  const ok = state.tracks.filter(x => x.artistId === t.artistId && x.id !== t.id && !x.parentId && !(t.id && hasKids.has(t.id)));
  return '<option value="">— None (standalone) —</option>' + ok.map(x => `<option value="${x.id}" ${x.id === t.parentId ? 'selected' : ''}>${esc(x.title)}${x.version ? ' · ' + esc(x.version) : ''}</option>`).join('');
}
function trackForm(t) {
  const isNew = !t.id; let file = null;
  const dr = openDrawer({ title: isNew ? 'Add Track' : 'Edit Track', body: `
    <div class="field"><label>Title</label><input type="text" id="f_title" value="${esc(t.title)}"></div>
    ${colorField('Title color', 'f_color', t.color)}
    <div class="field"><label>Featured artists</label><input type="text" id="f_feat" value="${esc(t.features)}" placeholder="Comma separated"></div>
    <div class="two"><div class="field"><label>Era</label><select id="f_era">${eraOpts(t.artistId, t.eraId)}</select></div>
    <div class="field"><label>Category</label><select id="f_bucket">${opts(BUCKETS, t.bucket || 'unreleased')}</select></div></div>
    <div class="two"><div class="field"><label>Quality</label><select id="f_q">${opts(QUALITIES, t.quality || '')}</select></div>
    <div class="field"><label>Type</label><select id="f_type">${opts(TYPES, t.type || '')}</select></div></div>
    <div class="two"><div class="field"><label>Leak date / recording year</label><input type="text" id="f_date" class="mono" value="${esc(t.date)}" placeholder="2019-04-12 or 2018"></div>
    <div class="field"><label>Duration (mm:ss)</label><input type="text" id="f_dur" class="mono" value="${t.duration ? fmt(t.duration) : ''}" placeholder="3:24"></div></div>
    <div class="two">
    <div class="field"><label>Version label</label><input type="text" id="f_ver" value="${esc(t.version)}" placeholder="v1 Demo, v2 OG File, v3 Master"></div></div>
    <div class="field"><label>Alternate titles</label><input type="text" id="f_alt" value="${esc(t.altTitles)}"></div>
    <div class="field"><label>Source</label><input type="text" id="f_src" value="${esc(t.source)}" placeholder="Where it came from"></div>
    <div class="field"><label>Notes</label><textarea id="f_notes">${esc(t.notes)}</textarea></div>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="f_grail" ${t.grail ? 'checked' : ''}> Best Of / Grail</label>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="f_na" ${t.unavailable ? 'checked' : ''}> Not available (show links instead of a play button)</label>
    <div class="field" id="f_linksBox"><label>Links</label><div id="f_links"></div><button type="button" class="btn" id="f_addLink">${I.plus} Add link</button></div>
    <div class="field" id="f_fileBox"><label>Audio file (optional · stored locally)</label><div class="drop" id="fileDrop"><span id="fileLbl">${t.fileName ? esc(t.fileName) + ' — drop to replace' : 'Drop an audio file, or click to browse'}</span><input type="file" accept="audio/*"></div></div>`,
    footer: `<button class="btn" data-close2>Cancel</button><button class="btn primary" id="ok">Save</button>` });
  const addLink = (l = {}) => {
    const d = document.createElement('div'); d.className = 'linkrow';
    d.innerHTML = `<input type="text" data-l="label" placeholder="Name (optional)" value="${esc(l.label)}"><input type="text" data-l="url" inputmode="url" placeholder="https://…" value="${esc(l.url)}"><button type="button" class="icon-btn" title="Remove link" aria-label="Remove link">${I.x}</button>`;
    $('button', d).onclick = () => d.remove(); $('#f_links', dr).append(d); return d;
  };
  (Array.isArray(t.links) ? t.links : []).forEach(addLink);
  const naBox = $('#f_na', dr), showNa = () => { $('#f_linksBox', dr).hidden = !naBox.checked; $('#f_fileBox', dr).hidden = naBox.checked; if (naBox.checked && !$('.linkrow', dr)) addLink(); };
  naBox.onchange = showNa; showNa(); $('#f_addLink', dr).onclick = () => $('[data-l=url]', addLink()).focus();
  makeDrop($('#fileDrop', dr), $('#fileDrop input', dr), async fs => {
    file = fs.find(f => f.type.startsWith('audio/') || /\.(mp3|flac|wav|m4a|ogg|aac|opus|aiff?)$/i.test(f.name)); if (!file) return toast('Not an audio file');
    $('#fileLbl', dr).textContent = file.name;
    const m = await fileMeta(file), set = (id, v) => { const el = $(id, dr); if (v && !el.value) el.value = v; };
    set('#f_title', m.fnArtist ? m.fnArtist + ' - ' + m.title : m.title); set('#f_feat', m.features); set('#f_q', m.quality); set('#f_type', m.type); set('#f_date', m.date); set('#f_notes', m.notes);
    const d = await probeDuration(file); if (d) $('#f_dur', dr).value = fmt(d);
  });
  $('[data-close2]', dr).onclick = closeDrawer; wireColor(dr, 'f_color'); $('#f_title', dr).focus();
  $('#ok', dr).onclick = async () => {
    const title = $('#f_title', dr).value.trim(); if (!title) return toast('Title is required');
    const ds = $('#f_dur', dr).value.trim(), dm = ds.match(/^(\d+):([0-5]?\d)$/);
    if (ds && !dm) return toast('Duration should look like 3:24');
    const unavailable = naBox.checked, links = [];
    for (const d of $$('.linkrow', dr)) {
      const raw = $('[data-l=url]', d).value.trim(), label = $('[data-l=label]', d).value.trim(); if (!raw) { if (label) return toast(`Add an address for "${label}"`); continue; }
      const url = safeUrl(/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^[\w.-]+:\d+(\/|$)/.test(raw) ? raw : 'https://' + raw); if (!url) return toast('Links must be web addresses, like https://example.com');
      links.push({ url, label });
    }
    if (unavailable) file = null;
    // Upload first: a failed or cancelled upload must not leave half-applied edits on the track.
    let url = '';
    if (file) {
      $('#ok', dr).disabled = true; $('#ok', dr).textContent = 'Uploading…';
      try { url = await uploadFile('audio', file, file.name); }
      catch { $('#ok', dr).disabled = false; $('#ok', dr).textContent = 'Save'; return toast('Audio upload failed'); }
      if (!dr.isConnected) { delFile(url); return save(); }
    }
    const o = isNew ? { id: uid(), artistId: t.artistId } : t;
    Object.assign(o, { title, color: getColor(dr, 'f_color'), features: $('#f_feat', dr).value.trim(), eraId: $('#f_era', dr).value || null, parentId: null, version: $('#f_ver', dr).value.trim(), bucket: $('#f_bucket', dr).value, quality: $('#f_q', dr).value, type: $('#f_type', dr).value,
      date: $('#f_date', dr).value.trim(), duration: dm ? +dm[1] * 60 + +dm[2] : null, altTitles: $('#f_alt', dr).value.trim(), source: $('#f_src', dr).value.trim(), notes: $('#f_notes', dr).value.trim(), grail: $('#f_grail', dr).checked, unavailable, links });
    if (unavailable) { if (cur === o.id) stopPlayer(); if (spareId === o.id) dropSpare(); }
    if (url) setAudioFile(o, url, file);
    if (isNew) state.tracks.push(o); save(); closeDrawer(); render(); if (cur === o.id) updatePlayerMeta();
  };
}

function batchForm(artistId, eraId = '') {
  let rows = [];
  const dr = openDrawer({ title: 'Batch Upload Tracks', cls: 'wide', body: `
    <div class="two" style="grid-template-columns:1fr 1fr 1fr">
      <div class="field"><label>Artist</label><select id="b_artist">${state.artists.map(a => `<option value="${a.id}" ${a.id === artistId ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Era</label><select id="b_era"></select></div>
      <div class="field"><label>Category</label><select id="b_bucket">${opts(BUCKETS, 'unreleased')}</select></div></div>
    <div class="drop" id="bDrop">Drop multiple audio files here, or click to browse<input type="file" accept="audio/*" multiple></div>
    <div id="bTable"></div>`,
    footer: `<span id="bCount" style="margin-right:auto;color:var(--muted);align-self:center"></span><button class="btn" data-close2>Cancel</button><button class="btn primary" id="ok">Import tracks</button>` });
  const fillEras = () => { $('#b_era', dr).innerHTML = eraOpts($('#b_artist', dr).value, eraId); };
  fillEras(); $('#b_artist', dr).onchange = () => { eraId = ''; fillEras(); };
  const draw = () => {
    $('#bCount', dr).textContent = rows.length ? `${rows.length} file(s)` : '';
    $('#bTable', dr).innerHTML = rows.length ? `<table class="btable"><thead><tr><th>Title</th><th>Featured</th><th>Quality</th><th>Type</th><th>Date</th><th>Time</th><th></th></tr></thead><tbody>${rows.map((r, i) => `<tr data-i="${i}">
      <td><input type="text" data-k="title" value="${esc(r.title)}"></td><td><input type="text" data-k="features" value="${esc(r.features)}"></td>
      <td><select data-k="quality">${opts(QUALITIES, r.quality)}</select></td><td><select data-k="type">${opts(TYPES, r.type)}</select></td>
      <td><input type="text" class="mono" data-k="date" value="${esc(r.date)}" style="width:100px"></td><td class="mono" style="color:var(--muted)">${fmt(r.duration)}</td>
      <td><button class="icon-btn" data-rm>${I.x}</button></td></tr>`).join('')}</tbody></table>` : '';
    $$('tr[data-i]', dr).forEach(tr => { const r = rows[tr.dataset.i];
      $$('[data-k]', tr).forEach(inp => inp.oninput = () => r[inp.dataset.k] = inp.value);
      $('[data-rm]', tr).onclick = () => { rows.splice(tr.dataset.i, 1); draw(); }; });
  };
  makeDrop($('#bDrop', dr), $('#bDrop input', dr), async fs => {
    const audio = fs.filter(f => f.type.startsWith('audio/') || /\.(mp3|flac|wav|m4a|ogg|aac|opus|aiff?)$/i.test(f.name));
    if (audio.length < fs.length) toast(`${fs.length - audio.length} non-audio file(s) skipped`);
    audio.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const first = rows.length, metas = await Promise.all(audio.map(fileMeta));
    // "Artist - Title": drop the artist prefix when it is the selected artist or shared by several files in this drop
    const aname = (state.artists.find(a => a.id === $('#b_artist', dr).value)?.name || '').toLowerCase();
    const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    const counts = {}; metas.forEach(m => { if (m.fnArtist) counts[norm(m.fnArtist)] = (counts[norm(m.fnArtist)] || 0) + 1; });
    audio.forEach((f, i) => {
      const m = metas[i], n = norm(m.fnArtist || ''); let title = m.title;
      if (m.fnArtist && !(n && (norm(aname).includes(n) || n.includes(norm(aname)) && aname || counts[n] > 1))) title = m.fnArtist + ' - ' + title;
      rows.push({ file: f, title, features: m.features, quality: m.quality, type: m.type, date: m.date, notes: m.notes, duration: null });
    });
    const found = metas.filter(m => m.tagArtist || m.notes || m.features || m.quality || m.type || m.date).length;
    if (found) toast(`Read metadata from ${found} of ${audio.length} file(s)`);
    draw(); for (const r of rows) if (r.duration == null) probeDuration(r.file).then(d => { r.duration = d; if (!dr.isConnected) return; const i = rows.indexOf(r); const c = $(`tr[data-i="${i}"] td:nth-child(6)`, dr); if (c) c.textContent = fmt(d); });
  });
  $('[data-close2]', dr).onclick = closeDrawer;
  $('#ok', dr).onclick = async () => {
    if (!rows.length) return toast('Add some files first'); const aid = $('#b_artist', dr).value; if (!aid) return toast('Create an artist first');
    const eid = $('#b_era', dr).value || null, bucket = $('#b_bucket', dr).value;
    $('#ok', dr).disabled = true; $('#ok', dr).textContent = 'Importing…';
    let done = 0;
    for (const r of rows) {
      let k; try { k = await uploadFile('audio', r.file, r.file.name); } catch { toast(`Failed to upload ${r.file.name}`); continue; }
      $('#ok', dr).textContent = `Uploading ${++done}/${rows.length}…`;
      state.tracks.push({ id: uid(), artistId: aid, eraId: eid, bucket, title: r.title.trim() || stripExt(r.file.name), features: r.features, quality: r.quality, type: r.type, date: r.date, notes: r.notes || '',
        duration: r.duration, fileKey: k, fileName: r.file.name, size: r.file.size, mime: r.file.type, grail: false });
      saveSoon(aid); // as we go, so closing the tab halfway keeps what was uploaded
    }
    save();
    toast(`Imported ${done} track(s)`); if (!dr.isConnected) return render(); closeDrawer(); if (route().id !== aid) location.hash = '#/artist/' + aid; else render();
  };
}

/* ───────────── Folder import ───────────── */
const AUDIO_RE = /\.(mp3|flac|wav|m4a|ogg|aac|opus|aiff?)$/i, IMAGE_RE = /\.(jpe?g|png|gif|webp)$/i;
/** Every file under dropped folders, as {file, path}. Must be called synchronously from the drop event. */
function droppedFiles(dt) {
  const entries = [...dt.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean), out = [];
  const walk = async en => {
    if (en.isFile) return out.push({ file: await new Promise((ok, no) => en.file(ok, no)), path: en.fullPath.replace(/^\//, '') });
    const rd = en.createReader();
    for (;;) { // readEntries returns at most 100 at a time
      const list = await new Promise((ok, no) => rd.readEntries(ok, no)); if (!list.length) return;
      for (const e of list) await walk(e);
    }
  };
  return (async () => { for (const e of entries) await walk(e); return out; })();
}
/** "2019 - Title" / "Title (2019)" → {title, year} */
function parseEraFolder(name) {
  const s = name.replace(/_+/g, ' ').trim();
  let m = s.match(/^((?:19|20)\d\d)\s*[-–—.]\s*(.+)$/); if (m) return { title: m[2].trim(), year: +m[1] };
  m = s.match(/^(.+?)\s*[[(]((?:19|20)\d\d)[\])]$/); if (m) return { title: m[1].trim(), year: +m[2] };
  return { title: s, year: null };
}
/**
 * Sort {file, path} items into one group per artist + era folder. mode: era | artist | library | auto (decided per selected folder).
 * Disc folders (CD1, Disc 2) and anything nested below an era folder count as part of that era.
 */
function groupFolders(items, mode, fixedArtist) {
  const known = n => state.artists.some(a => a.name.toLowerCase() === n.toLowerCase());
  const dirsOf = it => it.path.split('/').slice(0, -1).filter((d, i) => !i || !/^(cd|dis[ck])[\s_-]*\d+$/i.test(d));
  const depth = {}; items.forEach(it => { if (AUDIO_RE.test(it.path)) { const d = dirsOf(it); depth[d[0]] = Math.max(depth[d[0]] || 0, d.length); } });
  const modeOf = root => mode !== 'auto' ? mode : known(root) ? 'artist' : depth[root] <= 1 ? 'era' : depth[root] === 2 || fixedArtist ? 'artist' : 'library';
  const groups = new Map();
  for (const it of [...items].sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }))) {
    const d = dirsOf(it), m = d.length ? modeOf(d[0]) : 'era';
    const [an, en] = m === 'era' ? ['', d[0]] : m === 'artist' ? [d[0], d[1]] : [d[1], d[2]];
    const key = JSON.stringify([m, an || '', en || '', m === 'library' ? d[0] : '']);
    if (!groups.has(key)) { const e = parseEraFolder(en || ''); groups.set(key, { key, on: true, artist: m === 'library' ? an || '' : fixedArtist || an || '', era: e.title, year: e.year, audio: [], images: [] }); }
    groups.get(key)[AUDIO_RE.test(it.path) ? 'audio' : 'images'].push(it);
  }
  // Without audio, only an artist-level picture is of any use
  return [...groups.values()].filter(g => g.audio.length || (g.artist && !g.era && g.images.length));
}
const bestImage = (images, re) => (images.find(i => re.test(i.file.name)) || images[0])?.file;

function folderForm(artistId = '') {
  const fixed = artist(artistId)?.name || ''; let items = [], groups = [], busy = false; const edits = {};
  const dr = openDrawer({ title: 'Import Folders', cls: 'wide', body: `
    <p style="color:var(--muted);margin:0">Add one or more folders, including everything inside them. Folder names become artists and eras, and pictures become covers. Check the result below before importing.</p>
    <div class="drop" id="dDrop">Drop one or more folders here, or click to choose a folder.<br><small>Click again to add more folders.</small><input type="file" webkitdirectory multiple></div>
    <div class="two"><div class="field"><label>Folder layout</label><select id="d_mode">${opts([['auto', 'Detect automatically'], ['era', 'Each folder is an era / album'], ['artist', 'Each folder is an artist (Artist / Era / tracks)'], ['library', 'Each folder is a library (Library / Artist / Era / tracks)']], 'auto')}</select></div>
    <div class="field"><label>Category</label><select id="d_bucket">${opts(BUCKETS, 'unreleased')}</select></div></div>
    <datalist id="d_artists">${state.artists.map(a => `<option value="${esc(a.name)}">`).join('')}</datalist>
    <div id="dTable"></div>`,
    footer: `<span id="dCount" style="margin-right:auto;color:var(--muted);align-self:center"></span><button class="btn" data-close2>Cancel</button><button class="btn primary" id="ok" disabled>Import</button>` });
  const count = () => {
    const on = groups.filter(g => g.on), n = on.reduce((s, g) => s + g.audio.length, 0);
    $('#dCount', dr).textContent = groups.length ? `${n} track(s) from ${on.length} folder(s)` : ''; $('#ok', dr).disabled = busy || !on.length;
  };
  const draw = () => {
    groups = groupFolders(items, $('#d_mode', dr).value, fixed).map(g => Object.assign(g, edits[g.key]));
    $('#dTable', dr).innerHTML = groups.length ? `<table class="btable"><thead><tr><th></th><th>Artist</th><th>Era (blank = Unsorted)</th><th>Contents</th></tr></thead><tbody>${groups.map((g, i) => `<tr data-i="${i}">
      <td><input type="checkbox" data-k="on" ${g.on ? 'checked' : ''}></td><td><input type="text" data-k="artist" list="d_artists" value="${esc(g.artist)}" placeholder="Artist name"></td>
      <td><input type="text" data-k="era" value="${esc(g.era)}"></td><td style="color:var(--muted)">${g.audio.length} track(s)${g.images.length ? ' · image' : ''}${g.year ? ' · ' + g.year : ''}</td></tr>`).join('')}</tbody></table>` : '';
    $$('tr[data-i]', dr).forEach(tr => { const g = groups[tr.dataset.i];
      $$('[data-k]', tr).forEach(inp => inp.oninput = () => { const k = inp.dataset.k, v = k === 'on' ? inp.checked : inp.value; g[k] = v; edits[g.key] = { ...edits[g.key], [k]: v }; count(); }); });
    count();
  };
  const add = async list => {
    if (busy) return;
    if (list.some(x => /(^|\/)(artist|era)\.json$|\.zip$/i.test(x.path))) return archiveForm(artistId, list); // exported by LocalGrid
    const id = x => `${x.path}|${x.file.size}|${x.file.lastModified}`, seen = new Set(items.map(id));
    const fresh = list.filter(x => !x.file.name.startsWith('.') && x.file.size && (AUDIO_RE.test(x.path) || IMAGE_RE.test(x.path)) && !seen.has(id(x)));
    if (!fresh.some(x => AUDIO_RE.test(x.path))) toast(list.length ? 'No new audio files in there' : 'That folder is empty');
    items.push(...fresh); draw();
    // An album folder on its own doesn't name its artist: take it from the first track's tags
    for (const g of groups.filter(g => !g.artist && g.audio.length)) {
      const name = (await readTags(g.audio[0].file))?.artist;
      if (name && !edits[g.key]?.artist) edits[g.key] = { ...edits[g.key], artist: name };
    }
    if (dr.isConnected && !busy && !$('#dTable', dr).contains(document.activeElement)) draw();
  };
  const el = $('#dDrop', dr), input = $('input', el);
  el.onclick = e => { if (e.target !== input && !busy) input.click(); };
  input.onchange = () => { const list = [...input.files].map(f => ({ file: f, path: f.webkitRelativePath || f.name })); input.value = ''; add(list); };
  el.ondragenter = el.ondragover = e => { e.preventDefault(); el.classList.add('over'); };
  el.ondragleave = () => el.classList.remove('over');
  el.ondrop = async e => { e.preventDefault(); el.classList.remove('over'); try { await add(await droppedFiles(e.dataTransfer)); } catch { toast('Could not read that folder'); } };
  $('#d_mode', dr).onchange = draw;
  $('[data-close2]', dr).onclick = closeDrawer;

  $('#ok', dr).onclick = async () => {
    const todo = groups.filter(g => g.on).sort((a, b) => !a.audio.length - !b.audio.length); // picture-only folders last, once their artist exists
    if (todo.some(g => g.audio.length && !g.artist.trim())) return toast('Fill in the missing artist names first');
    const bucket = $('#d_bucket', dr).value, total = todo.reduce((s, g) => s + g.audio.length, 0), failed = [], used = new Set();
    let added = 0, skipped = 0, n = 0;
    busy = true; $('#ok', dr).disabled = true; $('[data-close2]', dr).textContent = 'Stop';
    $$('#dTable input, select', dr).forEach(x => x.disabled = true);
    const norm = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
    const setImage = async (o, key, file, max) => {
      if (!file || o[key]) return;
      try { o[key] = await commitImage(await readImage(file, max), '', key === 'image' ? 'photo' : key); saveSoon(o.artistId || o.id); } catch { failed.push(file.name); }
    };
    for (const g of todo) {
      if (!dr.isConnected) break;
      const an = g.artist.trim(), en = g.era.trim();
      let a = state.artists.find(x => x.name.toLowerCase() === an.toLowerCase());
      if (!a) { if (!g.audio.length) continue; a = { id: uid(), name: an, bio: '', image: '', banner: '', color: '' }; state.artists.push(a); }
      used.add(a.id);
      let e = null;
      if (en) {
        e = state.eras.find(x => x.artistId === a.id && x.title.toLowerCase() === en.toLowerCase());
        if (!e) { e = { id: uid(), artistId: a.id, title: en, color: '', cover: '', yearStart: g.year, yearEnd: null, notes: '' }; state.eras.push(e); }
        await setImage(e, 'cover', bestImage(g.images, /cover|folder|front|artwork/i), 640);
      } else {
        const bn = g.images.find(i => /banner|header/i.test(i.file.name));
        await setImage(a, 'banner', bn?.file, 1920);
        await setImage(a, 'image', bestImage(g.images.filter(i => i !== bn), /artist|photo|profile|avatar|folder/i), 640);
      }
      for (const { file } of g.audio) {
        if (!dr.isConnected) break;
        $('#ok', dr).textContent = `Importing ${++n}/${total}…`;
        if (state.tracks.some(t => t.artistId === a.id && (t.eraId || null) === (e?.id || null) && t.fileKey && t.fileName === file.name && t.size === file.size)) { skipped++; continue; }
        try {
          const m = await fileMeta(file), url = await uploadFile('audio', file, file.name);
          // "Artist - Title" file names: keep the prefix only when it names somebody else
          const other = m.fnArtist && !norm(an).includes(norm(m.fnArtist)) && !(norm(an) && norm(m.fnArtist).includes(norm(an)));
          state.tracks.push({ id: uid(), artistId: a.id, eraId: e?.id || null, bucket, title: other ? m.fnArtist + ' - ' + m.title : m.title, features: m.features, quality: m.quality, type: m.type, date: m.date, notes: m.notes,
            duration: await probeDuration(file), fileKey: url, fileName: file.name, size: file.size, mime: file.type, grail: false });
          added++; saveSoon(a.id); // as we go, so stopping halfway keeps what was imported
        } catch { failed.push(file.name); }
      }
    }
    save();
    toast(`Imported ${added} track(s)` + (skipped ? `, ${skipped} already in the archive` : '') + (failed.length ? `, ${failed.length} failed` : ''));
    if (!dr.isConnected) return render();
    if (failed.length) { // keep the list on screen: a toast is gone too fast to read it
      $('#dTable', dr).innerHTML = `<div class="field"><label>These files could not be imported</label><textarea class="mono" rows="8" readonly>${esc(failed.join('\n'))}</textarea></div>`;
      $('#ok', dr).textContent = 'Finished'; $('[data-close2]', dr).textContent = 'Close'; return render();
    }
    closeDrawer(); const to = '#/artist/' + [...used][0];
    if (used.size === 1 && location.hash !== to) location.hash = to; else render();
  };
}

/* ───────────── LocalGrid folder import (artist / era folders, exports and backups) ───────────── */
/** Files inside a zip, as {path, get: () => Promise<Blob>}. Nothing is unpacked until get() is called. */
async function readZip(file) {
  const view = async (a, n) => new DataView(await file.slice(a, a + n).arrayBuffer());
  const bad = () => new Error('Not a readable .zip file');
  const tailAt = Math.max(0, file.size - 65557), tail = await view(tailAt, file.size - tailAt);
  let p = tail.byteLength - 22; while (p >= 0 && tail.getUint32(p, true) !== 0x06054b50) p--; if (p < 0) throw bad();
  let count = tail.getUint16(p + 10, true), size = tail.getUint32(p + 12, true), at = tail.getUint32(p + 16, true);
  const big = (dv, o) => Number(dv.getBigUint64(o, true));
  if (p >= 20 && tail.getUint32(p - 20, true) === 0x07064b50) { // zip64
    const z = await view(big(tail, p - 12), 56); if (z.byteLength < 56 || z.getUint32(0, true) !== 0x06064b50) throw bad();
    count = big(z, 32); size = big(z, 40); at = big(z, 48);
  }
  const cd = await view(at, size), out = [], td = new TextDecoder(); let i = 0;
  for (let n = 0; n < count; n++) {
    if (i + 46 > cd.byteLength || cd.getUint32(i, true) !== 0x02014b50) throw bad();
    const flags = cd.getUint16(i + 8, true), method = cd.getUint16(i + 10, true), nl = cd.getUint16(i + 28, true), xl = cd.getUint16(i + 30, true), cl = cd.getUint16(i + 32, true);
    let csize = cd.getUint32(i + 20, true), off = cd.getUint32(i + 42, true); const usize = cd.getUint32(i + 24, true);
    const path = td.decode(new Uint8Array(cd.buffer, i + 46, nl)).replace(/\\/g, '/');
    for (let x = i + 46 + nl, end = x + xl; x + 4 <= end;) {
      const id = cd.getUint16(x, true), len = cd.getUint16(x + 2, true); let q = x + 4;
      if (id === 1) { if (usize === 0xFFFFFFFF) q += 8; if (csize === 0xFFFFFFFF) { csize = big(cd, q); q += 8; } if (off === 0xFFFFFFFF) off = big(cd, q); }
      x += 4 + len;
    }
    i += 46 + nl + xl + cl;
    if (path.endsWith('/')) continue;
    out.push({ path, get: async () => {
      if (flags & 1 || (method !== 0 && method !== 8)) throw new Error('Unsupported zip compression');
      const h = await view(off, 30), start = off + 30 + h.getUint16(26, true) + h.getUint16(28, true), raw = file.slice(start, start + csize);
      return method ? new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : raw;
    } });
  }
  return out;
}
/**
 * Find LocalGrid folders among {path, get} items. Returns [{artist, image, banner, eras: [{era, cover, tracks}], tracks}]; `artist` is null
 * for an era folder on its own. Also reads backups made before artists had folders (db.json + uploads/).
 * The files may come from anybody, so only known fields of the right type are kept.
 */
async function parseArchive(items) {
  const byPath = new Map(items.map(it => [it.path, it])), out = [], problems = [];
  const dirOf = p => p.slice(0, p.lastIndexOf('/') + 1);
  const json = async it => { try { return JSON.parse((await (await it.get()).text()).replace(/^\uFEFF/, '')) || {}; } catch { problems.push(it.path); return null; } };
  const str = v => typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '', num = v => typeof v === 'number' && isFinite(v) && v > 0 ? v : null;
  const col = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : '', idOf = v => /^[\w-]{1,64}$/.test(v || '') ? v : '', arr = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
  const last = p => p.split('/').filter(Boolean).pop() || '';
  const mkArtist = (a, id) => ({ id: idOf(id), name: str(a.name).trim() || 'Unnamed artist', bio: str(a.bio), color: col(a.color) });
  const mkEra = (e, id) => ({ id: idOf(id), title: str(e.title).trim() || 'Untitled', color: col(e.color), yearStart: num(e.yearStart), yearEnd: num(e.yearEnd), notes: str(e.notes) });
  const mkTrack = (t, file, wanted) => ({ file, missing: !!wanted && !file, track: { id: idOf(t.id), title: str(t.title).trim() || 'Untitled', color: col(t.color), features: str(t.features), bucket: BUCKETS.some(b => b[0] === t.bucket) ? t.bucket : 'unreleased',
    quality: str(t.quality), type: str(t.type), date: str(t.date), duration: num(t.duration), version: str(t.version), altTitles: str(t.altTitles), source: str(t.source), notes: str(t.notes), grail: t.grail === true, unavailable: t.unavailable === true, links: linksOf(t), fileName: str(t.fileName), size: num(t.size), mime: str(t.mime) } });
  const media = (dir, name, re) => str(name) && re.test(name) ? byPath.get(dir + name) : undefined;
  const readEra = async it => { const dir = dirOf(it.path), e = await json(it); return e && { era: mkEra(e, last(dir) || e.id), cover: media(dir, e.cover, IMAGE_RE), tracks: arr(e.tracks).map(t => mkTrack(t, media(dir, t.file, AUDIO_RE), t.file)) }; };
  const real = items.filter(it => !/(^|\/)__MACOSX\//.test(it.path)), named = n => real.filter(it => it.path === n || it.path.endsWith('/' + n)), used = new Set();
  for (const it of named('artist.json')) {
    const dir = dirOf(it.path), mine = named('era.json').filter(e => e.path.startsWith(dir) && e.path.slice(dir.length).split('/').length === 2);
    mine.forEach(e => used.add(e)); const a = await json(it); if (!a) continue;
    const eras = []; for (const e of mine) { const r = await readEra(e); if (r) eras.push(r); }
    out.push({ artist: mkArtist(a, last(dir) || a.id), image: media(dir, a.image, IMAGE_RE), banner: media(dir, a.banner, IMAGE_RE), eras, tracks: arr(a.tracks).map(t => mkTrack(t, media(dir, t.file, AUDIO_RE), t.file)) });
  }
  for (const it of named('era.json')) if (!used.has(it)) { const r = await readEra(it); if (r) out.push({ artist: null, eras: [r], tracks: [] }); }
  if (!out.length) for (const it of named('db.json')) {
    const db = await json(it); if (!db) continue;
    const old = (url, re) => { const m = /^\/files\/(audio|images)\/([\w.-]+)$/.exec(url || ''); return m ? media(`${dirOf(it.path)}uploads/${m[1]}/`, m[2], re) : undefined; };
    const eras = arr(db.eras), tracks = arr(db.tracks), tr = t => mkTrack(t, old(t.fileKey, AUDIO_RE), t.fileKey);
    for (const a of arr(db.artists)) {
      const es = eras.filter(e => e.artistId === a.id), ids = new Set(es.map(e => e.id)), ts = tracks.filter(t => t.artistId === a.id);
      out.push({ artist: mkArtist(a, a.id), image: old(a.image, IMAGE_RE), banner: old(a.banner, IMAGE_RE), eras: es.map(e => ({ era: mkEra(e, e.id), cover: old(e.cover, IMAGE_RE), tracks: ts.filter(t => t.eraId === e.id).map(tr) })), tracks: ts.filter(t => !ids.has(t.eraId)).map(tr) });
    }
  }
  return { packs: out, problems };
}
/**
 * Import one pack into artist `targetId`, or as a new artist when it is ''. Existing eras (same id or title) are added to, and tracks already
 * there are left alone, except that a track without audio receives it. `alive` turns false to stop; everything up to then is kept.
 */
async function importPack(pack, targetId, r, alive = () => true, tick = () => { }) {
  const freeId = (id, taken) => id && !taken(id) ? id : uid();
  const isDir = id => !!(artist(id) || era(id)), same = (x, y) => x.toLowerCase() === y.toLowerCase();
  const send = async (kind, it, name) => {
    try { const blob = await it.get(), url = await uploadFile(kind, blob, name); if (alive()) return { url, size: blob.size }; delFile(url); save(); } catch { r.failed.push(it.path); }
    return null;
  };
  const picture = async (o, key, it, label) => { if (!it || o[key] || !alive()) return; const u = await send('images', it, label + it.path.match(/\.\w+$/)[0]); if (u) { o[key] = u.url; saveSoon(a.id); } };
  let a = artist(targetId);
  if (!a) { a = { ...pack.artist, id: freeId(pack.artist.id, isDir), image: '', banner: '' }; state.artists.push(a); saveSoon(a.id); }
  else if (pack.artist) { a.bio ||= pack.artist.bio; a.color ||= pack.artist.color; }
  await picture(a, 'image', pack.image, 'photo'); await picture(a, 'banner', pack.banner, 'banner');
  const addTracks = async (list, eraId) => {
    for (const { track: t, file, missing } of list) {
      if (!alive()) return; tick();
      const here = state.tracks.filter(x => x.artistId === a.id);
      const have = here.find(x => x.id === t.id) || here.find(x => (tEra(x)?.id || null) === eraId && same(x.title, t.title) && (x.version || '') === t.version && (!x.fileKey || !file || (x.fileName === t.fileName && x.size === t.size)));
      if (missing) r.missing++;
      if (have && (have.fileKey || !file)) { r.skipped++; continue; }
      let up = null; if (file) { up = await send('audio', file, t.fileName && AUDIO_RE.test(t.fileName) ? t.fileName : file.path.split('/').pop()); if (!alive()) return; }
      const audioInfo = up ? { fileKey: up.url, fileName: t.fileName || file.path.split('/').pop(), size: up.size, mime: t.mime } : {};
      if (have) { if (up) { Object.assign(have, audioInfo); have.duration ||= t.duration; r.added++; } }
      else { state.tracks.push({ ...t, ...audioInfo, id: freeId(t.id, track), artistId: a.id, eraId }); r.added++; }
      saveSoon(a.id); // as we go, so stopping halfway keeps what was imported
    }
  };
  for (const { era: e, cover, tracks } of pack.eras) {
    if (!alive()) return a;
    let o = state.eras.find(x => x.artistId === a.id && x.id === e.id) || state.eras.find(x => x.artistId === a.id && same(x.title, e.title));
    if (!o) { o = { ...e, id: freeId(e.id, isDir), artistId: a.id, cover: '' }; state.eras.push(o); r.eras++; saveSoon(a.id); }
    await picture(o, 'cover', cover, 'cover'); await addTracks(tracks, o.id);
  }
  await addTracks(pack.tracks, null);
  return a;
}

function archiveForm(artistId = '', initial = null) {
  let rows = [], busy = false;
  const dr = openDrawer({ title: 'Import LocalGrid folder', cls: 'wide', body: `
    <p style="color:var(--muted);margin:0">Add artist or era folders made by LocalGrid: an exported .zip, a folder copied from <span class="mono">data/artists</span>, or a whole backup.</p>
    <div class="drop" id="aDrop">Drop folders or .zip files here<div style="display:flex;gap:10px;justify-content:center;margin-top:12px"><button type="button" class="btn" id="aZip">Choose .zip</button><button type="button" class="btn" id="aDir">Choose folder</button></div>
      <input type="file" id="aZipIn" accept=".zip,application/zip" multiple><input type="file" id="aDirIn" webkitdirectory multiple></div>
    <div id="aTable"></div>`,
    footer: `<span id="aCount" style="margin-right:auto;color:var(--muted);align-self:center"></span><button class="btn" data-close2>Cancel</button><button class="btn primary" id="ok" disabled>Import</button>` });
  const tracksIn = p => p.tracks.length + p.eras.reduce((s, e) => s + e.tracks.length, 0), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const count = () => { const on = rows.filter(r => r.on); $('#aCount', dr).textContent = rows.length ? plural(on.reduce((s, r) => s + tracksIn(r.pack), 0), 'track') : ''; $('#ok', dr).disabled = busy || !on.length; };
  const draw = () => {
    const byName = [...state.artists].sort((x, y) => x.name.localeCompare(y.name));
    $('#aTable', dr).innerHTML = rows.length ? `<table class="btable"><thead><tr><th></th><th>Found</th><th>Contents</th><th>Import into</th></tr></thead><tbody>${rows.map((r, i) => `<tr data-i="${i}">
      <td><input type="checkbox" data-k="on" ${r.on ? 'checked' : ''}></td><td>${r.pack.artist ? '<b>' + esc(r.pack.artist.name) + '</b>' : 'Era: <b>' + esc(r.pack.eras[0].era.title) + '</b>'}</td>
      <td style="color:var(--muted)">${r.pack.artist ? plural(r.pack.eras.length, 'era') + ' · ' : ''}${plural(tracksIn(r.pack), 'track')}</td>
      <td><select data-k="to">${r.pack.artist ? '<option value="">New artist</option>' : '<option value="">Choose an artist…</option>'}${byName.map(a => `<option value="${a.id}" ${a.id === r.to ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table>
      <small style="color:var(--muted)">Importing into an existing artist adds what is missing and keeps what is there.</small>` : '';
    $$('tr[data-i]', dr).forEach(tr => { const r = rows[tr.dataset.i]; $$('[data-k]', tr).forEach(inp => inp.onchange = () => { r[inp.dataset.k] = inp.type === 'checkbox' ? inp.checked : inp.value; count(); }); });
    count();
  };
  const add = async list => { // [{file, path}]
    if (busy || !list.length) return;
    busy = true; $('#aCount', dr).textContent = 'Reading…';
    try {
      const plain = [], sets = [];
      for (const { file, path } of list) { if (/\.zip$/i.test(path)) sets.push(await readZip(file)); else plain.push({ path, get: async () => file }); }
      if (plain.length) sets.push(plain);
      let found = 0;
      for (const items of sets) {
        const { packs, problems } = await parseArchive(items);
        problems.forEach(p => toast('Could not read ' + p, 6000)); found += packs.length;
        for (const pack of packs) {
          const m = pack.artist && (state.artists.find(a => a.id === pack.artist.id) || state.artists.find(a => a.name.toLowerCase() === pack.artist.name.toLowerCase()));
          rows.push({ pack, on: true, to: pack.artist ? m?.id || '' : artistId });
        }
      }
      if (!found) toast('No LocalGrid artist or era folder in there. For ordinary music folders use Import → Music folders.', 6000);
    } catch (e) { toast(e.message || 'Could not read that', 6000); }
    busy = false; if (dr.isConnected) draw();
  };
  const el = $('#aDrop', dr), zi = $('#aZipIn', dr), di = $('#aDirIn', dr);
  $('#aZip', dr).onclick = () => zi.click(); $('#aDir', dr).onclick = () => di.click();
  zi.onchange = di.onchange = ev => { const l = [...ev.target.files].map(f => ({ file: f, path: f.webkitRelativePath || f.name })); ev.target.value = ''; add(l); };
  el.ondragenter = el.ondragover = e => { e.preventDefault(); el.classList.add('over'); };
  el.ondragleave = () => el.classList.remove('over');
  el.ondrop = async e => { e.preventDefault(); el.classList.remove('over'); try { await add(await droppedFiles(e.dataTransfer)); } catch { toast('Could not read that folder'); } };
  $('[data-close2]', dr).onclick = closeDrawer;
  $('#ok', dr).onclick = async () => {
    const todo = rows.filter(r => r.on); if (todo.some(r => !r.pack.artist && !artist(r.to))) return toast('Choose an artist for each era');
    busy = true; $('#ok', dr).disabled = true; $('[data-close2]', dr).textContent = 'Stop'; $$('#aTable input, #aTable select, #aDrop button', dr).forEach(x => x.disabled = true);
    const r = { added: 0, skipped: 0, eras: 0, missing: 0, failed: [] }, total = todo.reduce((s, x) => s + tracksIn(x.pack), 0), used = new Set(); let n = 0;
    for (const x of todo) {
      if (!dr.isConnected) break;
      used.add((await importPack(x.pack, x.to, r, () => dr.isConnected, () => { $('#ok', dr).textContent = `Importing ${++n}/${total}…`; })).id);
    }
    save();
    toast(`Imported ${plural(r.added, 'track')}` + (r.eras ? `, ${plural(r.eras, 'new era')}` : '') + (r.skipped ? `, ${r.skipped} already there` : '') + (r.missing ? `, ${r.missing} without their audio file` : '') + (r.failed.length ? `, ${plural(r.failed.length, 'file')} failed` : ''), 5000);
    if (!dr.isConnected) return render();
    if (r.failed.length) {
      $('#aTable', dr).innerHTML = `<div class="field"><label>These files could not be imported</label><textarea class="mono" rows="8" readonly>${esc(r.failed.join('\n'))}</textarea></div>`;
      $('#ok', dr).textContent = 'Finished'; $('[data-close2]', dr).textContent = 'Close'; return render();
    }
    closeDrawer(); const to = '#/artist/' + [...used][0];
    if (used.size === 1 && location.hash !== to) location.hash = to; else render();
  };
  if (initial) add(initial);
  return dr;
}


/* ───────────── CSV / spreadsheet import ───────────── */
function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/, 1)[0] || '';
  const delim = [['\t', 0], [',', 0], [';', 0]].map(d => [d[0], first.split(d[0]).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"' && !f) q = true;
    else if (c === delim) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; rows.push(row); row = []; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}
const CSV_FIELDS = [
  ['artist', 'Artist', /^(artists?|act)(\s+names?)?$/i], ['era', 'Era', /era|album|project/i], ['title', 'Track name', /track|title|song|name/i],
  ['quality', 'Quality', /quality|rip/i], ['date', 'Leak date', /date|leak|year/i], ['notes', 'Notes', /note|comment|info/i],
  ['type', 'Type', /^type$/i], ['features', 'Featured', /feat|guest/i], ['bucket', 'Category', /categ|bucket|status|section/i],
  ['source', 'Source', /source|from/i], ['altTitles', 'Alt titles', /alt|aka|other/i], ['grail', 'Grail', /grail|best/i]];

function csvForm(artistId = '') {
  let data = [], map = {}, hasHeader = true;
  const dr = openDrawer({ title: 'Import from spreadsheet (CSV)', cls: 'wide', body: `
    <p style="color:var(--muted);margin:0">Paste rows copied from Google Sheets / Excel, or choose a .csv/.tsv file. This creates catalogue entries <b>without audio</b>; attach audio later by dropping a file onto a track row.</p>
    <div class="field"><label>Paste data</label><textarea id="c_text" rows="6" class="mono" placeholder="Artist&#9;Era&#9;Track Name&#9;Quality&#9;Leak Date&#9;Notes"></textarea></div>
    <div class="drop" id="cDrop">Drop a CSV/TSV file here, or click to browse<input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain"></div>
    <div class="two"><div class="field"><label>Default artist (when no Artist column / blank cell)</label><select id="c_artist"><option value="">— none —</option>${state.artists.map(a => `<option value="${a.id}" ${a.id === artistId ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
    <div class="field"><label>Default category</label><select id="c_bucket">${opts(BUCKETS, 'unreleased')}</select></div></div>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="c_hdr" checked> First row is a header</label>
    <div id="cMap"></div><div id="cPrev"></div>`,
    footer: `<span id="cCount" style="margin-right:auto;color:var(--muted);align-self:center"></span><button class="btn" data-close2>Cancel</button><button class="btn primary" id="ok" disabled>Import</button>` });
  const body = () => hasHeader ? data.slice(1) : data;
  const cols = () => Math.max(0, ...data.map(r => r.length));
  const colName = i => hasHeader && data[0][i]?.trim() ? data[0][i].trim() : 'Column ' + (i + 1);
  const automap = () => {
    map = {}; const used = new Set();
    if (hasHeader) CSV_FIELDS.forEach(([k, , re]) => { const i = data[0].findIndex((h, i) => !used.has(i) && re.test(h.trim())); if (i >= 0) { map[k] = i; used.add(i); } });
    else ['artist', 'era', 'title', 'quality', 'date', 'notes'].forEach((k, i) => { if (i < cols()) map[k] = i; });
  };
  const draw = () => {
    const n = body().length, ok = n && map.title != null;
    $('#ok', dr).disabled = !ok; $('#cCount', dr).textContent = data.length ? `${n} row(s)` + (map.title == null ? ' — map a Track name column' : '') : '';
    if (!data.length) { $('#cMap', dr).innerHTML = $('#cPrev', dr).innerHTML = ''; return; }
    $('#cMap', dr).innerHTML = `<div class="two" style="grid-template-columns:repeat(3,1fr)">${CSV_FIELDS.map(([k, l]) => `<div class="field"><label>${l}${k === 'title' ? ' *' : ''}</label><select data-m="${k}"><option value="">— ignore —</option>${Array.from({ length: cols() }, (_, i) => `<option value="${i}" ${map[k] === i ? 'selected' : ''}>${esc(colName(i))}</option>`).join('')}</select></div>`).join('')}</div>`;
    $$('[data-m]', dr).forEach(s => s.onchange = () => { s.value === '' ? delete map[s.dataset.m] : map[s.dataset.m] = +s.value; draw(); });
    $('#cPrev', dr).innerHTML = `<table class="btable"><thead><tr>${CSV_FIELDS.filter(f => map[f[0]] != null).map(f => `<th>${f[1]}</th>`).join('')}</tr></thead><tbody>${body().slice(0, 5).map(r => `<tr>${CSV_FIELDS.filter(f => map[f[0]] != null).map(f => `<td>${esc((r[map[f[0]]] || '').trim())}</td>`).join('')}</tr>`).join('')}</tbody></table>${n > 5 ? `<small style="color:var(--muted)">…and ${n - 5} more</small>` : ''}`;
  };
  const load = text => { data = parseCSV(text); if (data.length) automap(); draw(); };
  $('#c_text', dr).oninput = e => load(e.target.value);
  $('#c_hdr', dr).onchange = e => { hasHeader = e.target.checked; if (data.length) automap(); draw(); };
  makeDrop($('#cDrop', dr), $('#cDrop input', dr), async fs => { const t = await fs[0].text(); $('#c_text', dr).value = t; load(t); });
  $('[data-close2]', dr).onclick = closeDrawer;
  const pick = (list, v) => { v = (v || '').trim().toLowerCase(); return list.find(x => { const [a, b] = Array.isArray(x) ? x : [x, x]; return a && (a.toLowerCase() === v || b.toLowerCase() === v); }); };
  $('#ok', dr).onclick = () => {
    const defA = $('#c_artist', dr).value, defB = $('#c_bucket', dr).value;
    const cell = (r, k) => map[k] != null ? (r[map[k]] || '').trim() : '';
    let added = 0, skipped = 0, newA = 0, newE = 0, noArtist = 0;
    for (const r of body()) {
      const title = cell(r, 'title'); if (!title) { skipped++; continue; }
      const an = cell(r, 'artist'); let a;
      if (an) { a = state.artists.find(x => x.name.toLowerCase() === an.toLowerCase()); if (!a) { a = { id: uid(), name: an, bio: '', image: '', banner: '', color: '' }; state.artists.push(a); newA++; } }
      else a = artist(defA);
      if (!a) { noArtist++; continue; }
      const en = cell(r, 'era'); let e = null;
      if (en) { e = state.eras.find(x => x.artistId === a.id && x.title.toLowerCase() === en.toLowerCase()); if (!e) { e = { id: uid(), artistId: a.id, title: en, color: '', cover: '', yearStart: null, yearEnd: null, notes: '' }; state.eras.push(e); newE++; } }
      if (state.tracks.some(t => t.artistId === a.id && (t.eraId || null) === (e?.id || null) && t.title.toLowerCase() === title.toLowerCase())) { skipped++; continue; }
      let notes = cell(r, 'notes'), q = cell(r, 'quality'), qm = pick(QUALITIES, q);
      if (q && !qm) notes = (notes ? notes + ' · ' : '') + 'Quality: ' + q;
      const bk = pick(BUCKETS, cell(r, 'bucket')), ty = pick(TYPES, cell(r, 'type'));
      state.tracks.push({ id: uid(), artistId: a.id, eraId: e?.id || null, bucket: bk ? bk[0] : defB, title, features: cell(r, 'features'), quality: qm || '', type: ty || '',
        date: cell(r, 'date'), duration: null, altTitles: cell(r, 'altTitles'), source: cell(r, 'source'), notes, grail: /^(1|y|yes|true|x|✓|★)$/i.test(cell(r, 'grail')) });
      added++;
    }
    save(); closeDrawer(); render();
    toast(`Imported ${added} track(s)` + (newA ? `, ${newA} new artist(s)` : '') + (newE ? `, ${newE} new era(s)` : '') + (skipped ? `, ${skipped} skipped (blank/duplicate)` : '') + (noArtist ? `, ${noArtist} skipped (no artist)` : ''));
  };
}

/** Point a track at a newly uploaded file, dropping the old one (and anything still playing from it). */
function setAudioFile(t, url, file) {
  if (cur === t.id) stopPlayer();
  if (spareId === t.id) dropSpare();
  delFile(t.fileKey);
  Object.assign(t, { fileKey: url, fileName: file.name, size: file.size, mime: file.type, unavailable: false }); // it is available now
}
/** Drop an audio file onto a track row to attach it (for catalogue entries imported without audio). */
async function attachAudio(t, file) {
  if (!(file.type.startsWith('audio/') || /\.(mp3|flac|wav|m4a|ogg|aac|opus|aiff?)$/i.test(file.name))) return toast('Not an audio file');
  toast(`Uploading ${file.name}…`);
  try {
    setAudioFile(t, await uploadFile('audio', file, file.name), file);
    const d = await probeDuration(file); if (d) t.duration = d;
    save(); render(); toast('Audio attached');
  } catch { toast('Audio upload failed'); }
}

/* ───────────── Player ───────────── */
const mkAudio = () => { const a = new Audio(); a.preload = 'auto'; return a; };
let audio = mkAudio(), spare = null, spareId = null, nextPick = null, fadeT = 0, bindAudio = () => { };
let cur = null, queue = [], shuffle = false, loop = 'off', objUrl = null, history = [];
/** Files this browser can't play, for which the server's MP3 version is used (only when it has ffmpeg). */
const convert = new Set(), canPlayExt = {};
const EXT_MIME = { mp3: 'audio/mpeg', flac: 'audio/flac', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg; codecs="vorbis"', opus: 'audio/ogg; codecs="opus"', aif: 'audio/aiff', aiff: 'audio/aiff' };
function audioSrc(t) {
  const ext = t.fileKey.split('.').pop().toLowerCase();
  if (session.transcode && !convert.has(t.fileKey) && EXT_MIME[ext] && !(canPlayExt[ext] ??= !!new Audio().canPlayType(EXT_MIME[ext]))) convert.add(t.fileKey);
  return convert.has(t.fileKey) ? t.fileKey.replace('/files/', '/transcode/') : t.fileKey;
}
/** Fully release an element: clearing src alone keeps its connection open until load(). */
const killAudio = a => { a.onplay = a.onpause = a.onended = a.ontimeupdate = a.onloadedmetadata = a.onerror = null; a.pause(); a.removeAttribute('src'); a.load(); };
const dropSpare = () => { if (spare) killAudio(spare); spare = spareId = null; };
let fading = null;
/** Finish a running crossfade now: silence the outgoing track and bring the current one to full volume. */
function endFade() { clearInterval(fadeT); if (!fading) return; killAudio(fading); fading = null; audio.volume = volNow(); }
const volNow = () => (+$('#vol').value || 0) / 100;

let shownIds = []; // tracks on the current page in order, including those in closed eras
const visibleIds = () => [...shownIds];
function playFromList(id) { const ids = visibleIds(); queue = ids.includes(id) ? ids : [id]; history = []; playTrack(id); }
function queueInsertNext(id) { if (id === cur) return toast('Already playing'); queue = queue.filter(x => x !== id); queue.splice(queue.indexOf(cur) + 1, 0, id); nextPick = playable(track(id)) ? id : null; toast('Playing next'); renderQueueIfOpen(); }

/** Play a track. A preloaded `spare` element (gapless) is reused; xf > 0 crossfades from the current element over xf seconds. */
async function playTrack(id, xf = 0) {
  const t = track(id); if (!t) return;
  if (!playable(t)) { toast(t.unavailable ? 'This track is not available here' : 'No audio file attached to this track'); return; }
  endFade(); // a fade still running would otherwise leave its outgoing track playing
  const old = audio; let a;
  if (spare && spareId === id) { a = spare; spare = spareId = null; }
  else { dropSpare(); a = mkAudio(); a.src = audioSrc(t); } // streamed from the server with Range support
  old.onplay = old.onpause = old.onended = old.ontimeupdate = old.onloadedmetadata = old.onerror = null;
  audio = a; bindAudio(a); cur = id; nextPick = null;
  a.playbackRate = +$('#speed').value; a.muted = old.muted;
  const target = volNow();
  if (xf > 0 && !old.paused && old.src) {
    a.volume = 0; fading = old; const t0 = performance.now();
    fadeT = setInterval(() => { const p = Math.min(1, (performance.now() - t0) / (xf * 1000)); a.volume = volNow() * p; old.volume = target * (1 - p); if (p >= 1) endFade(); }, 50);
  } else { killAudio(old); a.volume = target; }
  if (a.readyState >= 1) a.onloadedmetadata && a.onloadedmetadata();
  if (a.error) a.onerror(); // failed while it was preloading
  try { await a.play(); } catch { }
  updatePlayerMeta(); updatePlayingUI(); renderQueueIfOpen();
}
function stopPlayer() {
  const muted = audio.muted; endFade(); killAudio(audio); audio = mkAudio(); bindAudio(audio); audio.volume = volNow(); audio.muted = muted; cur = nextPick = null;
  setPos(0, 0); setTotal(0); closeFs();
  updatePlayerMeta(); updatePlayingUI(); }
function togglePlay() { if (!cur) { const q = queue.find(i => playable(track(i))); if (q) return playTrack(q); const f = visibleIds().find(i => playable(track(i))); if (f) playFromList(f); else toast('No playable tracks here'); return; } if (audio.paused) audio.play().catch(() => { }); else { endFade(); audio.pause(); } }
/** The track that follows the current one (cached so shuffle picks the same one that was preloaded). */
function peekNext() {
  if (nextPick && queue.includes(nextPick)) return nextPick;
  const able = queue.filter(i => playable(track(i))); if (!able.length) return null;
  let nxt;
  if (shuffle) { const pool = able.filter(i => i !== cur); nxt = pool.length ? pool[Math.floor(Math.random() * pool.length)] : (loop !== 'off' ? cur : null); }
  else { const i = able.indexOf(cur); nxt = able[i + 1] ?? (loop === 'all' ? able[0] : null); }
  return nextPick = nxt;
}
function step(dir, auto) {
  if (!cur) return;
  if (auto && loop === 'one') { audio.currentTime = 0; audio.play(); return; }
  if (dir < 0) { history = history.filter(track); if (audio.currentTime > 3 || !history.length) { audio.currentTime = 0; return; } return playTrack(history.pop()); }
  const nxt = peekNext();
  if (!nxt || (auto && !S().autoNext)) { if (auto) { audio.pause(); audio.currentTime = 0; } return; }
  history.push(cur); playTrack(nxt);
}
/** Called on every time update of the active element: preloads the next track (gapless) and starts a crossfade near the end. */
function transitionTick() {
  if (audio.paused) return; // seeking while paused also fires time updates
  const d = audio.duration; if (!isFinite(d) || !d || loop === 'one') return;
  const s = S(), rem = d - audio.currentTime;
  if (rem > Math.max(20, s.crossfade + 5)) return;
  const nxt = peekNext(); if (!nxt || nxt === cur) return;
  if (s.gapless && (!spare || spareId !== nxt)) { dropSpare(); spare = mkAudio(); spareId = nxt; spare.src = audioSrc(track(nxt)); }
  if (s.crossfade > 0 && s.autoNext && rem <= s.crossfade && rem > 0.25 && d > s.crossfade * 2) { history.push(cur); playTrack(nxt, s.crossfade); }
}

function updatePlayerMeta() {
  const t = track(cur), a = t && artist(t.artistId), e = tEra(t);
  $('#plCover').innerHTML = t ? img(e ? e.cover : a?.image, (e?.title || a?.name || '') + (e ? 'e' : '')) : '';
  const ti = $('#plTitle'); ti.textContent = t ? t.title : 'Nothing playing';
  $('#plArtist').textContent = t ? (a?.name || '') + (t.features ? ' feat. ' + t.features : '') : 'Pick a track to start';
  const b = $('#plEra'); b.hidden = !e; if (e) b.textContent = e.title;
  updateFs();
  const box = ti.parentElement; box.classList.remove('scroll');
  requestAnimationFrame(() => { if (ti.scrollWidth > box.clientWidth) { box.style.setProperty('--shift', -(ti.scrollWidth - box.clientWidth + 10) + 'px'); box.classList.add('scroll'); } });
}
function updatePlayingUI() {
  const playing = cur && !audio.paused;
  $('#btnPlay').innerHTML = $('#fsPlay').innerHTML = playing ? I.pause : I.play;
  $$('.row').forEach(r => { const on = r.dataset.tid === cur; const tt = $('.tt', r), tk = track(r.dataset.tid); if (tt && tk) tt.style.color = ttColor(tk) || ''; r.classList.toggle('playing', on); $('[data-play]', r) && ($('[data-play]', r).innerHTML = on && playing ? I.pause : I.play); });
}
const setRange = (el, p) => el.style.setProperty('--p', p + '%');
/** Position (0–1000) and elapsed seconds, shown in both the mini and the full screen player. */
function setPos(p, secs) { for (const [bar, txt] of [['#scrub', '#tCur'], ['#fsScrub', '#fsCur']]) { $(bar).value = p; setRange($(bar), p / 10); $(txt).textContent = fmt(secs); } }
const setTotal = secs => { $('#tTot').textContent = $('#fsTot').textContent = fmt(secs); };

/* ── Full screen player: the cover, over a blurred, drifting copy of itself ── */
const fsOpen = () => !$('#fs').hidden;
function updateFs() {
  if (!fsOpen()) return;
  const t = track(cur); if (!t) return;
  const src = $('#plCover img').getAttribute('src'), bg = $('#fsBg');
  $('#fsTitle').textContent = t.title; $('#fsArtist').textContent = $('#plArtist').textContent; $('#fsEra').textContent = tEra(t)?.title || '';
  if (bg.dataset.src === src) return;
  bg.dataset.src = src; $('#fsCover').innerHTML = `<img src="${src}" alt="" draggable="false">`;
  const old = [...bg.children], layer = document.createElement('div'); // the new colours fade in over the old ones
  layer.className = 'fs-layer'; layer.innerHTML = `<img src="${src}" alt="">`.repeat(4); bg.append(layer);
  setTimeout(() => old.forEach(x => x.remove()), 1200);
}
function openFs() {
  if (!cur) return toast('Play a track first');
  $('#fs').hidden = false; $('#app').inert = $('#player').inert = true; document.body.classList.add('fs-on');
  updateFs(); $('#fsPlay').focus();
}
function closeFs() {
  if (!fsOpen()) return;
  $('#fs').hidden = true; $('#app').inert = $('#player').inert = false; document.body.classList.remove('fs-on'); $('#btnFs').focus();
}
function initPlayer() {
  $('#btnPrev').innerHTML = I.prev; $('#btnNext').innerHTML = I.next; $('#btnShuffle').innerHTML = I.shuffle; $('#btnLoop').innerHTML = I.loop; $('#btnQueue').innerHTML = I.queue; $('#btnMute').innerHTML = I.vol;
  $('#btnFs').innerHTML = I.expand; $('#fsClose').innerHTML = I.chev; $('#fsPrev').innerHTML = I.prev; $('#fsNext').innerHTML = I.next; $('#fsShuffle').innerHTML = I.shuffle; $('#fsLoop').innerHTML = I.loop; $('#fsQueue').innerHTML = I.queue; $('#fsPlay').innerHTML = I.play;
  $('#btnFs').onclick = openFs; $('#fsClose').onclick = closeFs; $('#fsPlay').onclick = togglePlay; $('#fsNext').onclick = () => step(1); $('#fsPrev').onclick = () => step(-1); $('#fsQueue').onclick = openQueue;
  $('#btnPlay').innerHTML = I.play;
  $('#btnPlay').onclick = togglePlay; $('#btnNext').onclick = () => step(1); $('#btnPrev').onclick = () => step(-1);
  $('#btnShuffle').onclick = $('#fsShuffle').onclick = () => { shuffle = !shuffle; nextPick = null; ['#btnShuffle', '#fsShuffle'].forEach(s => $(s).classList.toggle('on', shuffle)); toast('Shuffle ' + (shuffle ? 'on' : 'off')); };
  $('#btnLoop').onclick = $('#fsLoop').onclick = () => { loop = { off: 'all', all: 'one', one: 'off' }[loop]; nextPick = null; ['#btnLoop', '#fsLoop'].forEach(s => { $(s).classList.toggle('on', loop !== 'off'); $(s).title = 'Loop: ' + loop; }); toast('Loop: ' + loop); };
  $('#btnQueue').onclick = openQueue;
  const sc = $('#scrub'); let drag = false;
  [sc, $('#fsScrub')].forEach(bar => {
    bar.oninput = () => { drag = true; setPos(+bar.value, bar.value / 1000 * (audio.duration || 0)); };
    bar.onchange = () => { if (audio.duration) audio.currentTime = bar.value / 1000 * audio.duration; drag = false; };
  });
  bindAudio = a => {
    a.ontimeupdate = () => { if (!drag) setPos(a.duration ? a.currentTime / a.duration * 1000 : 0, a.currentTime); transitionTick(); };
    a.onloadedmetadata = () => { setTotal(a.duration); const t = track(cur); if (t && !t.duration && isFinite(a.duration)) { t.duration = a.duration; save(t.artistId); $$(`.row[data-tid="${t.id}"] .dur`).forEach(d => d.textContent = fmt(t.duration)); } };
    a.onplay = a.onpause = updatePlayingUI; a.onended = () => step(1, true);
    a.onerror = () => {
      const t = track(cur); if (!t) return;
      // The browser said it could play this type but can't play this file (ALAC in an .m4a, for example): switch to the converted one
      if (session.transcode && !convert.has(t.fileKey) && a.error?.code >= 3) {
        convert.add(t.fileKey); const at = a.currentTime, loaded = a.onloadedmetadata;
        a.src = audioSrc(t); a.playbackRate = +$('#speed').value; toast('Converting this file for your browser…');
        if (at > 1) a.onloadedmetadata = () => { a.onloadedmetadata = loaded; a.currentTime = at; loaded(); };
        a.play().catch(() => { });
      } else toast('Could not play this file');
    };
  };
  bindAudio(audio);
  const sp = $('#speed'); sp.onchange = () => audio.playbackRate = +sp.value;
  const v = $('#vol'), fv = $('#fsVol'); const setVol = () => { audio.volume = v.value / 100; setRange(v, v.value); fv.value = v.value; setRange(fv, v.value); $('#btnMute').innerHTML = $('#fsMute').innerHTML = audio.muted || +v.value === 0 ? I.mute : I.vol; localStorage.lgVol = v.value; };
  v.oninput = () => { audio.muted = false; setVol(); }; v.value = localStorage.lgVol ?? 80; setVol();
  fv.oninput = () => { v.value = fv.value; v.oninput(); };
  $('#btnMute').onclick = $('#fsMute').onclick = () => { audio.muted = !audio.muted; if (fading) fading.muted = audio.muted; setVol(); };
  setRange(sc, 0);
}

let queueOpen = false;
function renderQueueIfOpen() { if (queueOpen && $('#queueList')) drawQueue(); }
function openQueue() {
  const dr = openDrawer({ title: 'Queue', body: '<div id="queueList"></div>', footer: '<button class="btn" id="clrQ" style="margin-right:auto">Clear queue</button><button class="btn" data-close2>Close</button>' });
  queueOpen = true; const old = closeDrawerFn; closeDrawerFn = () => { queueOpen = false; old(); };
  $('[data-close2]', dr).onclick = closeDrawer; $('#clrQ', dr).onclick = () => { queue = cur ? [cur] : []; drawQueue(); };
  drawQueue();
}
function drawQueue() {
  const el = $('#queueList'); if (!el) return;
  const items = queue.map(track).filter(Boolean);
  el.innerHTML = items.length ? items.map(t => { const e = tEra(t), a = artist(t.artistId); return `<div class="queue-item ${t.id === cur ? 'cur' : ''}" data-id="${t.id}"><div class="cover">${img(e ? e.cover : a?.image, (e?.title || a?.name || '') + (e ? 'e' : ''))}</div><div><b>${esc(t.title)}</b><small>${esc(a?.name)}${e ? ' · ' + esc(e.title) : ''}</small></div><span class="mono" style="color:var(--muted)">${fmt(t.duration)}</span></div>`; }).join('')
    : '<div class="empty"><p>The queue is empty.<br>Play a track or use “Add to queue”.</p></div>';
  $$('.queue-item', el).forEach(q => q.onclick = () => { history.push(cur); playTrack(q.dataset.id); });
}

/* ───────────── Sample data (metadata only) ───────────── */
function loadSample() {
  const a = { id: uid(), name: 'Sample Artist', bio: 'Demo data with no audio. Edit freely or delete the artist.', image: '' };
  const e1 = { id: uid(), artistId: a.id, title: 'First Sessions', yearStart: 2015, yearEnd: 2016, notes: 'Home-studio era. Most material only exists as low-quality rips.\nOften referenced in old forum threads.', cover: '' };
  const e2 = { id: uid(), artistId: a.id, title: 'Breakthrough', yearStart: 2018, yearEnd: 2019, notes: 'Official debut album cycle plus a stack of cut songs.', cover: '' };
  const T = (era, title, bucket, q, type, date, dur, extra = {}) => ({ id: uid(), artistId: a.id, eraId: era.id, title, bucket, quality: q, type, date, duration: dur, ...extra });
  state.artists.push(a); state.eras.push(e1, e2);
  state.tracks.push(
    T(e1, 'Basement Tape', 'unreleased', 'LQ', 'Demo', '2015', 142, { notes: 'Recorded on a phone mic.' }),
    T(e1, 'Midnight Loop', 'unreleased', 'Snippet', 'Leak', '2016-03-02', 38, { grail: true, altTitles: 'Loop 7, Untitled #4' }),
    T(e2, 'Skyline', 'released', 'Lossless', 'Release', '2018-09-14', 214),
    T(e2, 'Skyline (Stems)', 'stems', 'HQ', 'Stem', '2020-01-20', 214),
    T(e2, 'Cut Verse', 'unreleased', 'CDQ', 'Leak', '2019-06-11', 187, { features: 'Guest MC', grail: true, source: 'Private group buy' }),
    T(e2, 'Album Tracklist v3', 'tracklist', '', '', '2018', null));
  save(); render();
}

/* ───────────── Settings panel (liquid glass) ───────────── */
function settingsHtml() {
  const c = S();
  const sw = (k, label, hint) => `<label class="srow"><span><b>${label}</b><small>${hint}</small></span><span class="switch"><input type="checkbox" data-set="${k}" ${c[k] ? 'checked' : ''}><i></i></span></label>`;
  const seg = (v, label) => `<button type="button" data-color-mode="${v}" class="${c.colorMode === v ? 'on' : ''}">${label}</button>`;
  return `<div class="sp-head"><b>Settings</b><button class="icon-btn" data-sp-close title="Close">✕</button></div>
    <div class="sp-sec">Playback</div>
    ${sw('gapless', 'Gapless playback', 'Preload the next track so it starts the moment one ends')}
    ${sw('autoNext', 'Auto-play next track', 'Keep going through the list when a track finishes')}
    <div class="srow col"><span><b>Crossfade</b><small>Blend into the next track near the end</small></span>
      <span class="xfade"><input type="range" id="spXf" min="0" max="12" step="1" value="${c.crossfade}"><em id="spXfV">${c.crossfade ? c.crossfade + 's' : 'Off'}</em></span></div>
    <div class="sp-sec">Interface</div>
    <div class="srow col"><span><b>Track title color</b><small>Which color track names use</small></span>
      <div class="seg">${seg('era', 'Era color')}${seg('track', 'Track color')}${seg('play', 'Era on play')}</div>
      <small class="seg-hint" id="spHint">${{ era: 'Always the era’s color.', track: 'Whatever color you set on each track.', play: 'Track color, switching to the era’s color while it plays.' }[c.colorMode]}</small></div>`;
}
function closeSettings() { $('#settingsPanel')?.remove(); }
function openSettings(btn) {
  if ($('#settingsPanel')) return closeSettings();
  const p = document.createElement('div'); p.id = 'settingsPanel'; p.className = 'sp-glass'; p.innerHTML = settingsHtml();
  const r = btn.getBoundingClientRect();
  p.style.top = Math.round(r.bottom + 10) + 'px'; p.style.left = Math.max(12, Math.min(Math.round(r.left - 8), innerWidth - 352)) + 'px';
  document.body.appendChild(p);
  p.addEventListener('click', e => {
    if (e.target.closest('[data-sp-close]')) return closeSettings();
    const m = e.target.closest('[data-color-mode]'); if (!m) return;
    state.settings = { ...state.settings, colorMode: m.dataset.colorMode }; save(''); updatePlayingUI();
    $$('[data-color-mode]', p).forEach(b => b.classList.toggle('on', b === m));
    $('#spHint', p).textContent = { era: 'Always the era’s color.', track: 'Whatever color you set on each track.', play: 'Track color, switching to the era’s color while it plays.' }[m.dataset.colorMode];
  });
  p.addEventListener('change', e => { const k = e.target.dataset.set; if (!k) return; state.settings = { ...state.settings, [k]: e.target.checked }; save(''); });
  p.addEventListener('input', e => { if (e.target.id !== 'spXf') return; const v = +e.target.value; state.settings = { ...state.settings, crossfade: v }; $('#spXfV', p).textContent = v ? v + 's' : 'Off'; saveTyping(''); });
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-settings]');
  if (b) { e.stopPropagation(); return openSettings(b); }
  if (!e.target.closest('#settingsPanel')) closeSettings();
});

/* ───────────── Boot ───────────── */
document.addEventListener('click', e => { const a = e.target.closest?.('a[data-ext]'); if (a) { e.preventDefault(); leaveSite(a.href); } });
document.addEventListener('auxclick', e => { const a = e.target.closest?.('a[data-ext]'); if (a) { e.preventDefault(); if (e.button === 1) leaveSite(a.href); } }); // middle click would skip the warning
document.addEventListener('keydown', e => {
  const ae = document.activeElement, typing = /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && ae.type !== 'range'; // sliders keep focus after a drag
  if (e.key === 'Escape') { if (!closeDrawerFn) closeFs(); closeSettings(); closeDrawer(); $('#menuRoot').innerHTML = ''; if (typing) document.activeElement.blur(); }
  else if (!typing && e.key === '/') { e.preventDefault(); closeFs(); const q = $('#q'); if (q) q.focus(); else { location.hash = '#/'; setTimeout(() => $('#q')?.focus(), 30); } }
  else if (!typing && e.code === 'Space') { e.preventDefault(); togglePlay(); }
});
// A file dropped just outside a drop zone would otherwise make the browser leave the page and open it.
['dragover', 'drop'].forEach(ev => document.addEventListener(ev, e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); }));
(async function boot() {
  initPlayer();
  try { await loadState(); } catch (e) { if (e.server) { $('#app').innerHTML = `<div class="empty"><h3>The library could not be read</h3><p>${esc(e.message)}</p></div>`; return; } $('#app').innerHTML = '<div class="empty"><h3>Can’t reach the LocalGrid server</h3><p>Start it with <code>node server.js</code> and reload.</p></div>'; return; }
  render();
  window.addEventListener('beforeunload', e => {
    if (!dirty && !inflight) return;
    // Ask before leaving when the last save can't be guaranteed to arrive.
    const body = dirty ? pendingPatch().body : null, risky = saveFailed || (dirty && inflight) || bigInflight || (body && !fitsKeepalive(body));
    if (dirty) flush();
    if (risky) { e.preventDefault(); e.returnValue = ''; }
  });
})();
