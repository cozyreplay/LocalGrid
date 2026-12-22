# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm start`, `node server.js`, `start.bat` (Windows) or `./start.sh` (macOS/Linux) — runs the app at http://127.0.0.1:3000. `start.bat` also opens the browser.
- Env: `PORT` (default 3000), `HOST` (default `127.0.0.1`), `ACCESS_TOKEN` (alias `PASSWORD`) to require a login. Auth is off by default; set a token before using `HOST=0.0.0.0` (the server warns on startup if you don't).
- Requires Node 16+. No dependencies, build step, linter, or tests exist.

## Architecture

LocalGrid is a music archive / discography tracker: a zero-dependency Node HTTP server (`server.js`) plus a vanilla-JS single-page frontend (`public/`: `index.html`, `app.js`, `styles.css`). All storage is the server's `data/` directory (git-ignored: `db.json` and uploads are never committed): `data/db.json` plus `data/uploads/{audio,images}/`. The server creates the upload folders at startup and treats a missing `db.json` as an empty library.

**Auth (optional)** — when `ACCESS_TOKEN` is set, every request needs the `localgrid_auth` cookie (set by the `/login` form; HMAC of the token, HttpOnly, SameSite=Strict, 90 days) or an `X-Access-Token` / `Bearer` header. Unauthed pages get the login form, `/api` and `/files` get 401. `/logout` clears the cookie. Failed logins are throttled per IP (5 failures lock that IP for a minute).

**Server (`server.js`)** — one `http.createServer` handler. Routes:
- `GET/PUT /api/state` — the entire app state is one JSON blob in `data/db.json`. PUT replaces it wholesale (must contain `artists`, `eras`, `tracks` arrays, body limit 100 MB). Writes are atomic (tmp file + rename) and serialized via the `writing` promise chain. **Optimistic concurrency:** the blob carries a `version`; a PUT must send the version it last loaded or gets `409` (`{version}` is the current one). On success the server bumps it and returns `{ok, version}`.
- `POST /api/upload?kind=audio|images&ext=..` — raw-body upload streamed to `data/uploads/<kind>/<uuid>.<ext>`; returns `{url: "/files/<kind>/<name>", size}`.
- `DELETE /api/file?url=/files/...` and `GET/HEAD /files/...` — delete/serve uploads (immutable cache headers, Range support for audio seeking). `filePath()` whitelists the path shape (`/files/(audio|images)/[\w.-]+`) to prevent traversal. Use it for any path derived from user input.
- `POST /api/cleanup[?dry=1]` — orphan cleanup. It walks every string in `db.json` and deletes uploads nothing references; `dry=1` only reports. It runs inside the `writing` chain and skips files younger than 10 minutes (`GRACE_MS`), because an upload lands on disk before the client's debounced save references it.
- `GET /api/download?track=<id>` — one track's original bytes with a real filename. `?era=<id>` or `?artist=<id>` streams a zip (artist zips have one folder per era plus `Unsorted`). The zip writer is hand-rolled, stored (no compression), with CRC32 computed per file.
- `GET /api/backup?mode=db|full` — `db` is just `db.json`; `full` is a zip of `data/db.json` and all uploads. `db.json` is snapshotted inside the write chain first so a concurrent save can't tear it.
- Everything else GET/HEAD serves `public/` (`no-cache`, with a path-prefix check).

**Frontend (`public/app.js`)** — a single script with global mutable `state = {artists, eras, tracks, settings, version}` and a full re-`render()` approach (string-template HTML, `esc()` for escaping). Data model: artist → eras (`artistId`) → tracks (`artistId`, `eraId`, `fileKey` holds the audio URL when playable). Tracks have a `bucket` (released, unreleased, tracklist, stems, media) that drives the tabs, plus `quality`, `type`, `grail`, `altTitles`, `features`, `source`, etc. Mutations edit `state` in place then call `save()` (debounced 150 ms; `saveTyping()` uses 700 ms for per-keystroke inputs) → `flush()` PUTs the whole state, serialized through the `saving` promise chain, and stores the returned `version`. A 409 shows a "refresh" toast instead of overwriting. `beforeunload` flushes pending saves.

Binary data is never in state, only `/files/...` URLs. Deleting an entity should also call `delFile()` for its uploaded files, then `save()`, to avoid orphans (`/api/cleanup` is the safety net). `delFile()` only queues the URL; `flush()` deletes it after a save that no longer references it succeeds, so a rejected (409) save never loses files.

Sections of `app.js`, in order: storage (`loadState`, `save`/`flush`, `uploadFile`, `delFile`), helpers (`toast`, image resize/`dominant` colour), drawers/menus (`openDrawer`, `openMenu`), hash router + views (`#/` → `renderHome`, `#/artist/<id>` → `renderArtist`, `eraSection`, `trackRow`), downloads/backup, mutations (`deleteTrack/Era/Artist`), forms (`artistForm`, `eraForm`, `trackForm`, `batchForm`, `csvForm`), metadata parsing (filename conventions, ID3v2/ID3v1 for MP3, Vorbis comments for FLAC), folder import (`folderForm`; `groupFolders` maps selected folders to artist/era groups), CSV import, the player/queue (a single HTML `<audio>`, with `queue`/`history`/`cur`) and its full screen view (`openFs`/`updateFs`, `#fs`, sharing the mini player's state through `setPos`/`setTotal`), `loadSample()` demo data, and boot (global shortcuts: `/` focuses search, Space toggles play, Esc closes drawers).
