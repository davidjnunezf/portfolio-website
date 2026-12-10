// GLSL and presets for the night city. Colours are authored as final screen values.

export const LOOKS = {
  neon: { label: "Neon midnight", top: [0.012, 0.016, 0.05], mid: [0.05, 0.04, 0.12], horizon: [0.3, 0.14, 0.24], fog: [0.1, 0.07, 0.16], fogDensity: 0.00122,
    ledA: [1.0, 0.25, 0.65], ledB: [0.35, 0.45, 1.0], moon: 1, glow: [0, 0, 0], bloom: 0.72, win: 1, snow: 0, wet: 0, precip: 0, land: [0.018, 0.03, 0.03], tree: [0.012, 0.022, 0.02] },
  dusk: { label: "Blue hour", top: [0.03, 0.07, 0.2], mid: [0.12, 0.17, 0.36], horizon: [0.78, 0.42, 0.3], fog: [0.3, 0.24, 0.32], fogDensity: 0.00101,
    ledA: [1.0, 0.55, 0.3], ledB: [1.0, 0.85, 0.55], moon: 0.25, glow: [1.0, 0.45, 0.22], bloom: 0.55, win: 0.85, snow: 0, wet: 0, precip: 0, land: [0.03, 0.04, 0.05], tree: [0.02, 0.03, 0.035] },
  snow: { label: "Winter snow", top: [0.03, 0.04, 0.09], mid: [0.08, 0.09, 0.15], horizon: [0.25, 0.26, 0.34], fog: [0.2, 0.21, 0.28], fogDensity: 0.00180,
    ledA: [0.55, 0.8, 1.2], ledB: [1.1, 1.1, 1.25], moon: 0.35, glow: [0, 0, 0], bloom: 0.68, win: 1.05, snow: 1, wet: 0, precip: 1, land: [0.42, 0.45, 0.52], tree: [0.1, 0.12, 0.15] },
  rain: { label: "Rainy noir", top: [0.015, 0.022, 0.028], mid: [0.04, 0.055, 0.065], horizon: [0.11, 0.15, 0.16], fog: [0.09, 0.12, 0.13], fogDensity: 0.00202,
    ledA: [0.15, 1.0, 0.85], ledB: [1.0, 0.18, 0.35], moon: 0, glow: [0, 0, 0], bloom: 0.82, win: 0.9, snow: 0, wet: 1, precip: 2, land: [0.015, 0.025, 0.025], tree: [0.01, 0.018, 0.017] },
};

export const RENDERS = { hd: "HD clean", cinema: "Cinematic miniature", pixel: "Pixel art", comic: "Comic" };
export const FINISH_FRAG = /* glsl */ `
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
    // pixel (HD-2D): the city is already drawn at ~300 px tall, so each texel here is one chunky pixel.
    // Add a tilt-shift blur toward the top and bottom, crisp dark outlines, a little extra colour,
    // and a limited palette with ordered dithering so gradients band like pixel art.
    float band = smoothstep(0.16, 0.5, abs(uv.y - 0.56));
    col = texture2D(tDiffuse, uv).rgb;
    if (band > 0.01) {
      vec3 acc = col;
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.785398;
        acc += texture2D(tDiffuse, uv + vec2(cos(a), sin(a)) * px * (0.8 + band * 1.6)).rgb;
      }
      col = mix(col, acc / 9.0, band);
    }
    float l0 = lum(col);
    float lr = lum(texture2D(tDiffuse, uv + vec2(px.x, 0.0)).rgb), lu = lum(texture2D(tDiffuse, uv + vec2(0.0, px.y)).rgb);
    float ll = lum(texture2D(tDiffuse, uv - vec2(px.x, 0.0)).rgb), ld = lum(texture2D(tDiffuse, uv - vec2(0.0, px.y)).rgb);
    float edge = step(0.16, max(max(lr, lu), max(ll, ld)) - l0) * (1.0 - band);
    col *= 1.0 - edge * 0.35;
    col = mix(vec3(lum(col)), col, 1.18);
    vec2 fc = floor(gl_FragCoord.xy);
    int bi = int(mod(fc.x, 4.0)) + int(mod(fc.y, 4.0)) * 4;
    float bm[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
    float levels = 14.0;
    col = floor(clamp(col, 0.0, 1.0) * levels + 0.5 + (bm[bi] / 16.0 - 0.5) * 0.9) / levels;
    col *= 1.0 - dot(d, d) * 0.5;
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

export const NOISE = /* glsl */ `
float hash2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y); }`;

export const FOG = /* glsl */ `
uniform vec3 uFog; uniform float uFogDensity;
vec3 fogged(vec3 col, vec3 w){ float d = length(w - cameraPosition) * uFogDensity; return mix(col, uFog, clamp(1.0 - exp(-d * d), 0.0, 1.0)); }`;

export const SIMPLE_VERT = /* glsl */ `
varying vec3 vWorld; varying vec3 vN;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;

export const SHADOW = /* glsl */ `
uniform sampler2D uShadow; uniform mat4 uShadowMat; uniform float uShadowOn;
float moonLit(vec3 w){
  if (uShadowOn < 0.5) return 1.0;
  vec4 sp = uShadowMat * vec4(w, 1.0);
  vec3 sc = sp.xyz / sp.w * 0.5 + 0.5;
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0 || sc.z > 1.0) return 1.0;
  vec2 t = vec2(1.0 / 2048.0);
  float s = step(sc.z - 0.0015, texture2D(uShadow, sc.xy + vec2(-t.x, -t.y)).r) + step(sc.z - 0.0015, texture2D(uShadow, sc.xy + vec2(t.x, -t.y)).r)
          + step(sc.z - 0.0015, texture2D(uShadow, sc.xy + vec2(-t.x, t.y)).r) + step(sc.z - 0.0015, texture2D(uShadow, sc.xy + vec2(t.x, t.y)).r);
  return s * 0.25;
}`;

// Buildings come from real footprints merged into one mesh. aU runs along each wall, so windows line up per facade.
export const BUILDING_MERGED_VERT = /* glsl */ `
attribute float aSeed; attribute vec3 aTint; attribute float aLit; attribute vec3 aCrown; attribute float aStyle; attribute float aU; attribute float aHeight;
varying vec3 vP; varying vec3 vScale; varying vec3 vN; varying vec3 vWorld; varying float vSeed; varying vec3 vTint; varying float vLit; varying vec3 vCrown; varying float vStyle;
void main(){
  vN = normal;
  vec2 tg = normalize(vec2(-normal.z, normal.x) + 1e-5);
  vP = vec3(tg.x * aU, position.y, tg.y * aU);
  vScale = vec3(1.0, aHeight, 1.0);
  vSeed = aSeed; vTint = aTint; vLit = aLit; vCrown = aCrown; vStyle = aStyle;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const BUILDING_FRAG = /* glsl */ `
uniform float uTime; uniform vec3 uMoonDir; uniform vec3 uHorizon; uniform float uWin; uniform float uSnow;
varying vec3 vP; varying vec3 vScale; varying vec3 vN; varying vec3 vWorld; varying float vSeed; varying vec3 vTint; varying float vLit; varying vec3 vCrown; varying float vStyle;
${NOISE}${FOG}${SHADOW}
// styles 9-11, hand-built civic landmarks (landmarks/civic): 9 stone with tall round-arched windows (Union Station,
// Old City Hall), 10 masonry with rows of punched windows (Royal York, brick), 11 fine glass grid (City Hall's inner walls).
// Walls are washed warm by floodlights at their foot; a lighter cornice runs under the top.
vec3 civicWall(float style, vec2 fc, float topY, vec3 tint, float litAmt, float sd, float shade, float fres, vec3 hor, float uw){
  float e = max(max(fwidth(fc.x), fwidth(fc.y)), 1e-4);
  vec3 warm = vec3(1.0, 0.74, 0.42) * uw, cool = vec3(0.75, 0.86, 1.0) * uw;
  vec3 dark = mix(vec3(0.012, 0.015, 0.026), hor * 0.4, clamp(0.15 + 0.6 * fres, 0.0, 1.0));
  if (style > 10.5) {
    vec2 cell = vec2(0.36, 0.74), g = fc / cell, id = floor(g), f = fract(g), fe = vec2(e) / cell;
    float pane = smoothstep(0.06 - fe.x, 0.06 + fe.x, f.x) * (1.0 - smoothstep(0.94 - fe.x, 0.94 + fe.x, f.x)) * smoothstep(0.24 - fe.y, 0.24 + fe.y, f.y) * (1.0 - smoothstep(0.96 - fe.y, 0.96 + fe.y, f.y));
    // offices light up in runs of four bays along each floor
    vec2 rid = vec2(floor(id.x / 4.0), id.y);
    float run = step(1.0 - litAmt, hash2(rid + sd)), on = run * step(0.12, hash2(id + sd * 1.7));
    vec3 lit = mix(warm, cool, step(0.6, hash2(vec2(id.y, sd)))) * (0.6 + 0.35 * hash2(rid * 1.3));
    vec3 frame = tint * shade * 0.75 + vec3(0.01);
    vec3 nearG = mix(frame, mix(dark, lit, on), pane);
    vec3 midG = mix(frame, mix(dark, lit * 0.85, run), smoothstep(0.24 - fe.y, 0.24 + fe.y, f.y) * 0.9);
    vec3 farG = mix(frame, mix(dark, mix(warm, cool, 0.4) * 0.7, litAmt * 0.85), 0.72);
    return mix(mix(nearG, midG, smoothstep(0.2, 0.45, fe.x)), farG, smoothstep(0.4, 0.85, fe.y));
  }
  bool arched = style < 9.5;
  vec2 cell = arched ? vec2(1.3, 1.9) : vec2(0.66, 0.72);
  float y = fc.y - (arched ? 0.45 : 0.3);
  vec2 g = vec2(fc.x, y) / cell, id = floor(g), p = fract(g) * cell;
  float hw = arched ? 0.3 : 0.16, yb = arched ? 0.15 : 0.16, yt = arched ? 1.2 : 0.56;
  float dx = abs(p.x - cell.x * 0.5);
  float body = (1.0 - smoothstep(hw - e, hw + e, dx)) * smoothstep(yb - e, yb + e, p.y) * (1.0 - smoothstep(yt - e, yt + e, p.y));
  float cap = arched ? (1.0 - smoothstep(hw - e, hw + e, length(vec2(dx, p.y - yt)))) * step(yt, p.y) : 0.0;
  float zone = step(0.0, y) * (1.0 - smoothstep(topY - 0.62 - e, topY - 0.62 + e, fc.y));
  float w = max(body, cap) * zone;
  float on = step(1.0 - litAmt, hash2(id * 0.731 + vec2(sd * 1.37, sd * 0.61))) * step(0.12, hash2(vec2(id.y * 0.913, sd * 2.17)));
  vec3 lit = warm * (0.6 + 0.45 * hash2(id + 3.1));
  vec3 stone = tint * shade + tint * vec3(1.0, 0.8, 0.55) * 0.85 * exp(-fc.y * 0.4);
  float corn = smoothstep(topY - 0.45 - e, topY - 0.45 + e, fc.y);
  float under = smoothstep(topY - 0.6 - e, topY - 0.6 + e, fc.y) - corn;
  float course = arched ? 1.0 - smoothstep(0.05, 0.05 + e, abs(p.y - 0.03)) : 0.0;
  stone *= 1.0 + 0.4 * corn - 0.45 * under + 0.25 * course * zone;
  vec3 nearS = mix(stone, mix(dark, lit, on), w);
  vec3 farS = mix(stone, mix(dark, warm * 0.7, litAmt), (arched ? 0.24 : 0.17) * zone);
  return mix(nearS, farS, smoothstep(0.2, 0.5, e / cell.y));
}
void main(){
  vec3 n = normalize(vN);
  float top = step(0.5, n.y);
  float sd = floor(vSeed * 97.0 + 0.5);
  float style = floor(vStyle + 0.5);
  vec2 tg = normalize(vec2(-n.z, n.x) + 1e-5);
  vec2 fc = vec2(dot(vP.xz, tg), vP.y);

  bool curtain = (style > 0.5 && style < 1.5) || style > 4.5;
  vec2 cell = style < 0.5 ? vec2(0.62, 0.82) : curtain ? vec2(0.48, 0.8) : style < 2.5 ? vec2(0.95, 0.78) : vec2(1.7, 1.45);
  cell *= (0.9 + 0.25 * hash2(vec2(sd * 0.71, 2.3))) * 1.25;
  vec2 inset = style < 0.5 ? vec2(0.17, 0.21) : curtain ? vec2(0.035, 0.07) : style < 2.5 ? vec2(0.07, 0.27) : vec2(0.05, 0.16);
  // styles 6-8, hand-built Financial District towers (exact modules, no per-building jitter):
  // 6 Miesian metal grid on 1.5 m mullions (TD Centre black steel and bronze glass; the tint is the metal), 7 cladding with narrow windows (tint: First Canadian Place white, Scotia Plaza red granite), 8 gold mirror glass (Royal Bank Plaza)
  bool fin = style > 5.5 && style < 8.5;
  if (fin) { cell = style < 6.5 ? vec2(0.3048, 0.74) : style < 7.5 ? vec2(0.6, 0.8) : vec2(0.32, 0.72); inset = style < 6.5 ? vec2(0.1, 0.13) : style < 7.5 ? vec2(0.31, 0.13) : vec2(0.03, 0.09); }
  vec2 g = fc / cell;
  vec2 id = floor(g), f = fract(g);
  vec2 fw = max(fwidth(g), vec2(1e-4));
  vec2 lo = smoothstep(inset - fw, inset + fw, f);
  vec2 hi = 1.0 - smoothstep(1.0 - inset - fw, 1.0 - inset + fw, f);
  float noWin = step(3.5, style) * step(style, 4.5);
  float win = lo.x * hi.x * lo.y * hi.y * step(style < 2.5 ? 1.3 : 0.2, vP.y) * (1.0 - noWin);
  float far = smoothstep(0.22, 0.55, max(fw.x, fw.y));

  float r = hash2(id * 0.731 + vec2(sd * 1.37, sd * 0.61) + floor(tg * 3.0 + 0.5) * 5.3);
  float r2 = hash2(id * 1.913 + vec2(sd * 0.29, 7.7));
  float floorOn = step(0.12, hash2(vec2(id.y * 0.913, sd * 2.17)));
  float litAmt = style > 4.5 ? 0.45 : style > 2.5 ? 0.85 : vLit;
  float lit = step(1.0 - litAmt, r) * floorOn;
  vec3 warm = vec3(1.0, 0.76, 0.44), cool = vec3(0.72, 0.85, 1.0), screen = vec3(0.35, 0.5, 0.95);
  float coolBias = step(0.6, hash2(vec2(sd * 0.53, 9.1))) * 0.3;
  vec3 wc = mix(warm, cool, step(0.55 - coolBias, hash2(vec2(sd * 0.53, floor(id.y / 4.0) * 0.37))));
  wc = mix(wc, screen, step(0.94, r2));
  wc *= (0.62 + 0.42 * r2) * uWin;

  float h01 = vP.y / vScale.y;
  float moonSide = dot(n.xz, normalize(uMoonDir.xz));
  float ml = top > 0.5 ? moonLit(vWorld + vec3(0.0, 0.2, 0.0)) : moonLit(vWorld + vec3(n.x, 0.0, n.z) * 0.25);
  vec3 facade = vTint * (0.55 + 0.5 * h01) * (0.78 + 0.32 * max(moonSide, 0.0) * ml);
  vec3 v = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - abs(dot(v, n)), 3.0);
  vec3 glass = mix(facade * 1.1 + vec3(0.005, 0.008, 0.02), uHorizon * 0.55, clamp(0.06 + 0.4 * fres + 0.12 * h01, 0.0, 1.0));
  if (style > 4.5) glass = mix(vec3(0.3, 0.2, 0.05), vec3(0.95, 0.72, 0.3), clamp(0.3 + 0.6 * fres + 0.25 * h01, 0.0, 1.0));
  vec3 frame = style > 4.5 ? vec3(0.32, 0.23, 0.08) : curtain ? facade * 1.7 + vec3(0.01) : facade;
  if (fin) {
    litAmt = vLit;
    lit = step(1.0 - litAmt, r) * floorOn;
    if (style < 6.5) {
      // dark bronze glass mostly mirrors the sky; the mullions are the tint, catching a little moonlight
      glass = mix(vec3(0.05, 0.037, 0.024) + vTint * 0.2, uHorizon * 0.42 + vec3(0.02, 0.014, 0.008), clamp(0.12 + 0.55 * fres + 0.1 * h01, 0.0, 1.0));
      frame = vTint * (0.85 + 0.35 * h01) * (0.85 + 0.35 * max(moonSide, 0.0) * ml) + vec3(0.004);
      wc *= vec3(1.0, 0.86, 0.66);
    } else if (style < 7.5) {
      glass = mix(vec3(0.018, 0.02, 0.028), uHorizon * 0.4, clamp(0.08 + 0.5 * fres, 0.0, 1.0));
      frame = facade * 1.15 + vec3(0.012, 0.012, 0.016);
    } else {
      // gold mirror: warm at grazing angles, with soft reflections sliding across it
      float band = 0.5 + 0.5 * sin(vWorld.y * 0.35 + dot(vWorld.xz, vec2(0.11, 0.07)));
      glass = mix(vec3(0.15, 0.095, 0.03), vec3(1.0, 0.72, 0.3), clamp(0.1 + 0.7 * fres + 0.2 * h01 + 0.12 * band, 0.0, 1.0)) * (0.64 + 0.22 * max(moonSide, 0.0) * ml);
      frame = vec3(0.24, 0.155, 0.05) * (0.8 + 0.4 * h01);
      wc = mix(wc, vec3(1.15, 0.78, 0.36) * uWin, 0.65);
    }
  }
  vec3 near = mix(frame, mix(glass, wc, lit), win);
  // each window sits in a reveal: a shadow under the head and a lit sill give the wall depth
  float headShade = smoothstep(1.0 - inset.y - 0.14, 1.0 - inset.y - 0.01, f.y) * win;
  float sill = (1.0 - smoothstep(inset.y - 0.06, inset.y, f.y)) * step(inset.y - 0.1, f.y) * lo.x * hi.x * (1.0 - noWin) * step(1.3, vP.y);
  near *= 1.0 - headShade * 0.4;
  near += (facade * 1.4 + vec3(0.01)) * sill * 0.8 * (curtain ? 0.0 : 1.0);
  // condo balcony slabs catch a little light along each floor
  float slab = (style > 1.5 && style < 2.5) ? (1.0 - lo.y) * step(0.5, 1.0 - f.y) : 0.0;
  near = mix(near, facade * 2.1 + vec3(0.02, 0.02, 0.03), slab * 0.7);

  float cover = (1.0 - 2.0 * inset.x) * (1.0 - 2.0 * inset.y) * (1.0 - noWin);
  vec3 avgLit = mix(warm, cool, 0.45 + coolBias) * 0.5 * uWin;
  vec3 farCol = mix(frame, mix(glass, avgLit, litAmt * 0.8), cover * 0.85);
  // middle distance: blocks of 3x3 windows switch on together, so the skyline keeps its sparkle
  // once single windows get too small to draw
  vec2 gc = g / 3.0, idc = floor(gc), fcc = fract(gc), fwc = fw / 3.0;
  vec2 loc = smoothstep(0.08 - fwc, 0.08 + fwc, fcc), hic = 1.0 - smoothstep(0.92 - fwc, 0.92 + fwc, fcc);
  float blockMask = loc.x * hic.x * loc.y * hic.y * (1.0 - noWin) * step(1.3, vP.y);
  float rc = hash2(idc * 0.913 + vec2(sd * 0.77, sd * 1.31) + floor(tg * 3.0 + 0.5) * 2.7);
  float litc = step(1.0 - litAmt * 0.85, rc);
  vec3 wcc = mix(warm, cool, step(0.55 - coolBias, hash2(vec2(sd * 0.53, floor(idc.y / 2.0) * 0.37)))) * (0.5 + 0.4 * rc) * uWin;
  vec3 midCol = mix(frame, mix(glass, wcc * mix(0.75, 1.0, cover), litc), blockMask * 0.92);
  float farc = smoothstep(0.45, 0.9, max(fwc.x, fwc.y));
  vec3 col = mix(near, mix(midCol, farCol, farc), far);
  if (style > 8.5 && style < 11.5) col = civicWall(style, fc, vScale.y, vTint, vLit, sd, (0.55 + 0.5 * h01) * (0.78 + 0.32 * max(moonSide, 0.0) * ml), fres, uHorizon, uWin);

  col += vec3(1.0, 0.55, 0.3) * 0.28 * (1.0 - smoothstep(0.0, 1.5, vP.y)) * (1.0 - top) * step(style, 3.5);
  float crown = step(26.0, vScale.y) * smoothstep(vScale.y - 1.2, vScale.y - 0.45, vP.y) * (1.0 - top);
  col += vCrown * crown * 1.3;
  col *= mix(0.55, 1.0, smoothstep(0.0, 1.6, vP.y)) * (1.0 - top) + top;
  vec3 roof = mix(vTint * 0.42 + vec3(0.01), vec3(0.55, 0.59, 0.68), uSnow) * (0.7 + 0.45 * ml);
  col = mix(col, roof, top);
  gl_FragColor = vec4(fogged(col, vWorld), 1.0);
}`;

export const GROUND_FRAG = /* glsl */ `
uniform float uTime; uniform float uSnow; uniform vec3 uHorizon; uniform sampler2D uAO; uniform vec4 uAOBox; uniform vec4 uCity;
varying vec3 vWorld; varying vec3 vN;
${NOISE}${FOG}${SHADOW}
void main(){
  vec2 g = vWorld.xz;
  float inCity = step(uCity.x, g.x) * step(g.x, uCity.y) * step(uCity.z, g.y);
  vec3 col = vec3(0.028, 0.03, 0.045) * (0.85 + 0.3 * vnoise(g * 0.35));
  vec2 auv = (g - uAOBox.xy) * uAOBox.zw;
  float near = 1.0 - texture2D(uAO, auv).r;
  col += vec3(1.0, 0.6, 0.3) * 0.07 * near * inCity;
  col = mix(col, vec3(0.36, 0.38, 0.45) * (0.85 + 0.15 * vnoise(g * 0.7)), uSnow);
  col *= mix(1.0, 0.78, near * 0.6);
  col *= 0.72 + 0.28 * moonLit(vWorld);
  vec2 cellp = floor(g * 0.4);
  float dot1 = step(0.9, hash2(cellp)) * smoothstep(0.35, 0.0, length(fract(g * 0.4) - 0.5));
  col += mix(vec3(1.0, 0.7, 0.4), vec3(0.7, 0.85, 1.0), hash2(cellp + 3.0)) * dot1 * 0.7 * (1.0 - inCity);
  gl_FragColor = vec4(fogged(col, vWorld), 1.0);
}`;

export const ROAD_VERT = /* glsl */ `
attribute vec2 aRoad; attribute float aType;
varying vec2 vRoad; varying float vType; varying vec3 vWorld; varying vec3 vN;
void main(){ vRoad = aRoad; vType = aType; vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const ROAD_FRAG = /* glsl */ `
uniform float uTime; uniform float uSnow; uniform float uWet; uniform vec3 uHorizon;
varying vec2 vRoad; varying float vType; varying vec3 vWorld; varying vec3 vN;
${NOISE}${FOG}${SHADOW}
void main(){
  if (vN.y < 0.5) { gl_FragColor = vec4(fogged(vec3(0.035, 0.035, 0.045), vWorld), 1.0); return; }
  float across = abs(vRoad.x);
  vec3 col = vec3(0.052, 0.054, 0.072) * (0.9 + 0.2 * vnoise(vWorld.xz * 2.0));
  float edge = smoothstep(0.9, 0.93, across) * (1.0 - smoothstep(0.95, 0.98, across));
  col = mix(col, vec3(0.32, 0.32, 0.34), edge * 0.5);
  float dash = (1.0 - smoothstep(0.025, 0.05, across)) * step(0.5, fract(vRoad.y * 0.3)) * step(0.5, vType);
  col = mix(col, vec3(0.6, 0.48, 0.2), dash * 0.55);
  float lm = mod(vRoad.y, 10.0) - 5.0;
  float lamp = exp(-lm * lm * 0.1) * smoothstep(0.15, 1.0, across);
  col += vec3(1.0, 0.62, 0.3) * lamp * 0.3 * (1.0 + uWet * 1.8);
  col = mix(col, uHorizon * 0.3 + vec3(0.01), uWet * 0.35);
  col += vec3(0.9, 0.85, 0.8) * uWet * 0.12 * smoothstep(0.7, 0.95, vnoise(vec2(vWorld.x * 0.6, vWorld.z * 4.0)));
  col = mix(col, vec3(0.15, 0.15, 0.18), uSnow * 0.55);
  col *= 0.8 + 0.2 * moonLit(vWorld);
  gl_FragColor = vec4(fogged(col, vWorld), 1.0);
}`;

export const WATER_FRAG = /* glsl */ `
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

export const SKY_VERT = /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const SKY_FRAG = /* glsl */ `
uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uMoonDir; uniform float uMoon; uniform vec3 uGlow;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.18, d.y));
  col = mix(col, uTop, smoothstep(0.15, 0.75, d.y));
  float m = dot(d, uMoonDir);
  col += vec3(1.0, 0.96, 0.88) * smoothstep(0.99988, 0.99994, m) * 1.1 * uMoon;
  col += vec3(0.55, 0.5, 0.7) * (pow(max(m, 0.0), 300.0) * 0.4 + pow(max(m, 0.0), 12.0) * 0.08) * uMoon;
  vec2 az = normalize(d.xz + 1e-4);
  float west = pow(max(dot(az, normalize(vec2(-0.9, -0.45))), 0.0), 2.0);
  col += uGlow * west * pow(1.0 - clamp(d.y, 0.0, 1.0), 6.0) * 0.9;
  gl_FragColor = vec4(col, 1.0);
}`;

export const TOWER_FRAG = /* glsl */ `
uniform float uTime; uniform vec3 uLedA; uniform vec3 uLedB; uniform vec3 uTowerCenter;
uniform vec3 uShow; // light show: x pattern now, y pattern before, z 0..1 as the new one climbs the tower (flair/night/towerShow.js)
varying vec3 vWorld; varying vec3 vN;
${FOG}
vec3 towerHue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
// 0 the everyday two-colour wave, 1 rainbow, 2 red and white, 3 pulses chasing up the shaft
vec3 towerShow(float p, float y, vec3 base){
  if (p < 0.5) return base;
  if (p < 1.5) return mix(towerHue(fract(y * 0.0085 - uTime * 0.09)), vec3(1.0), 0.1);
  if (p < 2.5) {
    float white = smoothstep(24.0, 28.0, y) * (1.0 - smoothstep(52.0, 56.0, y)) + smoothstep(86.0, 90.0, y);
    float ph = fract((y - uTime * 16.0) / 130.0) - 0.5;
    return mix(vec3(1.1, 0.06, 0.05), vec3(1.05, 1.0, 1.0), clamp(white + exp(-ph * ph * 900.0) * 0.7, 0.0, 1.0));
  }
  float ph = fract((y - uTime * 26.0) / 40.0) - 0.5;
  return base * 0.28 + mix(base, vec3(1.0), 0.45) * exp(-ph * ph * 64.0) * 1.6;
}
void main(){
  float y = vWorld.y;
  float wave = 0.5 + 0.5 * sin(y * 0.09 - uTime * 0.8);
  vec3 led = mix(uLedA, uLedB, wave);
  float front = uShow.z * 1.3 - 0.15, h = y / 115.0; // the new pattern climbs from the base to the antenna
  led = mix(towerShow(uShow.y, y, led), towerShow(uShow.x, y, led), smoothstep(h - 0.1, h + 0.1, front));
  vec2 rel = vWorld.xz - uTowerCenter.xz;
  float rib = step(0.5, fract(atan(rel.y, rel.x) * 5.093));
  float face = 0.35 + 0.65 * abs(dot(normalize(vN.xz + 1e-4), normalize(vec2(0.6, 1.0))));
  float podZone = smoothstep(60.0, 62.0, y) * (1.0 - smoothstep(71.0, 72.0, y));
  vec3 col = vec3(0.12, 0.12, 0.16) * face * (1.0 - podZone * rib * 0.35) + led * (0.55 + 0.35 * face) * (1.0 - podZone * 0.7);
  gl_FragColor = vec4(fogged(col, vWorld), 1.0);
}`;

export const GLOW_FRAG = /* glsl */ `
varying vec3 vColor; varying float vFade;
void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vColor * a * (1.0 - vFade), 1.0); }`;

export const PRECIP_VERT = /* glsl */ `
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
export const PRECIP_FRAG = /* glsl */ `
uniform float uMode; varying float vA;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float a = uMode > 1.5 ? smoothstep(0.07, 0.0, abs(c.x)) * smoothstep(0.5, 0.15, abs(c.y)) * 0.55 : smoothstep(0.5, 0.05, length(c));
  vec3 col = uMode > 1.5 ? vec3(0.7, 0.82, 0.9) : vec3(0.95, 0.97, 1.0);
  gl_FragColor = vec4(col * a * vA * 0.85, 1.0);
}`;

export const STATIC_LIGHTS_VERT = /* glsl */ `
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
