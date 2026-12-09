# David Nunez — portfolio

A scroll-driven portfolio: the camera flies through a painted, fully procedural 3D mountain world while each section of the page tells part of the story.

- **Home**: the name over the peaks
- **About**: "Full Stack", with a short intro
- **What I do**: web, mobile, backend and founder work
- **The climb**: experience as camps up a mountain, with the current role at the summit
- **Work**: projects in a swipeable rail, seen from above the river
- **Toolkit**: the tech stack drawn as constellations after dark
- **Contact**: email, GitHub and a contact form by the lake

## Stack

React 18, Vite 5 and plain Three.js (custom shaders, no models or textures to download). Fonts are self-hosted through Fontsource (Newsreader and Geist).

## Editing content

All copy, projects, experience and the tech constellation live in `src/data.js`. Camera stops for each section are in `STATIONS` in `src/world/World.js`, and the landscape layout is in `PEAKS` in the same file.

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
