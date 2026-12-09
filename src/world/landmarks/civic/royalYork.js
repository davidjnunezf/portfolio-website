import { parts, K } from "./parts";

/* Fairmont Royal York (Ross and Macdonald with Sproatt & Rolph, 1929; east wing 1959), 100 Front Street West.
   Chateauesque, 124 m and 28 floors, in Indiana limestone on an H plan: two wings run back from Front Street either
   side of a recessed central slab that rises highest, under steep copper roofs gone green, with a small peaked roof
   and dormers on top. Bounded by York Street (west), Piper Street (north) and Royal Bank Plaza (east).
   OSM has only the top roof parts (67-109 m), which fix the central slab; the wings, podium and setbacks are
   estimated from photos. */

const ZF = -38.8, ZB = -52.0;
const STONE = [0.5, 0.46, 0.4];
const COPPER = [0.2, 0.4, 0.33];

function dormers(P, x0, x1, n, zEave, dir, yEave, run, rise) {
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
    const d0 = run * 0.28, zf = zEave - dir * d0, yb = yEave + (d0 * rise) / run - 0.1;
    P.box(x, yb, zf - dir * 0.3, 0.2, 0.55, 0.3, K.COPPER, COPPER, { top: false });
    P.hip(x, zf - dir * 0.3, 0.22, 0.32, yb + 0.55, 0.28, K.COPPER, COPPER, { rx: 0, rz: 0.1 });
    const on = (i * 7 + n) % 3 !== 0;
    const c = on ? [1.15, 0.82, 0.45] : [0.03, 0.035, 0.05];
    const z = zf + dir * 0.006;
    P.quad([x - 0.11, yb + 0.12, z], [x + 0.11, yb + 0.12, z], [x + 0.11, yb + 0.44, z], [x - 0.11, yb + 0.44, z], [[0, 0], [1, 0], [1, 1], [0, 1]], K.GLOW, c);
  }
}

export const royalYork = {
  id: "royal-york",
  name: "Fairmont Royal York",
  clear: [[103, -44.9, 2.2]],
  buildings: (kit) => {
    const B = (x0, x1, z0, z1, base, top, style, lit = 0.55) => kit.block(kit.rect((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, Math.abs(z1 - z0) / 2), { base, top, style, tint: STONE, lit });
    return [
      B(88.8, 123.6, ZF, ZB, 0, 3.0, 9, 0.6), // lobby and ballroom floors, pointed arches on the third storey
      B(88.8, 95.6, ZF, ZB, 3.0, 11.2, 10), // west wing (H leg) on York Street
      B(109.1, 115.9, ZF, ZB, 3.0, 11.2, 10), // east wing (H leg)
      B(95.6, 109.1, -40.4, -50.5, 3.0, 9.6, 10), // the centre rises in steps
      B(95.6, 109.1, -42.6, -47.2, 9.6, 13.4, 10),
      B(100.2, 106.4, -43.1, -46.7, 14.2, 18.8, 10, 0.45), // the tower top that breaks through the main roof
      B(115.9, 123.6, ZF, ZB, 3.0, 10.2, 10), // 1959 east wing
    ];
  },
  extras: (kit) => {
    const P = parts(kit);
    // steep copper roofs: hipped over each wing, the main roof over the central slab, a small peaked roof on top
    P.hip(92.2, -45.4, 3.4, 6.6, 11.2, 3.2, K.COPPER, COPPER);
    P.hip(112.5, -45.4, 3.4, 6.6, 11.2, 3.2, K.COPPER, COPPER);
    P.hip(119.75, -45.4, 3.85, 6.6, 10.2, 2.2, K.COPPER, COPPER);
    P.hip(102.35, -44.9, 6.75, 2.3, 13.4, 4.0, K.COPPER, COPPER);
    P.hip(103.3, -44.9, 3.1, 1.8, 18.8, 3.0, K.COPPER, COPPER, { rx: 1.1, rz: 0 });
    P.box(103.3, 21.8, -44.9, 0.05, 2.4, 0.05, K.MATTE, [0.2, 0.2, 0.2]);
    // dormers along the long slopes, a few lit
    dormers(P, 96.2, 108.5, 7, -42.6, 1, 13.4, 2.3, 4.0);
    dormers(P, 96.2, 108.5, 7, -47.2, -1, 13.4, 2.3, 4.0);
    dormers(P, 89.3, 95.1, 3, ZF, 1, 11.2, 3.4, 3.2);
    dormers(P, 109.6, 115.4, 3, ZF, 1, 11.2, 3.4, 3.2);
    // floodlights on the setbacks wash the upper walls and the crown
    for (const [x, y, z] of [[96.4, 9.7, -40.2], [107.9, 9.7, -40.2], [101.0, 14.3, -42.4], [105.6, 14.3, -42.4], [92.2, 3.1, -38.6], [112.5, 3.1, -38.6], [119.75, 3.1, -38.6]]) P.light(x, y, z, [1.2, 0.95, 0.65], 9);
    P.light(103.3, 24.3, -44.9, [1.6, 0.2, 0.12], 10, 0.3);
    return null;
  },
};
