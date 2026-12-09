import { parts, K } from "./parts";

/* Roy Thomson Hall (Arthur Erickson, 1982), 60 Simcoe Street: the round concert hall wrapped in a sloping skin of
   diamond-patterned glass that curves in to a low, near-flat crown, like an upturned bowl. At night the hall
   inside shows through the glass. Footprint and 20 m height from OSM (#3355); the profile is estimated from photos. */

const C = [36.3, -83.1];
const BASE = 0.7; // the plaza podium it stands on (OSM #3514, 3.5 m)

export const royThomson = {
  id: "roy-thomson-hall",
  name: "Roy Thomson Hall",
  clear: [[36.25, -83.1, 1.0]],
  buildings: (kit) => [
    kit.block(kit.rect(36.25, -83.15, 7.55, 7.45), { top: BASE, style: 4, tint: [0.26, 0.26, 0.28], lit: 0 }),
    // hidden core so it shades the plaza and keeps the camera out
    kit.block(kit.ngon(C[0], C[1], 4.4, 16), { base: BASE, top: 3.7, style: 4, tint: [0.1, 0.1, 0.12], lit: 0 }),
  ],
  extras: (kit) => {
    const P = parts(kit);
    P.lathe(C[0], C[1], [[7.0, BASE], [6.97, 1.5], [6.8, 2.35], [6.45, 3.05], [5.85, 3.6], [5.0, 3.95], [4.3, 4.08]], K.LATTICE, [0.3, 0.36, 0.58], { segs: 72, vMode: "acc" });
    P.lathe(C[0], C[1], [[4.3, 4.08], [3.0, 4.17], [1.5, 4.23], [0.0, 4.25]], K.MATTE, [0.24, 0.24, 0.26], { segs: 36 });
    // the glazed entrance canopy on the King Street side, and lamps round the plaza
    P.light(C[0], 1.2, C[1] - 7.3, [1.3, 1.05, 0.75], 10);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.3; P.light(C[0] + Math.cos(a) * 7.4, BASE + 0.1, C[1] + Math.sin(a) * 7.4, [0.7, 0.8, 1.2], 6); }
    return null;
  },
};
