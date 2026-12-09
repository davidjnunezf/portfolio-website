import { parts, K } from "./parts";

/* St. Lawrence Market (South Market), 93 Front Street East at Jarvis. The 1904 red-brick market hall wraps the
   centre block of the 1845 City Hall, whose pedimented front faces Front Street; a long gabled roof with a raised
   clerestory runs south to The Esplanade. OSM maps only the 19-21 m roof monitor, which fixes the ridge line;
   the hall's width and wall height are estimated from photos. */

const C = [277.9, -59.8]; // hall centre: 100 m north to south
const HX = 5.6, HZ = 9.8, EAVE = 2.6;
const BRICK = [0.36, 0.17, 0.13];

export const market = {
  id: "st-lawrence-market",
  name: "St. Lawrence Market",
  clear: [[278.1, -59.7, 2]],
  buildings: (kit) => [
    kit.block(kit.rect(C[0], C[1], HX, HZ), { top: EAVE, style: 9, tint: BRICK, lit: 0.35 }),
    // the 1845 City Hall front, in pale stone, stands proud on Front Street
    kit.block(kit.rect(C[0], C[1] - HZ - 0.35, 2.2, 0.45), { top: 3.3, style: 9, tint: [0.4, 0.37, 0.32], lit: 0.5 }),
  ],
  extras: (kit) => {
    const P = parts(kit);
    const slate = [0.11, 0.105, 0.11];
    // long gabled roof (ridge north-south) with the raised, glazed monitor along its ridge
    P.gable(C[0], C[1], HZ, HX, EAVE, 1.45, K.MATTE, slate, { rot: Math.PI / 2, endKind: K.FLOOD, endCol: BRICK });
    P.box(C[0], EAVE + 0.95, C[1], 1.55, 0.55, HZ - 0.6, K.SLATS, [0.75, 0.6, 0.38], { vBase: EAVE + 0.95, top: false });
    P.gable(C[0], C[1], HZ - 0.5, 1.75, EAVE + 1.5, 0.45, K.MATTE, slate, { rot: Math.PI / 2, endKind: K.MATTE, endCol: slate });
    // pediment over the old City Hall front
    P.gable(C[0], C[1] - HZ - 0.35, 0.5, 2.3, 3.3, 0.75, K.MATTE, [0.3, 0.29, 0.27], { rot: Math.PI / 2, endKind: K.MATTE, endCol: [0.42, 0.39, 0.34] });
    for (const dx of [-1.6, 0, 1.6]) P.light(C[0] + dx, 0.15, C[1] - HZ - 1.0, [1.25, 0.9, 0.55], 6);
    return null;
  },
};
