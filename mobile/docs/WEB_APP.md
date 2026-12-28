# Ombor web app

The Expo app exports as a single-page website for Safari and other browsers. The production site is served at `https://ombor.me` by the existing Caddy container. It shares the backend origin, so browser login uses the backend's HTTP-only session cookie; the cookie is not copied to local storage or JavaScript.

## Build

From this directory, export the web app with a relative API origin:

```powershell
Remove-Item Env:EXPO_PUBLIC_API_ORIGIN -ErrorAction SilentlyContinue
npm run build:web
```

On Linux or macOS, run `env -u EXPO_PUBLIC_API_ORIGIN npm run build:web`.

The static site is written to `dist/`. Replace the contents of the backend repository's `web-static/` directory with `dist/` and commit that export. The Caddy fallback serves the app routes from `index.html`; `/api/*` and `/uploads/*` still go to the backend.

The web build includes the same checksum-verified Uzbek TinyASR model and WASM runtime used by Android. The model download is about 33 MB. On the product form, users explicitly download it once; the compressed model is saved in the browser Cache API and the app shell/runtime are cached by a service worker. Later recognition runs locally without sending audio to the server. Safari may evict site data when device storage is low, so the download button returns if the cache is removed. Microphone access requires HTTPS and user permission. API login, inventory reads, and product saves still need a network connection. The TinyASR library/model is GPL-3.0-or-later; its license is included with the static assets.

`npm run build:web` stages the model from `.tools/tinyasr-f23187c/artifacts/assets` (or `TINYASR_DEMO_PATH`, default `E:\Speech-to-text-Uzbek`) into the export after Metro finishes. The model and VAD checksums must match the native Android assets.

## Deploy

On the server, pull the backend commit containing the refreshed `web-static/` and run:

```sh
docker compose up -d --build
```

No extra DNS record is needed. On iPhone, open `https://ombor.me` in Safari. Use **Share → Add to Home Screen** to save a launcher icon. Image selection and camera input use Safari's picker; product dictation uses the locally cached TinyASR model.

To preview the interface locally, use `npm run web`. Production exports leave the API origin unset, so Safari sends requests to the same origin as the site.
