import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

/* A small, stylised downtown Toronto at night that the camera flies through as the page scrolls.
   Everything is procedural: no models or textures. Colours are authored as final screen values. */
THREE.ColorManagement.enabled = false;

let s0 = 20261209;
const rand = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- the street grid ----------
const PITCH = 16, HALF_STREET = 2.5;
const CITY = { x0: -112, x1: 144, z0: -192, z1: -16 };
const CORE = { x: 24, z: -64 };
const CN = { x: -34, z: -26 };
const DOME = { x: -60, z: -30 };
const isRailLands = (x, z) => x > -84 && x < -16 && z > -48;
const isPark = (i, j) => (i === -1 && j === -7) || (i === 5 && j === -10);

// ---------- looks: lighting and weather presets ----------
export const LOOKS = {
  neon: { label: "Neon midnight", top: [0.012, 0.016, 0.05], mid: [0.05, 0.04, 0.12], horizon: [0.3, 0.14, 0.24], fog: [0.1, 0.07, 0.16], fogDensity: 0.0034,
    ledA: [1.0, 0.25, 0.65], ledB: [0.35, 0.45, 1.0], moon: 1, glow: [0, 0, 0], bloom: 0.72, win: 1, snow: 0, wet: 0, precip: 0, land: [0.018, 0.03, 0.03], tree: [0.012, 0.022, 0.02] },
  dusk: { label: "Blue hour", top: [0.03, 0.07, 0.2], mid: [0.12, 0.17, 0.36], horizon: [0.78, 0.42, 0.3], fog: [0.3, 0.24, 0.32], fogDensity: 0.0028,
    ledA: [1.0, 0.55, 0.3], ledB: [1.0, 0.85, 0.55], moon: 0.25, glow: [1.0, 0.45, 0.22], bloom: 0.55, win: 0.85, snow: 0, wet: 0, precip: 0, land: [0.03, 0.04, 0.05], tree: [0.02, 0.03, 0.035] },
  snow: { label: "Winter snow", top: [0.03, 0.04, 0.09], mid: [0.08, 0.09, 0.15], horizon: [0.25, 0.26, 0.34], fog: [0.2, 0.21, 0.28], fogDensity: 0.005,
    ledA: [0.55, 0.8, 1.2], ledB: [1.1, 1.1, 1.25], moon: 0.35, glow: [0, 0, 0], bloom: 0.68, win: 1.05, snow: 1, wet: 0, precip: 1, land: [0.42, 0.45, 0.52], tree: [0.1, 0.12, 0.15] },
  rain: { label: "Rainy noir", top: [0.015, 0.022, 0.028], mid: [0.04, 0.055, 0.065], horizon: [0.11, 0.15, 0.16], fog: [0.09, 0.12, 0.13], fogDensity: 0.0056,
    ledA: [0.15, 1.0, 0.85], ledB: [1.0, 0.18, 0.35], moon: 0, glow: [0, 0, 0], bloom: 0.82, win: 0.9, snow: 0, wet: 1, precip: 2, land: [0.015, 0.025, 0.025], tree: [0.01, 0.018, 0.017] },
};

// ---------- render styles: a final pass over the finished frame ----------
export const RENDERS = { hd: "HD clean", cinema: "Cinematic miniature", pixel: "Pixel art", comic: "Comic" };
const FINISH_FRAG = /* glsl */ `
uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uTime; uniform float uMode; uniform float uPixel;
varying vec2 vUv;
float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 filmic(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec2 uv = vUv, px = 1.0 / uRes, d = uv - 0.5;
  vec3 col;
  if (uMode < 1.5) {
    // cinematic miniature: tilt-shift blur outside a sharp band, a little colour fringing, filmic curve, vignette and grain
    float band = smoothstep(0.1, 0.42, abs(uv.y - 0.52));
    float rad = band * 7.0;
    col = vec3(0.0);
    for (int i = 0; i < 16; i++) {
      float a = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 16.0);
      col += texture2D(tDiffuse, uv + vec2(cos(a), sin(a)) * r * rad * px).rgb;
    }
    col /= 16.0;
    vec2 ca = d * dot(d, d) * 0.018;
    col.r = mix(col.r, texture2D(tDiffuse, uv + ca).r, 0.6);
    col.b = mix(col.b, texture2D(tDiffuse, uv - ca).b, 0.6);
    col = mix(col, filmic(col * 1.35), 0.75);
    col *= vec3(1.02, 1.0, 1.04);
    col *= 1.0 - dot(d, d) * 1.1;
    col += (rnd(uv * uRes + fract(uTime) * 91.0) - 0.5) * 0.045;
  } else if (uMode < 2.5) {
    // pixel art: chunky pixels, a reduced palette with ordered dithering, dark outlines between blocks
    vec2 grid = uRes / uPixel;
    vec2 cell = floor(uv * grid);
    vec2 puv = (cell + 0.5) / grid;
    col = texture2D(tDiffuse, puv).rgb;
    float l0 = lum(col);
    float lr = lum(texture2D(tDiffuse, puv + vec2(1.0, 0.0) / grid).rgb), lu = lum(texture2D(tDiffuse, puv + vec2(0.0, 1.0) / grid).rgb);
    int bi = int(mod(cell.x, 4.0)) + int(mod(cell.y, 4.0)) * 4;
    float bm[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
    float bayer = bm[bi] / 16.0 - 0.5;
    float levels = 8.0;
    col = floor(col * levels + 0.5 + bayer * 0.7 * smoothstep(0.08, 0.25, l0)) / levels;
    float edge = step(0.22, abs(l0 - lr) + abs(l0 - lu)) * step(lr + lu, l0 * 2.0);
    col *= 1.0 - edge * 0.45;
    col = mix(col, col * vec3(0.9, 0.95, 1.12), 0.5);
  } else {
    // comic: luminance bands, ink outlines from a Sobel filter, halftone dots in the shadows
    vec3 c = texture2D(tDiffuse, uv).rgb;
    float tl = lum(texture2D(tDiffuse, uv + px * vec2(-1.5, 1.5)).rgb), t = lum(texture2D(tDiffuse, uv + px * vec2(0.0, 1.5)).rgb), tr = lum(texture2D(tDiffuse, uv + px * vec2(1.5, 1.5)).rgb);
    float l = lum(texture2D(tDiffuse, uv + px * vec2(-1.5, 0.0)).rgb), r = lum(texture2D(tDiffuse, uv + px * vec2(1.5, 0.0)).rgb);
    float bl = lum(texture2D(tDiffuse, uv + px * vec2(-1.5, -1.5)).rgb), bt = lum(texture2D(tDiffuse, uv + px * vec2(0.0, -1.5)).rgb), br = lum(texture2D(tDiffuse, uv + px * vec2(1.5, -1.5)).rgb);
    float gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br, gy = tl + 2.0 * t + tr - bl - 2.0 * bt - br;
    float edge = smoothstep(0.35, 0.8, length(vec2(gx, gy)));
    float L = lum(c);
    float q = floor(L * 4.0 + 0.5) / 4.0;
    col = c * (q + 0.06) / (L + 0.06);
    col = mix(col, vec3(lum(col)), -0.25);
    vec2 hp = uv * uRes / 6.0;
    float dotMask = smoothstep(0.32, 0.26, length(fract(hp) - 0.5));
    col *= 1.0 - dotMask * (1.0 - smoothstep(0.05, 0.25, L)) * 0.5;
    col = mix(col, vec3(0.03, 0.02, 0.06), edge);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

// ---------- camera stops, one per page section ----------
const STATIONS = [
  { pos: [12, 9, 150], look: [8, 34, -40] }, // home: the skyline from the lake
  { pos: [14, 72, 32], look: [-16, 66, -32] }, // about: up beside the CN Tower
  { pos: [44, 70, -4], look: [30, 14, -84] }, // what I do: over the financial district
  { pos: [124, 11, -2], look: [-34, 30, -26] }, // experience: along the Gardiner toward the tower
  { pos: [32, 230, -60], look: [32, 0, -68] }, // work: the map view
  { pos: [72, 66, -18], look: [0, 40, -112] }, // toolkit: across the rooftops after hours
  { pos: [-84, 15, 128], look: [-4, 30, -36] }, // contact: back across the water past the islands
];

// ---------- GLSL ----------
const NOISE = /* glsl */ `
float hash2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y); }`;
const FOG = /* glsl */ `
uniform vec3 uFog; uniform float uFogDensity;
vec3 fogged(vec3 col, vec3 w){ float d = length(w - cameraPosition) * uFogDensity; return mix(col, uFog, clamp(1.0 - exp(-d * d), 0.0, 1.0)); }`;
const SIMPLE_VERT = /* glsl */ `
varying vec3 vWorld; varying vec3 vN;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;

const BUILDING_VERT = /* glsl */ `
attribute float aSeed; attribute vec3 aTint; attribute float aLit; attribute vec3 aCrown; attribute float aStyle;
varying vec3 vP; varying vec3 vScale; varying vec3 vN; varying vec3 vWorld; varying float vSeed; varying vec3 vTint; varying float vLit; varying vec3 vCrown; varying float vStyle;
void main(){
  mat4 im = instanceMatrix;
  vScale = vec3(length(im[0].xyz), length(im[1].xyz), length(im[2].xyz));
  vP = position * vScale; vN = normal; vSeed = aSeed; vTint = aTint; vLit = aLit; vCrown = aCrown; vStyle = aStyle;
  vec4 w = modelMatrix * im * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
// Styles: 0 office with punched windows, 1 glass curtain wall, 2 condo with balconies, 3 podium with shopfronts, 4 plant room (no windows)
const BUILDING_FRAG = /* glsl */ `
uniform float uTime; uniform vec3 uMoonDir; uniform vec3 uHorizon; uniform float uWin; uniform float uSnow;
varying vec3 vP; varying vec3 vScale; varying vec3 vN; varying vec3 vWorld; varying float vSeed; varying vec3 vTint; varying float vLit; varying vec3 vCrown; varying float vStyle;
${NOISE}${FOG}
void main(){
  vec3 n = normalize(vN);
  float top = step(0.5, n.y);
  float sd = floor(vSeed * 97.0 + 0.5);
  float style = floor(vStyle + 0.5);
  vec2 tg = normalize(vec2(-n.z, n.x) + 1e-5);
  vec2 fc = vec2(dot(vP.xz, tg), vP.y);

  vec2 cell = style < 0.5 ? vec2(0.62, 0.82) : style < 1.5 ? vec2(0.48, 0.8) : style < 2.5 ? vec2(0.95, 0.78) : vec2(1.7, 1.45);
  cell *= 0.9 + 0.25 * hash2(vec2(sd * 0.71, 2.3));
  vec2 inset = style < 0.5 ? vec2(0.17, 0.21) : style < 1.5 ? vec2(0.035, 0.07) : style < 2.5 ? vec2(0.07, 0.27) : vec2(0.05, 0.16);
  vec2 g = fc / cell;
  vec2 id = floor(g), f = fract(g);
  vec2 fw = max(fwidth(g), vec2(1e-4));
  vec2 lo = smoothstep(inset - fw, inset + fw, f);
  vec2 hi = 1.0 - smoothstep(1.0 - inset - fw, 1.0 - inset + fw, f);
  float noWin = step(3.5, style);
  float win = lo.x * hi.x * lo.y * hi.y * step(style < 2.5 ? 1.3 : 0.2, vP.y) * (1.0 - noWin);
  float far = smoothstep(0.22, 0.55, max(fw.x, fw.y));

  float r = hash2(id * 0.731 + vec2(sd * 1.37, sd * 0.61) + floor(tg * 3.0 + 0.5) * 5.3);
  float r2 = hash2(id * 1.913 + vec2(sd * 0.29, 7.7));
  float floorOn = step(0.12, hash2(vec2(id.y * 0.913, sd * 2.17)));
  float litAmt = style > 2.5 ? 0.85 : vLit;
  float lit = step(1.0 - litAmt, r) * floorOn;
  vec3 warm = vec3(1.0, 0.76, 0.44), cool = vec3(0.72, 0.85, 1.0), screen = vec3(0.35, 0.5, 0.95);
  float coolBias = step(0.6, hash2(vec2(sd * 0.53, 9.1))) * 0.3;
  vec3 wc = mix(warm, cool, step(0.55 - coolBias, hash2(vec2(sd * 0.53, floor(id.y / 4.0) * 0.37))));
  wc = mix(wc, screen, step(0.94, r2));
  wc *= (0.62 + 0.42 * r2) * uWin;

  float h01 = vP.y / vScale.y;
  float moonSide = dot(n.xz, normalize(uMoonDir.xz));
  vec3 facade = vTint * (0.55 + 0.5 * h01) * (0.82 + 0.22 * moonSide);
  vec3 v = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - abs(dot(v, n)), 3.0);
  vec3 glass = mix(facade * 1.15 + vec3(0.006, 0.009, 0.022), uHorizon * 0.75, clamp(0.12 + 0.55 * fres + 0.2 * h01, 0.0, 1.0));
  vec3 frame = style > 0.5 && style < 1.5 ? facade * 1.7 + vec3(0.01) : facade;
  vec3 near = mix(frame, mix(glass, wc, lit), win);
  // condo balcony slabs catch a little light along each floor
  float slab = (style > 1.5 && style < 2.5) ? (1.0 - lo.y) * step(0.5, 1.0 - f.y) : 0.0;
  near = mix(near, facade * 2.1 + vec3(0.02, 0.02, 0.03), slab * 0.7);

  float cover = (1.0 - 2.0 * inset.x) * (1.0 - 2.0 * inset.y) * (1.0 - noWin);
  vec3 avgLit = mix(warm, cool, 0.35 + coolBias) * 0.7 * uWin;
  vec3 farCol = mix(frame, mix(glass, avgLit, litAmt * 0.88), cover);
  vec3 col = mix(near, farCol, far);

  col += vec3(1.0, 0.55, 0.3) * 0.28 * (1.0 - smoothstep(0.0, 1.5, vP.y)) * (1.0 - top) * step(style, 3.5);
  float crown = step(26.0, vScale.y) * smoothstep(vScale.y - 1.2, vScale.y - 0.45, vP.y) * (1.0 - top);
  col += vCrown * crown * 1.3;
  vec3 roof = mix(vTint * 0.42 + vec3(0.01), vec3(0.55, 0.59, 0.68), uSnow);
  col = mix(col, roof, top);
  gl_FragColor = vec4(fogged(col, vWorld), 1.0);
}`;

const GROUND_FRAG = /* glsl */ `
uniform float uTime; uniform float uSnow; uniform float uWet; uniform vec3 uHorizon;
varying vec3 vWorld; varying vec3 vN;
${NOISE}${FOG}
void main(){
  vec2 g = vWorld.xz;
  vec2 off = g - floor(g / 16.0 + 0.5) * 16.0;
  vec2 m = abs(off);
  float inCity = step(-120.0, g.x) * step(g.x, 152.0) * step(-200.0, g.y) * step(g.y, -4.0);
  float street = max(step(m.x, 2.5), step(m.y, 2.5)) * inCity;
  vec3 col = mix(vec3(0.025, 0.028, 0.045), vec3(0.05, 0.052, 0.07), street);
  float walk = (1.0 - street) * max(step(m.x, 3.3), step(m.y, 3.3)) * inCity;
  col = mix(col, vec3(0.085, 0.085, 0.1), walk);
  float zebra = step(m.x, 2.3) * step(2.7, m.y) * step(m.y, 3.6) * step(0.5, fract(g.x * 1.6))
              + step(m.y, 2.3) * step(2.7, m.x) * step(m.x, 3.6) * step(0.5, fract(g.y * 1.6));
  col = mix(col, vec3(0.2, 0.2, 0.23), clamp(zebra, 0.0, 1.0) * inCity);
  float dash = step(m.x, 0.08) * step(0.5, fract(g.y * 0.25)) + step(m.y, 0.08) * step(0.5, fract(g.x * 0.25));
  col += vec3(0.5, 0.42, 0.2) * dash * 0.25 * inCity;
  float pool = exp(-dot(off, off) / 22.0);
  float lx = m.x - 2.8, lz = m.y - 2.8;
  float lamps = exp(-lx * lx * 1.2) * pow(0.5 + 0.5 * cos(g.y * 0.785), 6.0) + exp(-lz * lz * 1.2) * pow(0.5 + 0.5 * cos(g.x * 0.785), 6.0);
  vec3 snowCol = mix(vec3(0.36, 0.38, 0.45), vec3(0.13, 0.13, 0.16), street) * (0.85 + 0.15 * vnoise(g * 0.7));
  col = mix(col, snowCol, uSnow);
  col = mix(col, uHorizon * 0.32 + vec3(0.01), uWet * street * 0.5);
  float sheen = 1.0 + uWet * (1.2 + 1.5 * vnoise(vec2(g.x * 0.4, g.y * 3.0)));
  col += vec3(1.0, 0.6, 0.28) * (pool * 0.4 + lamps * 0.12) * inCity * sheen * (1.0 + uSnow * 0.4);
  // the rest of the city keeps going past the grid as scattered lights
  vec2 cellp = floor(g * 0.55);
  float dot1 = step(0.93, hash2(cellp)) * smoothstep(0.35, 0.0, length(fract(g * 0.55) - 0.5));
  col += mix(vec3(1.0, 0.7, 0.4), vec3(0.7, 0.85, 1.0), hash2(cellp + 3.0)) * dot1 * 0.7 * (1.0 - inCity);
  float qy = g.y + 3.0;
  col += vec3(0.95, 0.7, 0.5) * exp(-qy * qy * 0.6) * 0.5;
  gl_FragColor = vec4(fogged(col, vWorld), 1.0);
}`;

const WATER_FRAG = /* glsl */ `
uniform float uTime; uniform vec3 uHorizon; uniform vec3 uLed; uniform vec3 uMoonDir;
varying vec3 vWorld; varying vec3 vN;
${NOISE}${FOG}
void main(){
  vec3 v = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(v.y, 0.0), 4.0);
  vec3 col = mix(vec3(0.008, 0.012, 0.03), uHorizon * 0.75, fres);
  float rip = vnoise(vec2(vWorld.x * 0.9, vWorld.z * 0.13 + uTime * 0.35));
  float rip2 = vnoise(vec2(vWorld.x * 0.3 + 3.0, vWorld.z * 0.05 - uTime * 0.12));
  float cols = pow(vnoise(vec2(vWorld.x * 0.16, 1.7)), 3.0) * 2.0 + pow(vnoise(vec2(vWorld.x * 0.45, 8.3)), 5.0) * 2.4;
  float cityX = smoothstep(-130.0, -100.0, vWorld.x) * (1.0 - smoothstep(150.0, 180.0, vWorld.x));
  float shore = exp(-max(vWorld.z, 0.0) * 0.011);
  vec3 refl = mix(vec3(1.0, 0.72, 0.42), vec3(0.7, 0.85, 1.0), rip2) * cols * cityX;
  float cx = (vWorld.x + 34.0) * 0.3;
  refl += uLed * exp(-cx * cx) * 2.4;
  col += refl * smoothstep(0.42, 0.85, rip) * shore * 0.6;
  vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0));
  float glint = pow(max(dot(r, uMoonDir), 0.0), 140.0) * smoothstep(0.6, 0.92, rip);
  col += vec3(1.0, 0.95, 0.85) * glint * 0.55;
  gl_FragColor = vec4(fogged(col, vWorld), 1.0);
}`;

const SKY_VERT = /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FRAG = /* glsl */ `
uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uMoonDir; uniform float uMoon; uniform vec3 uGlow;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.18, d.y));
  col = mix(col, uTop, smoothstep(0.15, 0.75, d.y));
  float m = dot(d, uMoonDir);
  col += vec3(1.0, 0.96, 0.88) * smoothstep(0.99975, 0.99988, m) * 1.1 * uMoon;
  col += vec3(0.55, 0.5, 0.7) * (pow(max(m, 0.0), 300.0) * 0.4 + pow(max(m, 0.0), 12.0) * 0.08) * uMoon;
  vec2 az = normalize(d.xz + 1e-4);
  float west = pow(max(dot(az, normalize(vec2(-0.9, -0.45))), 0.0), 2.0);
  col += uGlow * west * pow(1.0 - clamp(d.y, 0.0, 1.0), 6.0) * 0.9;
  gl_FragColor = vec4(col, 1.0);
}`;

const TOWER_FRAG = /* glsl */ `
uniform float uTime; uniform vec3 uLedA; uniform vec3 uLedB;
varying vec3 vWorld; varying vec3 vN;
${FOG}
void main(){
  float y = vWorld.y;
  float wave = 0.5 + 0.5 * sin(y * 0.09 - uTime * 0.8);
  vec3 led = mix(uLedA, uLedB, wave);
  float face = 0.35 + 0.65 * abs(dot(normalize(vN.xz + 1e-4), normalize(vec2(0.6, 1.0))));
  vec3 col = vec3(0.12, 0.12, 0.16) * face + led * (0.55 + 0.35 * face) * (1.0 - smoothstep(64.0, 70.0, y) * 0.6);
  gl_FragColor = vec4(fogged(col, vWorld), 1.0);
}`;

const LIGHTS_VERT = /* glsl */ `
attribute vec4 aCar; attribute vec3 aRange; attribute vec3 aColor;
uniform float uTime; uniform float uPx;
varying vec3 vColor; varying float vFade;
void main(){
  float len = aRange.y;
  float s = aRange.x + mod(aRange.z + uTime * aCar.w * aCar.z, len);
  vec3 p = aCar.x < 0.5 ? vec3(s, aCar.y, position.z) : vec3(position.x, aCar.y, s);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vColor = aColor;
  vFade = 1.0 - smoothstep(0.0, 6.0, min(s - aRange.x, aRange.x + len - s));
  gl_PointSize = clamp(uPx * 110.0 / -mv.z, 1.6, 18.0);
  gl_Position = projectionMatrix * mv;
}`;
const GLOW_FRAG = /* glsl */ `
varying vec3 vColor; varying float vFade;
void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vColor * a * (1.0 - vFade), 1.0); }`;
const PRECIP_VERT = /* glsl */ `
attribute float aSeed; uniform float uTime; uniform float uMode; uniform float uPx; uniform vec3 uCam;
varying float vA;
void main(){
  vec3 box = vec3(90.0, 70.0, 90.0);
  vec3 p = position;
  float rain = step(1.5, uMode);
  p.y -= uTime * mix(3.2, 42.0, rain) * (0.75 + aSeed * 0.5);
  p.x += (1.0 - rain) * sin(uTime * 0.7 + aSeed * 20.0) * 1.6;
  p = mod(p - uCam + box * 0.5, box) - box * 0.5 + uCam;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp(uPx * mix(26.0, 80.0, rain) / -mv.z, 1.0, mix(10.0, 42.0, rain));
  vA = smoothstep(70.0, 6.0, -mv.z) * (0.5 + 0.5 * aSeed);
  gl_Position = projectionMatrix * mv;
}`;
const PRECIP_FRAG = /* glsl */ `
uniform float uMode; varying float vA;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float a = uMode > 1.5 ? smoothstep(0.07, 0.0, abs(c.x)) * smoothstep(0.5, 0.15, abs(c.y)) * 0.55 : smoothstep(0.5, 0.05, length(c));
  vec3 col = uMode > 1.5 ? vec3(0.7, 0.82, 0.9) : vec3(0.95, 0.97, 1.0);
  gl_FragColor = vec4(col * a * vA * 0.85, 1.0);
}`;
const STATIC_LIGHTS_VERT = /* glsl */ `
attribute vec3 aColor; attribute float aBlink; attribute float aSize;
uniform float uTime; uniform float uPx;
varying vec3 vColor; varying float vFade;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float on = aBlink > 0.0 ? step(0.55, fract(uTime * 0.7 + aBlink)) : 1.0;
  vColor = aColor * on; vFade = 0.0;
  gl_PointSize = clamp(uPx * aSize * 60.0 / -mv.z, 1.0, 26.0);
  gl_Position = projectionMatrix * mv;
}`;

export default class City {
  constructor(canvas, { reducedMotion = false, minimap = null, look = "neon", render = "hd" } = {}) {
    this.canvas = canvas;
    this.reduced = reducedMotion;
    this.snap = /[?&]snap\b/.test(window.location.search); // jump straight to each camera stop, for screenshots
    if (this.snap) window.__city = this;
    this.target = 0;
    this.t = 0;
    this.time = 0;
    this.lift = 0;
    this.frame = 0;
    this.last = performance.now();
    this.mobile = Math.min(window.innerWidth, window.innerHeight) < 700;
    this.px = Math.min(window.devicePixelRatio || 1, this.mobile ? 1.5 : 2);

    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.setPixelRatio(this.px);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.5, 1800);
    this.scene.fog = new THREE.FogExp2(0x1a1230, 0.0034);

    this.moonDir = new THREE.Vector3(0.42, 0.3, -0.86).normalize();
    this.shared = {
      uTime: { value: 0 },
      uFog: { value: new THREE.Color(0.1, 0.07, 0.16) },
      uFogDensity: { value: 0.0034 },
      uHorizon: { value: new THREE.Color(0.3, 0.14, 0.24) },
      uMoonDir: { value: this.moonDir },
      uLed: { value: new THREE.Color(1, 0.3, 0.7) },
      uLedA: { value: new THREE.Color(1.0, 0.25, 0.65) },
      uLedB: { value: new THREE.Color(0.35, 0.45, 1.0) },
      uPx: { value: this.px },
      uWin: { value: 1 },
      uSnow: { value: 0 },
      uWet: { value: 0 },
    };

    this.posCurve = new THREE.CatmullRomCurve3(STATIONS.map((s) => new THREE.Vector3(...s.pos)), false, "centripetal");
    this.lookCurve = new THREE.CatmullRomCurve3(STATIONS.map((s) => new THREE.Vector3(...s.look)), false, "centripetal");
    this.tmpPos = new THREE.Vector3();
    this.tmpLook = new THREE.Vector3();
    this.fwd = new THREE.Vector3();

    this.lots = new Map();
    this.buildSky();
    this.buildGround();
    this.buildWater();
    this.buildIslands();
    this.buildBuildings();
    this.buildTower();
    this.buildDome();
    this.buildGardiner();
    this.buildTraffic();
    this.buildStreetcars();
    this.buildSkyLights();
    this.buildPrecip();

    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.mobile ? 2 : 4 });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.72, 0.5, 0.74);
    this.composer.addPass(this.bloom);
    this.renderMode = new URLSearchParams(window.location.search).get("render") || render;
    const mode = { cinema: 1, pixel: 2, comic: 3 }[this.renderMode];
    if (mode) {
      this.finish = new ShaderPass({
        uniforms: { tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: this.shared.uTime, uMode: { value: mode }, uPixel: { value: 5 } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: FINISH_FRAG,
      });
      this.composer.addPass(this.finish);
    }
    this.setLook(new URLSearchParams(window.location.search).get("look") || look);

    if (minimap) { this.mini = minimap; this.miniCtx = minimap.getContext("2d"); }

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.tick = this.tick.bind(this);
    this.raf = requestAnimationFrame(this.tick);
  }

  // ---------- pieces of the city ----------
  buildSky() {
    const m = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHorizon: this.shared.uHorizon, uMoonDir: this.shared.uMoonDir, uMoon: { value: 1 }, uGlow: { value: new THREE.Color() } },
    });
    this.skyMat = m;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), m);
    this.scene.add(this.sky);
    const n = 600, pos = [], col = [], blink = [], size = [];
    for (let i = 0; i < n; i++) {
      const u = rand() * Math.PI * 2, y = 0.12 + rand() * 0.88, rr = Math.sqrt(1 - y * y);
      pos.push(Math.cos(u) * rr * 1000, y * 1000, Math.sin(u) * rr * 1000);
      const b = 0.25 + rand() * 0.5;
      col.push(b, b, b * 1.1); blink.push(0); size.push(18 + rand() * 30);
    }
    this.stars = this.makeStaticLights(pos, col, blink, size);
    this.stars.material.depthWrite = false;
  }

  buildGround() {
    const g = new THREE.PlaneGeometry(900, 520, 1, 1);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -262);
    this.scene.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: SIMPLE_VERT, fragmentShader: GROUND_FRAG, uniforms: this.shared })));
  }

  buildWater() {
    const g = new THREE.PlaneGeometry(1400, 700, 1, 1);
    g.rotateX(-Math.PI / 2);
    g.translate(0, -0.3, 348);
    this.scene.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: SIMPLE_VERT, fragmentShader: WATER_FRAG, uniforms: this.shared })));
  }

  buildIslands() {
    const land = (this.landMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.018, 0.03, 0.03) }));
    const islands = [[-104, 62, 42, 13], [-44, 72, 46, 16], [26, 68, 40, 12], [84, 58, 22, 9]];
    this.islands = islands;
    const treeGeo = new THREE.IcosahedronGeometry(1.7, 2);
    this.treeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.022, 0.02) });
    const trees = new THREE.InstancedMesh(treeGeo, this.treeMat, 420);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    let k = 0;
    const lp = [], lc = [], lb = [], ls = [];
    islands.forEach(([x, z, rx, rz], idx) => {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40), land);
      disc.scale.set(rx, 1.2, rz);
      disc.position.set(x, 0, z);
      this.scene.add(disc);
      for (let i = 0; i < 105 && k < 420; i++) {
        const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * 0.85;
        const tx = x + Math.cos(a) * rx * rr, tz = z + Math.sin(a) * rz * rr;
        if (idx === 0 && Math.abs(tz - z) < 3) continue; // keep the island airport runway clear
        if (rand() < 0.35) continue;
        const s = 0.5 + rand() * 1.1;
        m4.compose(p.set(tx, 0.6 + 1.9 * s, tz), q, sc.set(s * (0.9 + rand() * 0.5), s * (1.1 + rand() * 0.6), s));
        trees.setMatrixAt(k++, m4);
      }
      for (let i = 0; i < 6; i++) { lp.push(x + (rand() - 0.5) * rx, 1.4, z + (rand() - 0.5) * rz); lc.push(1.0, 0.75, 0.45); lb.push(0); ls.push(10); }
    });
    trees.count = k;
    this.scene.add(trees);
    for (let x = -136; x <= -72; x += 3) { lp.push(x, 0.9, 60.5, x, 0.9, 63.5); lc.push(0.6, 0.8, 1.0, 0.6, 0.8, 1.0); lb.push(0, 0); ls.push(7, 7); }
    this.makeStaticLights(lp, lc, lb, ls);
  }

  addLot(x0, x1, z0, z1, h) {
    const key = `${Math.floor(x0 / PITCH)},${Math.floor(z0 / PITCH)}`;
    if (!this.lots.has(key)) this.lots.set(key, []);
    this.lots.get(key).push({ x0, x1, z0, z1, h });
  }

  heightAt(x, z) {
    let h = 0;
    const list = this.lots.get(`${Math.floor(x / PITCH)},${Math.floor(z / PITCH)}`);
    if (list) for (const l of list) if (x > l.x0 - 1 && x < l.x1 + 1 && z > l.z0 - 1 && z < l.z1 + 1) h = Math.max(h, l.h);
    if (Math.hypot(x - CN.x, z - CN.z) < 8) h = Math.max(h, 114);
    if (Math.hypot(x - DOME.x, z - DOME.z) < 15) h = Math.max(h, 12);
    return h;
  }

  buildBuildings() {
    const boxes = [], octs = [];
    const tints = [[0.05, 0.06, 0.1], [0.07, 0.07, 0.09], [0.035, 0.065, 0.09], [0.09, 0.065, 0.075], [0.06, 0.07, 0.08]];
    const crowns = [[0, 0, 0], [0.9, 0.95, 1.1], [0.2, 0.85, 1.1], [1.1, 0.3, 0.7], [1.1, 0.75, 0.3]];
    const none = crowns[0];
    const push = (list, b) => {
      list.push({ y: 0, crown: none, ...b });
      this.addLot(b.x - b.w / 2, b.x + b.w / 2, b.z - b.d / 2, b.z + b.d / 2, (b.y || 0) + b.h);
    };
    const tops = [];
    const rooftop = (x, z, w, d, y, tint) => {
      // plant rooms and the odd mast on top of towers
      const n = 1 + Math.floor(rand() * 2);
      for (let k = 0; k < n; k++) {
        const mw = w * (0.2 + rand() * 0.25), md = d * (0.2 + rand() * 0.25);
        push(boxes, { x: x + (rand() - 0.5) * (w - mw) * 0.8, z: z + (rand() - 0.5) * (d - md) * 0.8, w: mw, d: md, h: 0.8 + rand() * 1.6, y, tint, lit: 0, style: 4 });
      }
      if (y > 38 && rand() < 0.35) {
        const mh = 5 + rand() * 7;
        push(boxes, { x, z, w: 0.22, d: 0.22, h: mh, y, tint: [0.12, 0.12, 0.14], lit: 0, style: 4 });
        tops.push([x, y + mh + 0.3, z]);
      } else tops.push([x, y + 0.6, z]);
    };

    for (let i = CITY.x0 / PITCH; i < CITY.x1 / PITCH; i++) {
      for (let j = CITY.z0 / PITCH; j < CITY.z1 / PITCH; j++) {
        const bx0 = i * PITCH + HALF_STREET, bx1 = (i + 1) * PITCH - HALF_STREET;
        const bz0 = j * PITCH + HALF_STREET, bz1 = (j + 1) * PITCH - HALF_STREET;
        const cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2;
        if (isRailLands(cx, cz) || isPark(i, j)) continue;
        const dist = Math.hypot(cx - CORE.x, (cz - CORE.z) * 1.15);
        const core = Math.exp(-(dist * dist) / (2 * 40 * 40));
        const water = cz > -40;
        const split = rand();
        const lots = split < 0.3 ? [[bx0, bx1, bz0, bz1]]
          : split < 0.6 ? [[bx0, cx, bz0, bz1], [cx, bx1, bz0, bz1]]
          : split < 0.75 ? [[bx0, bx1, bz0, cz], [bx0, bx1, cz, bz1]]
          : [[bx0, cx, bz0, cz], [cx, bx1, bz0, cz], [bx0, cx, cz, bz1], [cx, bx1, cz, bz1]];
        for (const [x0, x1, z0, z1] of lots) {
          const inset = 0.45 + rand() * 0.5;
          const w = x1 - x0 - inset * 2, d = z1 - z0 - inset * 2;
          if (w < 2.5 || d < 2.5) continue;
          const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
          const tint = tints[Math.floor(rand() * tints.length)];
          const lit = 0.3 + rand() * 0.35 + core * 0.15;
          let h = water ? 18 + rand() * 30 : 4 + rand() * 9 + core * (18 + rand() * 40);
          if (rand() < 0.07 * core) h += 12;
          h = Math.min(h, 60);
          const crown = h > 28 && rand() < 0.6 ? crowns[1 + Math.floor(rand() * 4)] : none;

          if (h > 20 && w > 4 && d > 4 && (water || rand() < 0.75)) {
            // a podium of shops with a slimmer tower set back on top
            const ph = 2.6 + rand() * 3;
            push(boxes, { x, z, w, d, h: ph, tint: [0.06, 0.06, 0.08], lit: 0.8, style: 3 });
            const k = water ? 0.5 + rand() * 0.15 : 0.6 + rand() * 0.25;
            const tw = w * k, td = d * k;
            const ox = (rand() - 0.5) * (w - tw) * 0.8, oz = (rand() - 0.5) * (d - td) * 0.8;
            const style = water ? 2 : rand() < 0.42 ? 1 : 0;
            const round = rand() < 0.18;
            const s = Math.min(tw, td);
            push(round ? octs : boxes, { x: x + ox, z: z + oz, w: round ? s : tw, d: round ? s : td, h: h - ph, y: ph, tint, lit, crown, style });
            if (!round && h > 34 && rand() < 0.4) {
              const sh = 3 + rand() * 5;
              push(boxes, { x: x + ox, z: z + oz, w: tw * 0.65, d: td * 0.65, h: sh, y: h, tint, lit, crown, style });
              rooftop(x + ox, z + oz, tw * 0.65, td * 0.65, h + sh, tint);
            } else rooftop(x + ox, z + oz, round ? s * 0.7 : tw, round ? s * 0.7 : td, h, tint);
          } else {
            const style = h < 12 && rand() < 0.5 ? 3 : 0;
            push(boxes, { x, z, w, d, h, tint, lit, crown, style });
            if (h > 8) rooftop(x, z, w, d, h, tint);
          }
        }
      }
    }
    // two landmarks in the core: a tall white glass tower and a red granite one with a stepped crown
    push(boxes, { x: 24, z: -66.5, w: 9, d: 9, h: 62, tint: [0.13, 0.13, 0.15], lit: 0.55, crown: [1.0, 1.0, 1.1], style: 1 });
    rooftop(24, -66.5, 9, 9, 62, [0.13, 0.13, 0.15]);
    push(boxes, { x: 41, z: -63.5, w: 8.5, d: 8.5, h: 56, tint: [0.17, 0.045, 0.05], lit: 0.5, crown: [1.1, 0.3, 0.25], style: 0 });
    push(boxes, { x: 41, z: -63.5, w: 5, d: 5, h: 5, y: 56, tint: [0.17, 0.045, 0.05], lit: 0.5, crown: [1.1, 0.3, 0.25], style: 0 });
    this.towers = boxes.concat(octs).filter((b) => b.y + b.h > 40 && b.style !== 4);

    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const oct = new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1).rotateY(Math.PI / 8).translate(0, 0.5, 0).toNonIndexed();
    oct.computeVertexNormals();
    const mat = new THREE.ShaderMaterial({ vertexShader: BUILDING_VERT, fragmentShader: BUILDING_FRAG, uniforms: this.shared, extensions: { derivatives: true } });
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    const instance = (geo, list) => {
      const n = list.length;
      const seed = new Float32Array(n), tint = new Float32Array(n * 3), lit = new Float32Array(n), crown = new Float32Array(n * 3), style = new Float32Array(n);
      const mesh = new THREE.InstancedMesh(geo, mat, n);
      list.forEach((b, i) => {
        m4.compose(p.set(b.x, b.y, b.z), q, sc.set(b.w, b.h, b.d));
        mesh.setMatrixAt(i, m4);
        seed[i] = rand(); lit[i] = b.lit; style[i] = b.style;
        tint.set(b.tint, i * 3); crown.set(b.crown, i * 3);
      });
      geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 1));
      geo.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 3));
      geo.setAttribute("aLit", new THREE.InstancedBufferAttribute(lit, 1));
      geo.setAttribute("aCrown", new THREE.InstancedBufferAttribute(crown, 3));
      geo.setAttribute("aStyle", new THREE.InstancedBufferAttribute(style, 1));
      this.scene.add(mesh);
    };
    instance(box, boxes);
    instance(oct, octs);

    // neon signs on a few lower rooftops, aircraft lights on the tallest towers
    const signs = boxes.filter((b) => b.y === 0 && b.style !== 3 && b.h > 10 && b.h < 34 && b.w > 4).filter(() => rand() < 0.22);
    const signMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ fog: true }), signs.length);
    const neon = [[1.6, 0.35, 0.9], [0.3, 1.3, 1.6], [1.6, 1.0, 0.35], [1.4, 0.3, 0.3]];
    signs.forEach((b, i) => {
      const along = rand() < 0.5;
      const w = Math.min(along ? b.w : b.d, 3 + rand() * 4);
      m4.compose(p.set(b.x + (along ? 0 : b.w / 2 + 0.1), b.h + 0.9, b.z + (along ? b.d / 2 + 0.1 : 0)), q, sc.set(along ? w : 0.2, 1.1, along ? 0.2 : w));
      signMesh.setMatrixAt(i, m4);
      signMesh.setColorAt(i, new THREE.Color(...neon[i % neon.length]));
    });
    this.scene.add(signMesh);
    const ap = [], ac = [], ab = [], as = [];
    tops.filter((t) => t[1] > 36).forEach((t) => { ap.push(...t); ac.push(1.6, 0.15, 0.1); ab.push(rand()); as.push(9); });
    this.makeStaticLights(ap, ac, ab, as);
  }

  buildTower() {
    const mat = new THREE.ShaderMaterial({ vertexShader: SIMPLE_VERT, fragmentShader: TOWER_FRAG, uniforms: this.shared });
    const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.95, 0.6) });
    const g = new THREE.Group();
    const add = (geo, y, m = mat) => { const mesh = new THREE.Mesh(geo, m); mesh.position.y = y; g.add(mesh); };
    add(new THREE.CylinderGeometry(1.6, 4.4, 66, 6), 33);
    add(new THREE.CylinderGeometry(6.7, 2.0, 4, 64), 63.5);
    add(new THREE.CylinderGeometry(6.9, 6.9, 2.6, 64), 66.8);
    add(new THREE.CylinderGeometry(6.95, 6.95, 0.7, 64, 1, true), 67.0, warm);
    add(new THREE.CylinderGeometry(4.4, 6.9, 2.2, 64), 69.2);
    add(new THREE.CylinderGeometry(1.15, 1.45, 18, 12), 79.2);
    add(new THREE.CylinderGeometry(2.3, 2.3, 1.6, 24), 89);
    add(new THREE.CylinderGeometry(2.35, 2.35, 0.4, 24, 1, true), 89.2, warm);
    add(new THREE.CylinderGeometry(0.16, 0.5, 23, 8), 101.3);
    g.position.set(CN.x, 0, CN.z);
    this.scene.add(g);
    this.makeStaticLights([CN.x, 113, CN.z, CN.x, 104, CN.z, CN.x, 95, CN.z], [2, 0.15, 0.1, 2, 0.15, 0.1, 2, 0.15, 0.1], [0.1, 0.4, 0.7], [16, 12, 12]);
  }

  buildDome() {
    const dark = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.085, 0.11) });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(13, 13, 5, 48, 1, true), dark);
    wall.position.set(DOME.x, 2.5, DOME.z);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(13, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.14, 0.15, 0.19) }));
    dome.scale.set(1, 0.5, 1);
    dome.position.set(DOME.x, 5, DOME.z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(13, 0.22, 6, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.25, 1.4) }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(DOME.x, 5, DOME.z);
    const ribs = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(13, 0.1, 4, 48, Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.55, 0.7) }));
      rib.rotation.y = (k / 4) * Math.PI;
      ribs.add(rib);
    }
    ribs.scale.set(1, 0.5, 1);
    ribs.position.set(DOME.x, 5, DOME.z);
    this.scene.add(wall, dome, ring, ribs);
  }

  buildGardiner() {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(620, 0.8, 7), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.05, 0.07) }));
    deck.position.set(0, 6, -10);
    this.scene.add(deck);
    const pillars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 6, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.04, 0.04, 0.055) }), 52);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 52; i++) { m4.makeTranslation(-306 + i * 12, 3, -10); pillars.setMatrixAt(i, m4); }
    this.scene.add(pillars);
    const lp = [], lc = [], lb = [], ls = [];
    for (let x = -300; x <= 300; x += 9) { lp.push(x, 8.2, -13.4, x, 8.2, -6.6); lc.push(1.1, 0.7, 0.35, 1.1, 0.7, 0.35); lb.push(0, 0); ls.push(9, 9); }
    this.makeStaticLights(lp, lc, lb, ls);
  }

  buildTraffic() {
    const cars = [];
    const head = [1.6, 1.5, 1.3], tail = [1.7, 0.15, 0.1];
    const lane = (axis, line, y, lo, hi, count, speed) => {
      for (const dir of [1, -1]) {
        for (let k = 0; k < count; k++) {
          const base = { axis, y, lo, len: hi - lo, phase: rand() * (hi - lo), dir, speed: speed * (0.7 + rand() * 0.6), color: dir > 0 ? head : tail };
          const c = line + dir * 1.2;
          cars.push({ ...base, line: c - 0.28 }, { ...base, line: c + 0.28 });
        }
      }
    };
    const dens = this.mobile ? 0.6 : 1;
    for (let j = CITY.z0 / PITCH; j <= CITY.z1 / PITCH; j++) {
      const z = j * PITCH;
      lane(0, z, 0.45, z > -48 ? -16 : CITY.x0, CITY.x1, Math.round(26 * dens), 6);
    }
    for (let i = CITY.x0 / PITCH; i <= CITY.x1 / PITCH; i++) {
      const x = i * PITCH;
      lane(1, x, 0.45, CITY.z0, x > -84 && x < -16 ? -48 : -6, Math.round(18 * dens), 6);
    }
    lane(0, -10, 6.7, -300, 300, Math.round(130 * dens), 14);
    lane(0, -4.5, 0.45, -300, 300, Math.round(60 * dens), 8);

    const n = cars.length;
    const pos = new Float32Array(n * 3), car = new Float32Array(n * 4), range = new Float32Array(n * 3), color = new Float32Array(n * 3);
    cars.forEach((c, i) => {
      // position.x / position.z carry the fixed cross-street coordinate
      pos.set(c.axis === 0 ? [0, 0, c.line] : [c.line, 0, 0], i * 3);
      car.set([c.axis, c.y, c.dir, c.speed], i * 4);
      range.set([c.lo, c.len, c.phase], i * 3);
      color.set(c.color, i * 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aCar", new THREE.BufferAttribute(car, 4));
    g.setAttribute("aRange", new THREE.BufferAttribute(range, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(color, 3));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      vertexShader: LIGHTS_VERT, fragmentShader: GLOW_FRAG, uniforms: this.shared,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    pts.frustumCulled = false;
    this.scene.add(pts);
  }

  buildStreetcars() {
    this.streetcars = [];
    const body = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.05, 0.04) });
    const glass = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.9, 0.6) });
    const routes = [[-48, 1], [-48, -1], [-64, 1], [-64, -1], [-80, 1], [-80, -1]];
    routes.forEach(([z, dir], i) => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(8, 2.2, 1.9), body);
      b.position.y = 1.3;
      const w = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.6, 1.95), glass);
      w.position.y = 1.65;
      g.add(b, w);
      g.position.set(0, 0, z + dir * 0.9);
      this.scene.add(g);
      this.streetcars.push({ g, dir, phase: i * 61 + rand() * 40 });
    });
  }

  buildSkyLights() {
    // a plane on approach to the island airport
    this.plane = this.makeStaticLights([0, 0, 0, 0, 0, 0, 0, 0, 0], [1.6, 1.6, 1.6, 1.6, 0.2, 0.2, 0.2, 1.6, 0.4], [0.2, 0, 0], [16, 9, 9]);
    this.plane.frustumCulled = false;
  }

  buildPrecip() {
    const n = this.mobile ? 2500 : 5000, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos.set([(rand() - 0.5) * 90, rand() * 70, (rand() - 0.5) * 90], i * 3); seed[i] = rand(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    this.precipMat = new THREE.ShaderMaterial({
      vertexShader: PRECIP_VERT, fragmentShader: PRECIP_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: this.shared.uTime, uPx: this.shared.uPx, uMode: { value: 0 }, uCam: { value: new THREE.Vector3() } },
    });
    this.precip = new THREE.Points(g, this.precipMat);
    this.precip.frustumCulled = false;
    this.scene.add(this.precip);
  }

  setLook(name) {
    const L = LOOKS[name] || LOOKS.neon, s = this.shared, sky = this.skyMat.uniforms;
    this.look = L;
    s.uFog.value.setRGB(...L.fog);
    s.uHorizon.value.setRGB(...L.horizon);
    s.uLedA.value.setRGB(...L.ledA);
    s.uLedB.value.setRGB(...L.ledB);
    s.uWin.value = L.win; s.uSnow.value = L.snow; s.uWet.value = L.wet;
    sky.uTop.value.setRGB(...L.top); sky.uMid.value.setRGB(...L.mid); sky.uMoon.value = L.moon; sky.uGlow.value.setRGB(...L.glow);
    this.scene.fog.color.setRGB(...L.fog);
    this.bloom.strength = L.bloom;
    this.landMat.color.setRGB(...L.land);
    this.treeMat.color.setRGB(...L.tree);
    this.stars.visible = L.moon > 0.3;
    this.precip.visible = L.precip > 0;
    this.precipMat.uniforms.uMode.value = L.precip;
  }

  makeStaticLights(pos, col, blink, size) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(col), 3));
    g.setAttribute("aBlink", new THREE.BufferAttribute(new Float32Array(blink), 1));
    g.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(size), 1));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({
      vertexShader: STATIC_LIGHTS_VERT, fragmentShader: GLOW_FRAG, uniforms: this.shared,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.scene.add(pts);
    return pts;
  }

  // ---------- running ----------
  setProgress(t) {
    this.target = Math.max(0, Math.min(STATIONS.length - 1, t));
    if (!this.started) { this.started = true; this.t = this.target; }
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.px);
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 2, h / 2);
    if (this.finish) {
      this.finish.uniforms.uRes.value.set(w * this.px, h * this.px);
      this.finish.uniforms.uPixel.value = Math.round(4 * this.px);
    }
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 64 : 50;
    this.camera.updateProjectionMatrix();
  }

  tick(now) {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.reduced) this.time += dt;
    this.t = this.snap ? this.target : this.t + (this.target - this.t) * (1 - Math.exp(-dt * (this.reduced ? 12 : 3)));
    const N = STATIONS.length - 1, s = this.shared, k = this.time;

    this.posCurve.getPoint(this.t / N, this.tmpPos);
    this.lookCurve.getPoint(this.t / N, this.tmpLook);
    if (!this.reduced) { this.tmpPos.x += Math.sin(k * 0.2) * 0.6; this.tmpPos.y += Math.sin(k * 0.31) * 0.35; }
    const need = this.heightAt(this.tmpPos.x, this.tmpPos.z) + 3;
    this.lift = this.snap ? Math.max(0, need - this.tmpPos.y) : this.lift + (Math.max(0, need - this.tmpPos.y) - this.lift) * (1 - Math.exp(-dt * 8));
    this.tmpPos.y += this.lift;
    this.camera.position.copy(this.tmpPos);
    this.camera.lookAt(this.tmpLook);

    s.uTime.value = k;
    if (this.finish) this.finish.uniforms.uTime.value = k;
    const aerial = Math.max(0, 1 - Math.abs(this.t - 4) * 1.2);
    s.uFogDensity.value = this.look.fogDensity * (1 - 0.5 * aerial);
    this.scene.fog.density = s.uFogDensity.value;
    s.uLed.value.copy(s.uLedA.value).lerp(s.uLedB.value, 0.5 + 0.5 * Math.sin(k * 0.8 - 6));
    this.sky.position.copy(this.camera.position);
    this.stars.position.copy(this.camera.position);
    this.precipMat.uniforms.uCam.value.copy(this.camera.position);

    for (const c of this.streetcars) {
      const span = 230;
      c.g.position.x = -96 + ((c.phase + k * 4.5 * c.dir) % span + span) % span;
    }
    const pa = this.plane.geometry.attributes.position, u = (k * 0.012) % 1;
    const px = 260 - u * 420, py = 70 - u * 62, pz = -60 + u * 120;
    pa.setXYZ(0, px, py, pz); pa.setXYZ(1, px - 1.5, py, pz + 0.6); pa.setXYZ(2, px + 1.5, py, pz - 0.6);
    pa.needsUpdate = true;

    this.composer.render();
    if (this.mini && this.frame++ % 2 === 0) this.drawMinimap();
  }

  drawMinimap() {
    const c = this.mini, g = this.miniCtx, S = c.width, R = S / 2, sc = R / 210;
    const cam = this.camera.position;
    this.camera.getWorldDirection(this.fwd);
    const ang = -Math.PI / 2 - Math.atan2(this.fwd.z, this.fwd.x);
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath(); g.arc(R, R, R - 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = "#121428"; g.fillRect(0, 0, S, S);
    g.translate(R, R); g.rotate(ang); g.scale(sc, sc); g.translate(-cam.x, -cam.z);
    g.fillStyle = "#1c3f78"; g.fillRect(-600, -2, 1200, 600);
    g.fillStyle = "#16243a";
    for (const [x, z, rx, rz] of this.islands) { g.beginPath(); g.ellipse(x, z, rx, rz, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = "rgba(255,255,255,0.22)"; g.lineWidth = 3.2;
    g.beginPath();
    for (let x = CITY.x0; x <= CITY.x1; x += PITCH) { g.moveTo(x, CITY.z0); g.lineTo(x, x > -84 && x < -16 ? -48 : -6); }
    for (let z = CITY.z0; z <= CITY.z1; z += PITCH) { g.moveTo(z > -48 ? -16 : CITY.x0, z); g.lineTo(CITY.x1, z); }
    g.stroke();
    g.strokeStyle = "rgba(255,190,90,0.7)"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-600, -10); g.lineTo(600, -10); g.stroke();
    g.fillStyle = "#ff4f9a"; g.beginPath(); g.arc(CN.x, CN.z, 4.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(200,210,255,0.6)"; g.beginPath(); g.arc(DOME.x, DOME.z, 9, 0, Math.PI * 2); g.fill();
    g.restore();
    g.fillStyle = "#fff";
    g.beginPath(); g.moveTo(R, R - 9 * (S / 150)); g.lineTo(R + 6 * (S / 150), R + 7 * (S / 150)); g.lineTo(R, R + 3 * (S / 150)); g.lineTo(R - 6 * (S / 150), R + 7 * (S / 150)); g.closePath(); g.fill();
    // north marker on the rim
    const na = ang - Math.PI / 2;
    g.fillStyle = "#fff"; g.font = `600 ${Math.round(S * 0.085)}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("N", R + Math.cos(na) * (R - S * 0.08), R + Math.sin(na) * (R - S * 0.08));
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.composer.dispose?.();
    this.renderer.dispose();
  }
}
