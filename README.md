# David Nunez — portfolio (night city)

A scroll-driven portfolio set in a small, stylised downtown Toronto at night. The camera flies through a fully procedural Three.js city while each section of the page tells part of the story, with a game-style HUD (minimap, district name and the local time) in the corner.

- **Home**: the skyline from the lake, CN Tower lit in shifting LED colour
- **About**: "Full Stack", up beside the tower
- **What I do**: web, mobile, backend and founder work, over the Financial District
- **The route**: experience as a transit line, ridden along the Gardiner, with "You are here" on the current role
- **Selected work**: projects in a swipeable rail over the map view
- **After hours**: the tech stack as neon signs over the rooftops
- **Contact**: email, GitHub and a contact form, looking back across the water

## Stack

React 18, Vite 5 and plain Three.js with custom shaders and bloom. No models or textures to download. Fonts are self-hosted through Fontsource (Big Shoulders Display and Geist).

## Editing content

All copy, projects, experience, district names and the toolkit live in `src/data.js`. Camera stops for each section are in `STATIONS` in `src/world/City.js`, and the street grid, landmarks and traffic are built in the same file.

Add `?snap` to the URL to skip the camera easing, which is handy for screenshots.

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
