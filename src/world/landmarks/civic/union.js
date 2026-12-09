import { parts, K } from "./parts";

/* Union Station (1927, Ross & Macdonald with Hugh Jones and John M. Lyle), Front Street West between York and Bay.
   The Beaux-Arts front is 229 m long in ashlar limestone: a central loggia of 22 Roman Tuscan columns (about 12 m
   tall) in front of the Great Hall (76 m long, 27 m high inside, under a hipped roof), flanked by wings of three-storey
   arched bays and end pavilions. The roofs are low hipped roofs set back behind a dentil cornice.
   OSM only maps the Great Hall's parts here, so the wings are drawn from the published length and photos;
   wall heights (17-19 m) follow the OSM roof parts at the ends. */

const ZF = -31.2; // the facade line along Front Street
const ZB = -21.0; // back of the head house, where the train shed starts
const STONE = [0.48, 0.43, 0.36];
const ROOF = [0.15, 0.19, 0.18];

export const union = {
  id: "union-station",
  name: "Union Station",
  clear: [[116.4, -27.5, 8.5], [125.9, -26.4, 1.5], [103.1, -26.5, 1.5], [101.8, -31.9, 1.5], [130.4, -31.7, 1.5], [94.3, -29.7, 1.8], [137.1, -29.8, 1.8]],
  buildings: (kit) => {
    const wall = (x0, x1, z0, top) => kit.block(kit.rect((x0 + x1) / 2, (z0 + ZB) / 2, (x1 - x0) / 2, (ZB - z0) / 2), { top, style: 9, tint: STONE, lit: 0.55 });
    return [
      wall(93.4, 97.8, ZF - 0.4, 3.7), // west end pavilion
      wall(97.8, 108.3, ZF, 3.4), // west wing
      wall(108.3, 124.5, -30.3, 3.85), // Great Hall, behind the loggia
      // the hall itself rises above the cornice, lit by four-storey arched windows at each end
      kit.block(kit.rect(116.4, -25.7, 7.6, 2.9), { base: 3.85, top: 5.3, style: 9, tint: STONE, lit: 0.8 }),
      wall(124.5, 135.0, ZF, 3.4), // east wing
      wall(135.0, 139.4, ZF - 0.4, 3.7), // east end pavilion
    ];
  },
  extras: (kit) => {
    const P = parts(kit);
    const cx = 116.4, hx = 8.1;
    // the loggia: steps, 22 columns, entablature and attic
    P.box(cx, 0, -31.15, hx, 0.16, 0.75, K.MATTE, [0.3, 0.28, 0.25]);
    const col = [0.55, 0.5, 0.42];
    for (let i = 0; i < 22; i++) {
      const x = 109.0 + (i * 14.8) / 21;
      P.lathe(x, -31.45, [[0.2, 0.16], [0.2, 0.26], [0.16, 0.32], [0.155, 1.5], [0.14, 2.22], [0.18, 2.28], [0.21, 2.4]], K.FLOOD, col, { segs: 10 });
    }
    P.box(cx, 2.4, -30.95, hx, 1.45, 0.67, K.FLOOD, STONE, { vBase: 0.6, topKind: K.MATTE, topCol: [0.25, 0.23, 0.2] });
    P.box(cx, 3.85, -30.95, hx + 0.08, 0.1, 0.75, K.MATTE, [0.4, 0.37, 0.32]);
    // lamps hung in the loggia and floodlights along the foot of the whole front
    for (let i = 0; i < 11; i++) P.light(109.7 + i * 1.34, 2.15, -30.8, [1.3, 0.9, 0.5], 9);
    for (let x = 94; x <= 139; x += 1.5) if (x < 108 || x > 125) P.light(x, 0.12, ZF - 0.5, [1.2, 0.85, 0.5], 5);
    // roofs: low hips set back behind the cornice, the Great Hall's taller hipped roof in the middle
    P.hip(103.05, -26.1, 5.0, 4.85, 3.4, 0.55, K.COPPER, ROOF);
    P.hip(129.75, -26.1, 5.0, 4.85, 3.4, 0.55, K.COPPER, ROOF);
    P.hip(95.6, -26.3, 1.95, 5.05, 3.7, 0.6, K.COPPER, ROOF);
    P.hip(137.2, -26.3, 1.95, 5.05, 3.7, 0.6, K.COPPER, ROOF);
    P.hip(cx, -25.7, 7.75, 3.05, 5.3, 1.2, K.COPPER, ROOF);
    return null;
  },
};
