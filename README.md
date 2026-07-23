# HTML5 GameDistribution local player

Local parent player + tools for testing GameDistribution HTML5 iframe games offline.

## Contents

- `play-example.html` — minimal entry that loads `js/loadsdk.js`
- `js/loadsdk.js` — boot UI, SDK load, play pipeline
- `js/admanager.js` — mock ads (`inter+test` / `reward+test`)
- `js/main.min.js` — local GD parent SDK
- `download_gd_iframe.py` — download iframe game packages for local serving
- `docs/` — design notes

## Quick start

```bash
./start-server.sh
# open http://localhost:8080/play-example.html
# js:     http://localhost:8080/js/loadsdk.js
# prod:   http://43.224.34.197:8080/html5/js/loadsdk.js
```

## Download a game iframe offline

```bash
python3 download_gd_iframe.py "https://html5.gamedistribution.com/rvvASMiM/<gameId>/index.html?..." \
  --out ~/Downloads/gd-<gameId> \
  --link-parent .
```

Then open:

`http://localhost:8080/rvvASMiM/<gameId>/index.html`
