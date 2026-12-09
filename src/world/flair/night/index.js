import { torontoSign } from "./sign";
import { yongeDundas } from "./yongeDundas";
import { towerShow } from "./towerShow";
import { fireworks } from "./fireworks";
import { searchlights } from "./searchlights";

/* Night-time spectacle: signs, screens, light shows. See ../index.js for the module shape.
   For screenshots, window.__city.nightForce = { tower: 0..3 } holds a CN Tower pattern, and { fire: true } fires a volley now. */
export const NIGHT = [torontoSign, yongeDundas, towerShow, fireworks, searchlights];
