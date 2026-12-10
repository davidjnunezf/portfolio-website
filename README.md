# David Nunez — portfolio (night city)

A scroll-driven portfolio set in downtown Toronto at night, built from real map data. The camera flies through a fully procedural Three.js city while each section of the page tells part of the story, with a game-style HUD (minimap, district name and the local time) in the corner.

- **Home**: the skyline from the lake, CN Tower lit in shifting LED colour
- **About**: "Full Stack", up beside the tower
- **What I do**: web, mobile, backend and founder work, over the Financial District
- **The route**: experience as a transit line, ridden along the Gardiner, with "You are here" on the current role
- **Selected work**: projects in a swipeable rail over the map view
- **After hours**: the tech stack as neon signs over the rooftops
- **Contact**: email, GitHub and a contact form, looking back across the water

## Explore the city

"Explore the city" (top bar or the opening screen, or open the site with `?explore`) hides the page and hands over the camera:

- drag to move, right-drag or twist two fingers to turn, scroll or pinch to zoom, WASD and Q/E on a keyboard (Shift to go faster), plus zoom and compass buttons
- a list of places and clickable map pins; each opens a card with checked facts (height, year, architects) and flies there
- "Take the tour": an 8-stop guided flight with captions
- street names on the real street centre lines, and on the minimap when zoomed in
- click the minimap to glide to that spot
- ride along behind a 504 King streetcar
- photo mode: hides the interface and downloads a PNG of the view
- switch between Night, Dusk, Snow and Rain
- "Back to the portfolio" or Esc flies back to where you were on the page

Places live in `PLACES` in `src/world/City.js`, their facts and the tour in `src/world/placeInfo.js`.

## The city

About 5,800 real downtown buildings (footprints and heights), the street network and rail lines come from OpenStreetMap, preprocessed into `src/world/toronto-city.json` (a base64-encoded Int16 array) (1 unit = 5 m, rotated 16.5° so the street grid runs along the axes) with `src/world/toronto-meta.json` for the shoreline and landmark positions. On top of that data the site adds lit windows, crowns, rooftop plant rooms and masts, the CN Tower and Rogers Centre as hand-built models, the elevated Gardiner, cars, streetcars on King and Queen, streetlights, street trees and moonlight shadows.

### Hand-built landmarks and city life

Plug-in modules add what the map data can't:

- `src/world/landmarks/financial`: First Canadian Place, the TD Centre towers and pavilion, Royal Bank Plaza, Scotia Plaza, Commerce Court West, Brookfield Place and CIBC Square, at their real heights and massing with their real materials
- `src/world/landmarks/civic`: City Hall and Nathan Phillips Square, Union Station, the Royal York, Old City Hall, the Gooderham (Flatiron) Building, St. Lawrence Market, Roy Thomson Hall and Scotiabank Arena
- `src/world/flair/transit`: GO and UP Express trains through Union, the Island ferries, sailboats and water taxis, Billy Bishop flights and an air ambulance
- `src/world/flair/night`: the TORONTO sign, the Yonge–Dundas (Sankofa Square) screens with abstract content, CN Tower light shows, harbour fireworks and searchlights

Each landmark removes the OpenStreetMap blocks it replaces and adds extruded blocks to the merged city mesh, so it keeps the same window shader, shadows and collision. See `src/world/landmarks/index.js` and `src/world/flair/index.js` for the module shape.

Map data © OpenStreetMap contributors, available under the Open Database License (https://www.openstreetmap.org/copyright). The credit also appears in the site footer.

## Stack

React 18, Vite 5 and plain Three.js with custom shaders, a moonlight shadow map and bloom. Fonts are self-hosted through Fontsource (Big Shoulders Display and Geist).

## Editing content

All copy, projects, experience, district names and the toolkit live in `src/data.js`. Camera stops for each section are in `STATIONS` in `src/world/City.js`; shaders and the lighting presets are in `src/world/shaders.js`.

URL options for previews: `?explore` opens straight into explore mode, `?snap` skips the camera easing, `?look=neon|dusk|snow|rain` switches the lighting, `?render=hd|pixel|2d` switches the graphics (HD 3D, 3D drawn in chunky pixels, or the 2D pixel-art city in `src/world/Flat2D.js`), and `?lite` turns off anti-aliasing for slow machines.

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
