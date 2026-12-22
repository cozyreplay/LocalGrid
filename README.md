<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="logo/">
    <img src="logo/" alt="LocalGrid" width="500">
  </picture>
</p>

A small, self-hosted web app for archiving music and tracking discographies. Built with Node.js and vanilla JavaScript, with zero dependencies.

## Screenshots

![Home page](screenshots/)

| Artist page | Adding a track |
| :---: | :---: |
| ![](screenshots/) | ![](screenshots/) |
| **Player and queue** | **Batch add** |
| ![](screenshots/) | ![](screenshots/) |
| **Settings** | **A fresh library** |
| ![](screenshots/) | ![](screenshots/) |

## Features

- Artists, eras and tracks, organised as a discography
- Upload audio and cover images, stored locally
- Import whole folders at once, with artists, eras and covers taken from the folder structure
- Built-in player with queue and history, with seeking support
- Full screen player with a moving background made from the cover art
- Backup and restore of your whole library
- Optional access token for password protection

## Requirements

- [Node.js](https://nodejs.org) 16 or newer. There is nothing else to install.

## Getting started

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

If you set `HOST=0.0.0.0`, set `ACCESS_TOKEN` too.

## Your data

Everything is stored in the `data/` folder: `data/db.json` holds your library and `data/uploads/` holds audio and images. Both are created on first run and are git-ignored, so they won't be committed to your fork. Back up the `data/` folder to keep your library safe.

## License

[MIT](LICENSE) © cozyreplay
