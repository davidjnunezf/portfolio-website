import { parts, K, arc, insetPoly } from "./parts";

/* Gooderham (Flatiron) Building (David Roberts Jr., 1892), 49 Wellington Street East: a five-storey red-brick wedge
   where Wellington and Front meet at Church Street. Its rounded east point carries a copper-clad turret roof; the
   top floor sits in a steep copper mansard with dormers. Footprint from OSM (#3702); turret and mansard sizes are
   estimated from photos. */

const BRICK = [0.36, 0.15, 0.11];
const COPPER = [0.22, 0.42, 0.35];
const EAVE = 3.2;
const TIP = [237.0, -65.675]; // centre of the rounded point
const TR = 0.445;
// west wall (the Berczy Park mural wall), the Front Street side to the point, round the point, Wellington Street back
const outline = () => [[229.62, -66.12], [230.62, -63.08], ...arc(TIP[0], TIP[1], TR, Math.PI / 2, -Math.PI / 2, 8)];

export const flatiron = {
  id: "gooderham",
  name: "Gooderham Building",
  clear: [[234.1, -64.9, 1.0]],
  buildings: (kit) => [kit.block(kit.poly(outline()), { top: EAVE, style: 10, tint: BRICK, lit: 0.55 })],
  extras: (kit) => {
    const P = parts(kit);
    const lo = outline(), hi = insetPoly(lo, 0.32);
    P.loft(lo, hi, EAVE, EAVE + 0.8, K.COPPER, COPPER);
    P.cap(hi, EAVE + 0.8, K.MATTE, [0.1, 0.11, 0.11]);
    // the turret roof over the point: a copper drum, a bell-shaped cap and a finial
    const [tx, tz] = TIP;
    P.lathe(tx, tz, [[TR + 0.05, EAVE], [TR + 0.05, EAVE + 0.85], [TR - 0.01, EAVE + 1.08], [0.34, EAVE + 1.32], [0.18, EAVE + 1.58], [0.05, EAVE + 1.76], [0.0, EAVE + 2.05]], K.COPPER, COPPER, { segs: 20 });
    // dormers in the mansard along both long sides
    const dorm = (x, z, rot) => {
      P.box(x, EAVE + 0.15, z, 0.16, 0.5, 0.2, K.COPPER, COPPER, { rot, top: false });
      P.hip(x, z, 0.18, 0.22, EAVE + 0.65, 0.22, K.COPPER, COPPER, { rot, rx: 0, rz: 0.06 });
    };
    for (let i = 0; i < 4; i++) dorm(231.2 + i * 1.45, -65.86, 0);
    const d = [0.948, -0.32], rot = Math.atan2(d[1], d[0]);
    for (const f of [0.18, 0.42, 0.66]) dorm(230.62 + 6.38 * f - 0.32 * 0.22, -63.08 - 2.15 * f - 0.948 * 0.22, rot);
    P.light(TIP[0] + 0.9, 0.15, TIP[1], [1.2, 0.85, 0.5], 6);
    P.light(229.2, 0.15, -64.6, [1.2, 0.85, 0.5], 6);
    return null;
  },
};
