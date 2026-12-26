<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="logo/logo-dark.svg">
    <img src="logo/logo-light.svg" alt="LocalGrid" width="500">
  </picture>
</p>

A small, self-hosted web app for archiving music and tracking discographies. Built with Node.js and vanilla JavaScript, with zero dependencies.

## Screenshots

![Home page](screenshots/home.png)

| Artist page | Adding a track |
| :---: | :---: |
| ![Artist page](screenshots/artist.png) | ![Adding a track](screenshots/add-track.png) |
| **Player and queue** | **Batch add** |
| ![Player and queue](screenshots/queue.png) | ![Batch add](screenshots/batch.png) |
| **An era, with tracks that are not available** | **Warning before an external link** |
| ![An open era](screenshots/era.png) | ![External link warning](screenshots/leaving.png) |
| **Full screen player** | **Search** |
| ![Full screen player](screenshots/fullscreen.png) | ![Search](screenshots/search.png) |
| **Settings** | **A fresh library** |
| ![Settings](screenshots/settings.png) | ![A fresh library](screenshots/fresh.png) |

<sub>The artists, songs and artwork shown are made up.</sub>

## Features

**Your archive**

- Artists, eras and tracks, organised as a discography, with quality, type, version, source, notes and a "Grail" mark
- Every artist is its own folder, with eras as subfolders and music and images inside
- Search across artists, eras and tracks
- "Not available" tracks with links to other sites, and a warning before leaving yours
- Built for large libraries: saving stays fast with tens of thousands of tracks

**Adding and moving music**

- Batch upload that reads titles, features, quality and dates from tags and file names
- Import whole folders of music at once, with artists, eras and covers taken from the folder structure
- Import a spreadsheet (CSV) to catalogue tracks without audio
- Export an artist or era as a `.zip` and import it into another LocalGrid
- Backup and restore of your whole library

**Listening**

- Player with a queue, shuffle, loop, playback speed, gapless playback and crossfade
- Full screen player with a moving background made from the cover art
- Optional conversion of audio a browser can't play, if ffmpeg is installed

**Sharing**

- Optional access token for password protection
- Optional guest mode: anyone can browse and listen, only you can edit

## Requirements

- [Node.js](https://nodejs.org) 16 or newer. There is nothing else to install.
- Optional: [ffmpeg](https://ffmpeg.org), for playing formats a browser does not support, such as AIFF or ALAC.

## Getting started

**Download the zip:** get the pre-packaged `localgrid.zip` from the [Releases page](https://github.com/cozyreplay/LocalGrid/releases) and unzip it.

**Or clone the repository:**

```sh
git clone https://github.com/cozyreplay/LocalGrid.git
cd LocalGrid
```

Then start it:

- **Windows:** double-click `start.bat`
- **macOS / Linux:** run `./start.sh`
- **Any platform:** `npm start` or `node server.js`

Open http://127.0.0.1:3000.

## Configuration

Set these environment variables before starting:

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | Port to listen on |
| `HOST` | `127.0.0.1` | Interface to bind. Use `0.0.0.0` to expose on your network |
| `ACCESS_TOKEN` | *(none)* | Require a login with this token. Alias: `PASSWORD` |
| `GUEST_MODE` | *(off)* | Set to `1` to let visitors browse and listen without the token. Needs `ACCESS_TOKEN` |
| `FFMPEG_PATH` | `ffmpeg` | Where to find ffmpeg, if it is not on the PATH |
| `TRANSCODE_CACHE_MB` | `2048` | Disk space for converted audio, in `data/cache/` |

If you set `HOST=0.0.0.0`, set `ACCESS_TOKEN` too.

### Sharing with guests

```sh
HOST=0.0.0.0 ACCESS_TOKEN=choose-a-long-one GUEST_MODE=1 node server.js
```

Visitors can browse, search, stream and open links. Editing, uploading, downloads, exports and backups need the token: use **Sign in** and enter it. Guests see everything you write in a track's details, including source, notes and the original file name, and streamed audio can always be saved by someone determined. On the internet, put LocalGrid behind HTTPS, or the token is sent unencrypted.

## Your data

Everything is stored in the `data/` folder, which is created on first run and git-ignored:

```
data/
  library.json              settings
  artists/
    k3j9x0abmf2q/           one folder per artist, with a random name
      artist.json           who it is, plus tracks without an era
      photo-1a2b3c4d.jpg
      x81hd02lqp7z/         one folder per era
        era.json            the era and its tracks
        cover-5e6f7a8b.jpg
        My-Song-9c0d1e2f.mp3
```

- **Share or move an artist or era:** use **Export** on the artist page or an era's menu, then **Import** in the other LocalGrid. A folder copied straight from `data/artists/` works too.
- **Back up:** use **Export Backup** on the home page, or copy the `data/` folder.
- **Restore:** use **Import** and choose the backup `.zip`. Settings are not imported.

Libraries from older versions (`data/db.json` and `data/uploads/`) are converted the first time you start this version. The old database is kept as `data/db.json.bak`.

## License

[MIT](LICENSE) © cozyreplay
