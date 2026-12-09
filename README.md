# David Nunez — portfolio (night city)

A scroll-driven portfolio set in downtown Toronto at night, built from real map data. The camera flies through a fully procedural Three.js city while each section of the page tells part of the story, with a game-style HUD (minimap, district name and the local time) in the corner.

- **Home**: the skyline from the lake, CN Tower lit in shifting LED colour
- **About**: "Full Stack", up beside the tower
- **What I do**: web, mobile, backend and founder work, over the Financial District
- **The route**: experience as a transit line, ridden along the Gardiner, with "You are here" on the current role
- **Selected work**: projects in a swipeable rail over the map view
- **After hours**: the tech stack as neon signs over the rooftops
- **Contact**: email, GitHub and a contact form, looking back across the water

## The city

About 5,800 real downtown buildings (footprints and heights), the street network and rail lines come from OpenStreetMap, preprocessed into `src/world/toronto-city.json` (a base64-encoded Int16 array) (1 unit = 5 m, rotated 16.5° so the street grid runs along the axes) with `src/world/toronto-meta.json` for the shoreline and landmark positions. On top of that data the site adds lit windows, crowns, rooftop plant rooms and masts, the CN Tower and Rogers Centre as hand-built models, the elevated Gardiner, cars, streetcars on King and Queen, streetlights, street trees and moonlight shadows.

Map data © OpenStreetMap contributors, available under the Open Database License (https://www.openstreetmap.org/copyright). The credit also appears in the site footer.

## Stack

React 18, Vite 5 and plain Three.js with custom shaders, a moonlight shadow map and bloom. Fonts are self-hosted through Fontsource (Big Shoulders Display and Geist).

## Editing content

All copy, projects, experience, district names and the toolkit live in `src/data.js`. Camera stops for each section are in `STATIONS` in `src/world/City.js`; shaders and the lighting presets are in `src/world/shaders.js`.

URL options for previews: `?snap` skips the camera easing, `?look=neon|dusk|snow|rain` switches the lighting, `?render=hd|cinema|pixel|comic` switches the render style, and `?lite` turns off anti-aliasing for slow machines.

## Running it

```bash
npm install
npm run dev
```

The contact form uses EmailJS. Set these in `.env` (or in your host's environment settings):

```
VITE_APP_EMAILJS_SERVICE_ID=...
VITE_APP_EMAILJS_TEMPLATE_ID=...
VITE_APP_EMAILJS_PUBLIC_KEY=...
```

Without them, the form shows your email address as a fallback.
