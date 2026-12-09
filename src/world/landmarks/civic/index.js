// Civic and heritage landmarks, hand-built. See ../index.js for the module shape.
// Every module adds its extras to one shared collector (./parts.js); the last entry draws them all in one mesh.
import { flushParts } from "./parts";
import { cityHall } from "./cityHall";
import { union } from "./union";
import { royalYork } from "./royalYork";
import { oldCityHall } from "./oldCityHall";
import { flatiron } from "./flatiron";
import { market } from "./market";
import { royThomson } from "./royThomson";
import { arena } from "./arena";

const merge = { id: "civic-extras", extras: (kit) => flushParts(kit) };

export const CIVIC = [cityHall, union, royalYork, oldCityHall, flatiron, market, royThomson, arena, merge];
