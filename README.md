# subhibhat.com

Personal portfolio of Subhibhat (Oat) Srikam, a Go, Next.js and TypeScript developer from Sisaket, Thailand.

It is a single page with one character: **Khai Tun**, a pug drawn entirely out of Three.js particles. He lives through a looping day (weather, play, eat, sleep), reacts to the real weather and to special dates, and makes sounds that are synthesised in the browser.

## Features

- **Particle pug**: the particles morph from one pose to the next (`src/lib/MorphScene.svelte`, `src/lib/shapes/`). Click him and he boops.
- **Daily loop**: special day → weather → play → eat → sleep, then it starts again (`src/lib/shapes/showcase.js`).
- **Live weather**: current conditions come from [Open-Meteo](https://open-meteo.com/), which needs no API key (`src/lib/weather.js`). Everyone sees Sisaket's weather, Oat's home. Khai Tun's pose follows the sky, and a dry sky under 20 °C counts as "chilly".
- **Your own weather (opt-in)**: if a visitor allows it, the header shows their own place and weather instead (`src/lib/visitorLocation.js`). The position is rounded to about 1 km and is never stored. In Thailand the province is named in the browser with no extra request. Elsewhere the city is named by [BigDataCloud](https://www.bigdatacloud.com/)'s client-side reverse geocoder.
- **Privacy consent**: nothing optional runs until the visitor says yes (`src/lib/consent.js`, `CookieConsent.svelte`). There are two categories, "remember my settings" (theme and sound saved in `localStorage`) and "weather where you are". Without a choice the switches still work but are forgotten on reload. The choice is kept for a year, then asked again.
- **Special days**: Khai Tun dresses up on year end (24–31 Dec), new year (1–3 Jan), Songkran (13–15 Apr), Halloween (31 Oct) and his birthday (4 Nov). Dates are checked in Thai time (`src/lib/occasions.js`).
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
| Hosting | Vercel, behind Cloudflare |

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
    MorphScene.svelte      Khai Tun's day, the particle morphing scene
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
    shapes/                particle layouts: pug, poses, showcase loop, weather and occasion poses
    sound/                 Web Audio engine, music, ambience and cues
public/                    favicon and .nojekyll
.github/workflows/deploy.yml
```

## Deployment

[subhibhat.com](https://subhibhat.com) is hosted on Vercel (project `homepage`). The production branch is **`main`**, so every push to `main` goes live. Pushes to other branches get a preview deployment, which needs a Vercel login to open.

`.github/workflows/deploy.yml` also publishes the **`production`** branch to GitHub Pages. That copy does not serve subhibhat.com, and its script currently fails to load (404) because the asset paths assume the site is at the domain root.

## Notes

- To change the links, edit `src/lib/socials.js`. Icon paths use a 24×24 viewBox, and `filled: true` marks solid glyphs rather than outlines.
- To add a special day, add an entry to `OCCASIONS` in `src/lib/occasions.js` and a matching pose in `src/lib/shapes/occasionPoses.js`.
- To change the default weather location, edit `FALLBACK_LOCATION` in `src/lib/weather.js`.
- If you change what a consent category does, bump `VERSION` in `src/lib/consent.js` so everyone is asked again.
