# subhibhat.com

Personal portfolio of Subhibhat (Oat) Srikam, a Go, Next.js and TypeScript developer from Sisaket, Thailand.

It is a single page with one character: **Khai Tun**, a small 3D cartoon pug who lives on the page. He wanders about, sits, sniffs the floor and naps, choosing what to do by himself, watches the cursor, and makes sounds that are synthesised in the browser.

## Features

- **Cartoon pug**: one smooth, continuous body drawn by ray marching a signed distance field in a shader (`src/lib/pug/shader.js`), so there is no model file and no seams between parts. His poses, walking and moods live in `src/lib/pug/rig.js`, and `src/lib/PugScene.svelte` puts him on the page. Click him and he says something. The earlier particle version is still in `src/lib/MorphScene.svelte` and `src/lib/shapes/`, including the weather and special-day poses, which the new pug doesn't have yet.
- **His own mind**: he picks what to do next (walk, sit, sniff, stand, nap) with weights in `ACTIONS` in `src/lib/pug/rig.js`, and wanders only in his own patch of the page, away from the name.
- **Live weather**: current conditions come from [Open-Meteo](https://open-meteo.com/), which needs no API key (`src/lib/weather.js`). Everyone sees Sisaket's weather, Oat's home. The header shows it. (The earlier particle pug also changed pose with the sky.)
- **Your own weather (opt-in)**: if a visitor allows it, the header shows their own place and weather instead (`src/lib/visitorLocation.js`). The position is rounded to about 1 km and is never stored. In Thailand the province is named in the browser with no extra request. Elsewhere the city is named by [BigDataCloud](https://www.bigdatacloud.com/)'s client-side reverse geocoder.
- **Privacy consent**: nothing optional runs until the visitor says yes (`src/lib/consent.js`, `CookieConsent.svelte`). There are two categories, "remember my settings" (theme and sound saved in `localStorage`) and "weather where you are". Without a choice the switches still work but are forgotten on reload. The choice is kept for a year, then asked again.
- **Special days** (earlier particle version only, for now): Khai Tun dresses up on year end (24–31 Dec), new year (1–3 Jan), Songkran (13–15 Apr), Halloween (31 Oct) and his birthday (4 Nov). Dates are checked in Thai time (`src/lib/occasions.js`).
- **Generated sound**: music, ambience and effects are made with the Web Audio API and there are no audio files (`src/lib/sound/`). Sound is off until the visitor switches it on. If they allowed saving settings, it comes back on their first click, tap or key press on later visits, as browsers require.
- **Theme**: light and dark, following the system setting until you pick one. A saved choice (if settings are allowed) is applied before first paint to avoid a flash.
- **Header details**: a live clock in `Asia/Bangkok` time, a typed name animation and social links.

## Tech stack

| Area | Tools |
| --- | --- |
| UI | [Svelte 5](https://svelte.dev/) (runes) |
| 3D | [Three.js](https://threejs.org/) |
| Build | [Vite](https://vite.dev/) |
| Audio | Web Audio API |
| Weather | Open-Meteo forecast API |
| Hosting | Vercel |

## Getting started

You need Node.js (CI uses Node 26) and npm.

```bash
npm install
npm run dev       # dev server with hot reload
npm run build     # production build into dist/
npm run preview   # serve the production build locally
```

## Previewing weather and special days

Add query parameters to see a state without waiting for it:

- `?weather=<condition>` where the condition is one of `clear`, `clearNight`, `partly`, `partlyNight`, `cloudy`, `cold`, `fog`, `drizzle`, `rain`, `storm`, `snow`
- `?occasion=<key>` where the key is one of `yearEnd`, `newYear`, `songkran`, `halloween`, `birthday`

For example: `http://localhost:5173/?weather=storm&occasion=halloween`

In dev mode a test panel (`WeatherTestPanel.svelte`) also appears, and it changes both live. It is not included in production builds.

## Project structure

```
index.html                 entry point, fonts, early theme script
src/
  main.js                  mounts the app
  App.svelte               layout: header, hero, footer
  app.css                  global styles and theme tokens
  lib/
    PugScene.svelte        puts Khai Tun on the page: layout, camera, boops
    pug/rig.js             his poses, walking and what he decides to do
    pug/shader.js          draws him as one smooth cartoon body
    MorphScene.svelte      the earlier particle version (not used)
    SphereScene.svelte     the original sphere-only scene (kept as an alternative)
    Weather.svelte         header weather readout and place name
    CookieConsent.svelte   privacy consent banner
    WeatherTestPanel.svelte  dev-only preview controls
    SoundToggle.svelte, ThemeToggle.svelte, TypedName.svelte
    occasions.js           special days and their dates
    weather.js             Open-Meteo client and condition mapping
    consent.js             privacy choices and what they gate
    visitorLocation.js     opt-in visitor location lookup
    provinces.js           nearest Thai province from coordinates
    weatherIcons.js        weather icons
    socials.js             social links and icon paths
    works.js, Works.svelte things Oat has made, one line under the name
    shapes/                particle layouts for the earlier version
    sound/                 Web Audio engine, music, ambience and cues
public/                    favicon
```

## Screenshots

`npm run shots` saves screenshots of the page into `shots/` (not committed): phone, tablet portrait and landscape, laptop and a wide monitor, in the dark and light themes, with Khai Tun held in each of his moods (sit, stand, sniff, lie, and three frames of walking). It builds the site in a `shots` mode, which is production plus a small `window.__khaiTun` handle used to hold him in one action, serves it on port 4179 and drives it with Playwright.

The first time, install the browser Playwright uses:

```bash
npm install
npx playwright install chromium
npm run shots
```

## Deployment

The site is hosted on Vercel, which is connected to this repository in Vercel's own settings, so there is no config file here. It builds with `npm run build` and serves `dist/`. Branches other than the production one get preview deployments.

## Notes

- To change the links, edit `src/lib/socials.js`. Icon paths use a 24×24 viewBox, and `filled: true` marks solid glyphs rather than outlines. To change the works under the name, edit `src/lib/works.js`; the line only drifts sideways when it's wider than the screen.
- To add a special day, add an entry to `OCCASIONS` in `src/lib/occasions.js` and a matching pose in `src/lib/shapes/occasionPoses.js`.
- To change the default weather location, edit `FALLBACK_LOCATION` in `src/lib/weather.js`.
- If you change what a consent category does, bump `VERSION` in `src/lib/consent.js` so everyone is asked again.
