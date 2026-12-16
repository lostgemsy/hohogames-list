# HOHO GAMES

A Chrome DevTools extension that scans a web page for **web game files**
(Unity WebGL, Godot, Construct 2/3, GameMaker HTML5, Defold, Phaser/PixiJS,
and generic WASM-based engines) and bundles only the game into one clean
`.zip` — instead of downloading every single network request on the page.

Originally forked from [network-zipper](https://github.com/genizy/network-zipper).

## Install (unpacked)

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and select this folder
4. Open **DevTools** (F12) on any page → click the **HOHO GAMES** tab

## How to use it

1. Open DevTools on the game's page, then load/refresh the game.
2. The **HOHO GAMES** panel automatically detects game engine files as
   they load (Smart Game Scan is on by default) — no need to dig through
   the Network tab yourself.
3. Click **Download Zip**. You get one archive containing just the
   detected game files, organized into folders by engine type.
4. If a game isn't being detected, open the gear icon (settings) and:
   - make sure the right engine is enabled, or
   - add a custom match pattern for that site, or
   - turn off **Smart Game Scan** to fall back to a full network capture.

## v1.2 — the "actually finish the project" update

- **Fixed the `.data` file that never comes down right.** When DevTools
  hadn't kept a file's body (common for big Unity `.data`/`.wasm` files),
  the fallback re-fetch was replaying the *original* request's headers —
  including `Range` and conditional headers like `If-None-Match`. That
  meant the replayed request could come back as a partial chunk (206) or
  an empty `304 Not Modified`, which looked like "it never downloads."
  Those headers (plus `Range`/cookie/referrer-type headers the browser
  won't let JS set anyway) are now stripped before any fallback fetch, and
  fetches include credentials so cookie-gated assets have a real chance.
- **Explicit 0-byte / failed-file detection.** Every file is checked after
  capture; anything that comes back empty or errors is never written into
  the zip, is tagged **FAILED** / **0 BYTES** right in the file list, and
  gets a dedicated **Retry Failed** button plus an entry in `errors.log`
  and `hoho_manifest.json` inside the zip.
- **A real zip manifest** (`hoho_manifest.json`) listing every bundled
  file's path, size, and how it was captured — so you can verify nothing
  is silently broken.
- **Faster, smarter zipping** — already-compressed assets (`.wasm`,
  `.data`, images, audio) are stored instead of re-deflated; configurable
  to always-compress or never-compress instead.
- **Parallel downloads with retries** — configurable concurrency and
  per-file retry attempts instead of one at a time with no retry.
- **Many more engines detected**: Cocos2d-x/Cocos Creator, PlayCanvas,
  RPG Maker MV/MZ, Ren'Py web, Scratch, Flash/Ruffle, Twine, on top of the
  previous list.
- **Multi-game auto-organizing** — aggregator/arcade pages hosting more
  than one game are automatically split into `Game 1/`, `Game 2/`, etc.
  instead of mixing every game's files into one folder.
- **A file previewer** — click any filename in the list to see an image
  thumbnail, an audio/video player, a text/code snippet, or a hex preview
  for unknown binary, before you download anything.
- **Real animations** — rows and groups fade/slide in, the settings and
  preview panels pop in smoothly, and downloads show a real progress bar.
- **HOHO GAMES website link** in the footer:
  https://sites.google.com/view/hohogames2g/home (by fexds).

## v1.1 fixes

- **0-byte / broken files fixed** — file bytes are now read from the body
  DevTools already captured (`request.getContent`) instead of re-`fetch()`ing
  every binary file, which many game CDNs blocked via CORS and silently
  produced empty files. A direct fetch is only used as a fallback, and if
  neither works the file is skipped (and logged) instead of being written
  as an empty placeholder.
- **Partial/range-request corruption fixed** — some CDNs serve one asset as
  several HTTP 206 range responses; the scanner now keeps the most complete
  version instead of the first (possibly partial) one.
- **"Sometimes nothing shows up" fixed** — clearing the scan on page
  navigation now happens atomically with the first new request instead of
  racing an independent navigation event, so a refresh can no longer wipe
  out the very files it just captured.
- **Real, playable folder structure** — the zip now contains a single
  `Game/` folder with `index.html` at its root and the site's actual
  subfolders preserved (`Build/`, `StreamingAssets/`, `TemplateData/`,
  etc.), so internal references between files still resolve, instead of
  files being scattered by engine type.
- **SDK organizer** — recognized platform SDKs (Yandex Games, CrazyGames,
  Poki, GameDistribution, GameMonetize, Y8, or your own custom patterns)
  are bundled into `Game/sdk/<platform>/` alongside the game rather than
  being dropped or scattered.
- **Rounder, cleaner UI** — pill-shaped buttons, card-style file groups,
  softer shadows; still strict black & white (Noir / Paper).

## Key features over the original Network Zipper

- **Game-aware scanner** — recognizes Unity WebGL (`.data`, `.wasm`,
  `.framework.js`, `.loader.js`, `/Build/`, `/StreamingAssets/`), Godot
  (`.pck`), Construct 2/3, GameMaker HTML5, Defold, Phaser/PixiJS, and a
  generic WASM/binary catch-all for anything else.
- **Only downloads what matters** — by default the zip contains just the
  detected game files (plus same-origin HTML/JS/CSS needed to run them),
  not the entire site's ads, fonts, and trackers.
- **Auto-clears on navigation** — stops files from a previous page/site
  bleeding into the same scan and cluttering the zip with unrelated
  folders.
- **Configurable output structure** — playable `Game/` folder with real
  relative paths (default), flatten everything into one folder, or mirror
  the original site's full host/path structure.
- **Ignore list** for ad/analytics/tracking domains so they never get
  swept into "core support files."
- **Custom match patterns** for games that don't fit a known engine.
- **Strict black & white UI** (Noir / Paper themes), select-all/none,
  per-file checkboxes, and a settings panel for everything above.

## Notes

- Everything runs locally in your browser; nothing is uploaded anywhere.
- Respect the terms of service of the sites/games you download from —
  this tool is for personal backups / offline use of content you're
  allowed to access, not for redistributing other people's games.
