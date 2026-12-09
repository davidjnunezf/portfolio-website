import { TRANSIT } from "./transit";
import { NIGHT } from "./night";

/* Extra life in the city: anything that moves, glows or celebrates, added after the city is built.

   {
     id: "ferries",
     build: (kit) => object3D | null,   // add to the scene (kit.scene is also available)
     update: (t, dt, city) => {},        // per frame; t is frozen when the visitor prefers reduced motion
   }

   kit has the street network (kit.roads: [{ type 0..4, pts: Float32Array [x, z, ...] }]), rail lines
   (kit.rails), the shoreline (kit.shoreAt(x) gives the lake edge's z), island ellipses, map bounds,
   heightAt(x, z), fromLatLon(lat, lon), the shared uniforms and a point-light helper. See makeKit() in City.js. */
export const FLAIR = [...TRANSIT, ...NIGHT];
