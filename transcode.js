'use strict';
// Optional: converts audio a browser can't play to MP3 with ffmpeg, if the host has it. Without ffmpeg everything else works the same.
// The result is a complete file in data/cache/, not a live stream, because Safari only plays (and seeks in) audio of a known length.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const MAX_JOBS = 2, MAX_WAITING = 50, TIMEOUT_MS = 10 * 60 * 1000;
const CACHE_MB = +process.env.TRANSCODE_CACHE_MB || 2048;
const AUDIO = /\.(mp3|flac|wav|m4a|ogg|aac|opus|aiff?)$/i;
// Library files can come from anybody. Only real audio containers may be opened: a playlist posing as an .mp3 could make ffmpeg read other files or URLs.
const INPUT = ['-protocol_whitelist', 'file', '-format_whitelist', 'mp3,flac,wav,w64,aiff,ogg,aac,mov,mp4,m4a,3gp,3g2,mj2,matroska,webm'];

module.exports = function createTranscoder(DATA) {
  const CACHE = path.join(DATA, 'cache'), jobs = new Map(), waiting = []; // jobs: name → promise of the finished file
  let running = 0, usable = false;

  /** Is there an ffmpeg that can write MP3? */
  const ready = new Promise(resolve => {
    let out = ''; const p = spawn(FFMPEG, ['-hide_banner', '-encoders'], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
    p.stdout.on('data', d => out += d);
    p.on('error', () => resolve(false)); p.on('close', () => resolve(/\blibmp3lame\b/.test(out)));
  }).then(ok => {
    if (ok) { fs.mkdirSync(CACHE, { recursive: true }); for (const f of fs.readdirSync(CACHE)) if (f.endsWith('.tmp')) fs.unlink(path.join(CACHE, f), () => { }); }
    return usable = ok;
  }).catch(() => false);

  /** Drop the longest unused results once the cache is over its limit. */
  function trim(keep) {
    const all = fs.readdirSync(CACHE).filter(f => f.endsWith('.mp3')).map(f => { const file = path.join(CACHE, f), st = fs.statSync(file); return { file, size: st.size, t: st.mtimeMs }; }).sort((a, b) => a.t - b.t);
    let total = all.reduce((s, f) => s + f.size, 0);
    for (const f of all) { if (total <= CACHE_MB * 1048576) break; if (f.file === keep) continue; try { fs.unlinkSync(f.file); total -= f.size; } catch { } }
  }

  const convert = (src, dest) => new Promise((resolve, reject) => {
    const tmp = dest + '.tmp'; let err = '';
    const p = spawn(FFMPEG, ['-nostdin', '-v', 'error', '-y', ...INPUT, '-i', src, '-map', '0:a:0', '-map_metadata', '-1', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '256k', '-f', 'mp3', tmp], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    const timer = setTimeout(() => p.kill('SIGKILL'), TIMEOUT_MS);
    p.stderr.on('data', d => { if (err.length < 2000) err += d; });
    p.on('error', e => { clearTimeout(timer); reject(e); });
    p.on('close', code => {
      clearTimeout(timer);
      try { if (code !== 0) throw new Error(err.trim().split('\n')[0] || 'ffmpeg failed'); fs.renameSync(tmp, dest); trim(dest); resolve(dest); }
      catch (e) { fs.unlink(tmp, () => { }); reject(e); }
    });
  });
  const next = () => { while (running < MAX_JOBS && waiting.length) { running++; waiting.shift()().finally(() => { running--; next(); }); } };

  /** Path of the MP3 version of a library file, converting it first if needed. Names are unique and files never change, so results stay valid. */
  function get(src) {
    const name = path.basename(src), dest = path.join(CACHE, name + '.mp3');
    if (!usable || !AUDIO.test(name)) return Promise.resolve(null);
    if (jobs.has(name)) return jobs.get(name);
    if (fs.existsSync(dest)) { const now = new Date(); fs.utimes(dest, now, now, () => { }); return Promise.resolve(dest); }
    if (waiting.length >= MAX_WAITING) return Promise.reject(new Error('Too many conversions at once, try again in a moment'));
    const job = new Promise((resolve, reject) => waiting.push(() => convert(src, dest).then(resolve, reject)));
    jobs.set(name, job); const done = () => jobs.delete(name); job.then(done, done); next();
    return job;
  }
  const forget = url => { const m = /^\/files\/([\w.-]+)$/.exec(url || ''); if (usable && m) fs.unlink(path.join(CACHE, m[1] + '.mp3'), () => { }); };
  return { ready, get, forget, available: () => usable };
};
