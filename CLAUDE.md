# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm start`, `node server.js`, `start.bat` (Windows) or `./start.sh` (macOS/Linux) — runs the app at http://127.0.0.1:3000. `start.bat` also opens the browser.
- Env: `PORT` (default 3000), `HOST` (default `127.0.0.1`), `ACCESS_TOKEN` (alias `PASSWORD`) to require a login. Auth is off by default; set a token before using `HOST=0.0.0.0` (the server warns on startup if you don't).
- Optional env: `GUEST_MODE=1` (needs `ACCESS_TOKEN`; the server exits without one), `FFMPEG_PATH` (default `ffmpeg` on the PATH), `TRANSCODE_CACHE_MB` (default 2048).
- Requires Node 16+. No dependencies, build step, linter, or tests exist.

## Architecture

LocalGrid is a music archive / discography tracker: a zero-dependency Node HTTP server (`server.js`, with all disk access in `storage.js`) plus a vanilla-JS single-page frontend (`public/`: `index.html`, `app.js`, `styles.css`).

**Storage (`storage.js`)** — one folder per artist, one subfolder per era, media next to the JSON that describes it. Folder names are the random ids:

```
data/library.json                          settings, version, digest
data/artists/<artistId>/artist.json        artist fields + tracks without an era; photo, banner and that audio sit beside it
data/artists/<artistId>/<eraId>/era.json   era fields + its tracks; cover and audio sit beside it
data/incoming/                             uploads no saved entity references yet
data/pending-save.json                     journal, exists only during a save (replayed on load after a crash)
data/cache/                                converted audio, safe to delete (see Transcoding)
```

- The API and frontend still see a single state object; `split()` turns it into files and `scan()` joins them. On disk, media fields are bare file names (`image`, `banner`, `cover`, `file`), and `artistId`/`eraId` are implied by the folder.
- Media file names are unique in the library (`<slug>-<8 hex>.<ext>`), and the URL is `/files/<name>` without a folder. Moving a track to another era moves its file (`apply()`) but keeps its URL. Always go through `store.resolve(url)`, which looks the name up in an index; never build a path from a URL.
- `load()` rereads disk on every `GET /api/state`, so folders added or edited by hand are picked up. The `digest` in `library.json` detects such changes and bumps `version`, so a stale tab gets 409 rather than undoing them. Unreadable or duplicate folders are skipped with a warning and never modified.
- `migrate()` converts the old layout (`data/db.json` + `data/uploads/`) once, on startup, keeping `db.json.bak`.
- All of it runs one task at a time through `enqueue()`.

**Auth (optional)** — when `ACCESS_TOKEN` is set, every request needs the `localgrid_auth` cookie (set by the `/login` form; HMAC of the token, HttpOnly, SameSite=Strict, 90 days) or an `X-Access-Token` / `Bearer` header. Unauthed pages get the login form, `/api`, `/files` and `/transcode` get 401. `GET /login` always shows the form, `/logout` clears the cookie. Failed logins are throttled per IP (5 failures lock that IP for a minute).

**Guest mode (optional)** — with `GUEST_MODE=1`, requests without the token are guests. `guestMay()` in `server.js` is an allowlist (GET/HEAD of `/api/state`, `/files/`, `/transcode/` and `public/`); everything else gets 403, so a new `/api` route is private until it is added there. `GET /api/state` includes `session: {role, auth, transcode}`; guests get a copy cached for up to 30 s, without `warnings`. In the frontend, `isGuest()` hides editing controls and makes `save()` a no-op (a guest's settings go to `localStorage`), but the server is what enforces it.

**Transcoding (optional, `transcode.js`)** — if ffmpeg with libmp3lame is found at startup, `GET /transcode/<name>` serves a library file as MP3. It converts once to `data/cache/<name>.mp3` and then serves that with Range support (Safari needs a known length). At most two conversions run at once, and the oldest results are dropped over the size limit. `INPUT` restricts the formats and protocols ffmpeg may open; keep that, since files can come from strangers. `audioSrc(t)` in `app.js` picks this URL when the browser can't play the type, and the player's `onerror` switches to it when a file fails to decode.

**Server (`server.js`)** — one `http.createServer` handler. Routes:
- `GET/PUT/PATCH /api/state` — GET returns the entire library as one JSON object (plus `warnings`). PATCH, which the frontend uses, sends only the artists that changed (`{version, settings, artists, eras, tracks, removed: [artistId]}`, each artist with all of its eras and tracks), so the cost of a save follows the size of the artist rather than the library. PUT replaces the whole library. Body limit 100 MB. **Optimistic concurrency:** both must send the version they last loaded or get `409` (`{version}` is the current one). On success the server bumps it and returns `{ok, version}`.
- `POST /api/upload?kind=audio|images&ext=..&name=..` — raw-body upload streamed to `data/incoming/`; returns `{url: "/files/<name>", size}`. The first save that references it moves it into the right folder.
- `DELETE /api/file?url=/files/...` and `GET/HEAD /files/<name>` — delete/serve media (immutable cache headers, Range support for audio seeking).
- `POST /api/cleanup[?dry=1]` — deletes audio/images in the library folders and `incoming/` that nothing references; `dry=1` only reports. It skips files younger than 10 minutes (`GRACE_MS`), because an upload lands on disk before the client's debounced save references it, and refuses to run while any artist folder is unreadable.
- `GET /api/download?track=<id>` — one track's original bytes with a real filename. `?era=<id>` or `?artist=<id>` streams a zip (artist zips have one folder per era plus `Unsorted`). The zip writer is hand-rolled, stored (no compression), with CRC32 computed per file.
- `GET /api/export?artist=<id>` or `?era=<id>` — zip of that folder exactly as stored, for import into another LocalGrid.
- `GET /api/backup?mode=full|json` — zip of `data/library.json` and `data/artists/`, with or without media. JSON is snapshotted, media is looked up as it is written.
- Everything else GET/HEAD serves `public/` (`no-cache`, with a path-prefix check).

**Frontend (`public/app.js`)** — a single script with global mutable `state = {artists, eras, tracks, settings, version}` and a full re-`render()` approach (string-template HTML, `esc()` for escaping). Data model: artist → eras (`artistId`) → tracks (`artistId`, `eraId`, `fileKey` holds the audio URL when playable). Tracks have a `bucket` (released, unreleased, tracklist, stems, media) that drives the tabs, plus `quality`, `type`, `grail`, `altTitles`, `features`, `source`, etc. A track with `unavailable: true` is a "Not available" entry: it has `links: [{url, label}]` instead of a play button. Use `playable(t)`, not `t.fileKey`, to decide whether something can be played, and read links only through `linksOf(t)`, which drops anything that isn't http(s). External links must open through `leaveSite(url)`, which shows the warning. Mutations edit `state` in place then call `save()` (debounced 150 ms; `saveTyping()` uses 700 ms for per-keystroke inputs) → `flush()` PATCHes the artists whose JSON differs from the `saved` snapshot, serialized through the `saving` promise chain, and stores the returned `version`. `save()` compares every artist; `save(artistId)` compares only that one and `save('')` only settings, so pass an id only when nothing else changed. Import loops use `saveSoon(artistId)` (every 2 s). A 409 shows a "refresh" toast instead of overwriting. `beforeunload` flushes pending saves.

Binary data is never in state, only `/files/...` URLs. Deleting an entity should also call `delFile()` for its uploaded files, then `save()`, to avoid orphans (`/api/cleanup` is the safety net). `delFile()` only queues the URL; `flush()` deletes it after a save that no longer references it succeeds, so a rejected (409) save never loses files.

Built for libraries of tens of thousands of tracks: `track(id)`/`era(id)` are indexed lookups that rely on `state.tracks`/`state.eras` only being pushed to or replaced (never spliced or sorted in place), rows of a closed era are not in the DOM until it is opened, and eras over 150 tracks only keep the 50-row blocks near the screen in it (`watchBlocks`; so change `state` and `ui`, never just a row's element, and use `shownIds`, not the DOM, for "tracks on this page"), and per-artist counts come from one pass (`allStats`).

Sections of `app.js`, in order: storage (`loadState`, `save`/`flush`, `uploadFile`, `delFile`), helpers (`toast`, image resize/`dominant` colour), drawers/menus (`openDrawer`, `openMenu`), hash router + views (`#/` → `renderHome`, `#/artist/<id>` → `renderArtist`, `eraSection`, `trackRow`, `matcher`/`closest` typo-tolerant search, used by `searchTracks`/`revealTrack` for the home page and `searchEras`/`drawEras` for the artist page, where `openSet()` says which eras are open), downloads/backup, mutations (`deleteTrack/Era/Artist`), forms (`artistForm`, `eraForm`, `trackForm`, `batchForm`, `csvForm`), metadata parsing (filename conventions, ID3v2/ID3v1 for MP3, Vorbis comments for FLAC), music folder import (`folderForm`; `groupFolders` maps selected folders to artist/era groups), LocalGrid folder import (`archiveForm`; `readZip` → `parseArchive` → `importPack`, for exported artist/era folders, zips and backups of either layout; content is untrusted, so only known fields are kept), CSV import, the player/queue (a single HTML `<audio>`, with `queue`/`history`/`cur`) and its full screen view (`openFs`/`updateFs`, `#fs`, sharing the mini player's state through `setPos`/`setTotal`), `loadSample()` demo data, and boot (global shortcuts: `/` focuses search, Space toggles play, Esc closes drawers).
