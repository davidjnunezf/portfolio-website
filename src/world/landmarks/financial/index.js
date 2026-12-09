import { FCP } from "./fcp";
import { TD } from "./td";
import { RBP } from "./rbp";
import { SCOTIA } from "./scotia";
import { COMMERCE } from "./commerce";
import { BROOKFIELD } from "./brookfield";
import { CIBC } from "./cibc";
import { makeDecor } from "./util";

// Financial District towers, hand-built. See ../index.js for the module shape.
// Each tower's extruded blocks join the city mesh; their lit lines, masts, spires and beacons (decor) are
// gathered into one merged mesh and one set of glowing points, so the whole district adds two draw calls.
const TOWERS = [FCP, TD, RBP, SCOTIA, COMMERCE, BROOKFIELD, CIBC];

const DECOR = {
  id: "financial-decor",
  extras: (kit) => {
    const D = makeDecor(kit);
    for (const T of TOWERS) T.decor?.(D, kit);
    return D.build();
  },
};

export const FINANCIAL = [...TOWERS, DECOR];
