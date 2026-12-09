// Moving traffic beyond the streets: trains, ferries, boats, planes. See ../index.js for the module shape.
import { TRAINS } from "./trains";
import { FERRIES } from "./ferries";
import { BOATS } from "./boats";
import { AIR } from "./air";
import { TRANSIT_FX } from "./common";

// TRANSIT_FX stays last: it draws the shared lights, wakes, reflections and static pieces the others set up.
export const TRANSIT = [TRAINS, FERRIES, BOATS, AIR, TRANSIT_FX];
