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

## Deploy

On the server, pull the backend commit containing the refreshed `web-static/` and run:

```sh
docker compose up -d --build
```

No extra DNS record is needed. On iPhone, open `https://ombor.me` in Safari. Use **Share → Add to Home Screen** to save a launcher icon. Image selection and camera input use Safari's picker; the offline speech input remains Android-only.

To preview the interface locally, use `npm run web`. Production exports leave the API origin unset, so Safari sends requests to the same origin as the site.
