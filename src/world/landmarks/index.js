import { FINANCIAL } from "./financial";
import { CIVIC } from "./civic";

/* Hand-built landmarks. Each entry swaps the OpenStreetMap buildings it covers for a model of its own.

   {
     id: "fcp",
     name: "First Canadian Place",
     // OSM buildings whose footprint centre falls inside any of these circles [x, z, radius] are removed
     clear: [[121.7, -107, 6]],
     // Extruded blocks that join the merged city mesh, so they get the same window shader, moonlight
     // shadows, ground contact and camera collision as everything else. Stack blocks for setbacks.
     //   pts: Float32Array [x0, z0, x1, z1, ...] (any winding; kit.block fixes it)
     //   base, top: heights in units (1 unit = 5 m); style: facade style (see BUILDING_FRAG);
     //   tint: [r, g, b] wall colour; lit: 0..1 share of lit windows; crown: 0..5 crown light colour; parapet
     buildings: (kit) => [kit.block(kit.rect(121.7, -107, 6, 6), { top: 59.6, style: 1, tint: [0.8, 0.8, 0.82] })],
     // Anything that isn't an extruded block: spires, domes, signs, glowing lines. Return an Object3D or null.
     extras: (kit) => null,
     // Optional per-frame animation: time in seconds (frozen with reduced motion), frame delta, the City.
     update: (t, dt, city) => {},
   }

   Coordinates: x east, z south, origin at the base of the CN Tower, rotated 16.5° to the street grid,
   1 unit = 5 m. To place something from latitude/longitude use kit.fromLatLon(lat, lon). */
export const LANDMARKS = [...FINANCIAL, ...CIVIC];
