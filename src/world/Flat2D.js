/* The 2D pixel-art style. Same data as the 3D city, drawn as pixel art on a low-resolution canvas:
   - scrolling: a side-on skyline seen from the lake that pans as the page scrolls, with twinkling windows,
     the CN Tower's lights, GO trains, Gardiner traffic, a ferry and the odd plane;
   - explore: a top-down map (roofs lifted north for a 2.5D look) you can drag and zoom, with the same pins,
     place cards and guided tour as the 3D city. It answers the same calls the page makes on the City. */
import { PLACES } from "./City";
import { STREET_LABELS } from "./streets";
import META from "./toronto-meta.json";

const X0 = -300, X1 = 480;            // world span of the skyline, map units (1 unit = 5 m, x east, z south)
const MX0 = -300, MZ0 = -520, MW = 780, MH = 760; // top-down map bounds, 1 px per unit
const LIFT = 0.5;                     // map: roofs move this many px north per unit of height
const STOPS_X = [40, 0, 132, 100, 205, -30, 70]; // skyline pan centre for each page section
const TOUR_DWELL = 6.5;
const ISLANDS = [[-205, 96, 44, 20], [-95, 178, 70, 22], [32, 192, 82, 24], [152, 176, 56, 18], [232, 160, 30, 12]];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const shoreAt = (x) => {
  const s = META.shore;
  if (x <= s[0][0]) return s[0][1];
  for (let i = 1; i < s.length; i++) if (x <= s[i][0]) { const [x0, z0] = s[i - 1], [x1, z1] = s[i]; return z0 + ((z1 - z0) * (x - x0)) / (x1 - x0); }
  return s[s.length - 1][1];
};
const onIsland = (x, z) => ISLANDS.some(([ix, iz, rx, rz]) => ((x - ix) / rx) ** 2 + ((z - iz) / rz) ** 2 < 1);
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dither = (x, y, t) => t * 16 > BAYER[(y & 3) * 4 + (x & 3)] + 0.5;
const rgb = (r, g, b) => (255 << 24) | (b << 16) | (g << 8) | r; // little-endian ABGR for a Uint32 view of ImageData
const hex = (n) => `rgb(${n & 255},${(n >> 8) & 255},${(n >> 16) & 255})`;
const mix = (a, b, t) => rgb(...[0, 8, 16].map((s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t)));

const C = {
  sky: [rgb(8, 9, 26), rgb(17, 15, 44), rgb(34, 22, 66), rgb(66, 32, 84), rgb(110, 46, 96)],
  star: rgb(220, 220, 255), star2: rgb(140, 140, 190),
  far: rgb(30, 28, 58), mid: rgb(22, 22, 44), near: rgb(14, 15, 30), edge: rgb(52, 50, 90),
  warm: rgb(255, 196, 96), cool: rgb(190, 214, 255), blue: rgb(110, 140, 255), dim: rgb(120, 92, 70),
  pink: rgb(255, 79, 154), cyan: rgb(70, 223, 255), amber: rgb(255, 196, 87), red: rgb(255, 60, 50), white: rgb(232, 232, 246),
  scotia: rgb(122, 34, 40), scotia2: rgb(170, 56, 56), gold: rgb(196, 140, 44), gold2: rgb(240, 190, 80), td: rgb(10, 10, 16),
  fcp: rgb(196, 198, 214), stone: rgb(150, 132, 110), steel: rgb(110, 114, 130),
  water0: rgb(10, 12, 34), water1: rgb(18, 20, 50), water2: rgb(30, 30, 70), tree: rgb(10, 16, 18), isle: rgb(6, 8, 14),
  road: rgb(26, 24, 40), go: rgb(30, 140, 70), goW: rgb(232, 236, 240),
  // map
  ground: rgb(13, 13, 28), mroad: rgb(58, 52, 74), mroad1: rgb(86, 76, 96), major: rgb(118, 102, 108), gardiner: rgb(150, 104, 52),
  rail: rgb(50, 46, 70), wall: rgb(10, 10, 22), roof: rgb(30, 30, 52), roof2: rgb(52, 54, 92), roofT: rgb(98, 102, 160), rim: rgb(160, 160, 220),
  mwater0: rgb(10, 18, 52), mwater1: rgb(22, 34, 84), shore: rgb(70, 120, 170), misle: rgb(18, 36, 30), dash: rgb(150, 120, 70),
};

// what a block looks like, from the facade style and tint the 3D city gives it
function look(b) {
  const [r, g] = b.tint, st = b.style;
  if (st === 5 || st === 8) return "gold";
  if (st === 6) return r > 0.2 ? "steel" : "td";
  if (st === 7) return r > g * 1.5 ? "scotia" : "fcp";
  if (st >= 9 && st <= 11) return "stone";
  return null;
}

class Raster {
  constructor(w, h, fill) {
    this.w = w; this.h = h;
    this.img = new ImageData(w, h);
    this.u = new Uint32Array(this.img.data.buffer);
    if (fill) this.u.fill(fill);
  }
  px(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.u[y * this.w + x] = c; }
  get(x, y) { x |= 0; y |= 0; return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.u[y * this.w + x] : 0; }
  rect(x0, y0, x1, y1, c) {
    x0 = Math.max(0, x0 | 0); y0 = Math.max(0, y0 | 0); x1 = Math.min(this.w, x1 | 0); y1 = Math.min(this.h, y1 | 0);
    for (let y = y0; y < y1; y++) this.u.fill(c, y * this.w + x0, y * this.w + Math.max(x0, x1));
  }
  // even-odd scanline fill: crisp edges, no anti-aliasing
  poly(p, c) {
    let ymin = Infinity, ymax = -Infinity;
    for (let i = 1; i < p.length; i += 2) { ymin = Math.min(ymin, p[i]); ymax = Math.max(ymax, p[i]); }
    const n = p.length / 2, xs = [];
    for (let y = Math.max(0, Math.floor(ymin)); y <= Math.min(this.h - 1, Math.ceil(ymax)); y++) {
      const sy = y + 0.5;
      xs.length = 0;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const yi = p[i * 2 + 1], yj = p[j * 2 + 1];
        if ((yi > sy) !== (yj > sy)) xs.push(p[i * 2] + ((sy - yi) / (yj - yi)) * (p[j * 2] - p[i * 2]));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, Math.round(xs[k])), b = Math.min(this.w, Math.round(xs[k + 1]));
        if (b > a) this.u.fill(c, y * this.w + a, y * this.w + b);
      }
    }
  }
  line(x0, y0, x1, y1, c, w = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    const h = (w - 1) / 2;
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      if (w <= 1) this.px(Math.round(x), Math.round(y), c); else this.rect(Math.round(x - h), Math.round(y - h), Math.round(x - h) + w, Math.round(y - h) + w, c);
    }
  }
  canvas() {
    const cv = document.createElement("canvas");
    cv.width = this.w; cv.height = this.h;
    cv.getContext("2d").putImageData(this.img, 0, 0);
    return cv;
  }
}

export default class Flat2D {
  constructor(canvas, { minimap = null, labels = null, onInfo = null, reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d");
    this.mini = minimap;
    this.onInfo = onInfo;
    this.reduced = reducedMotion;
    this.labelsRoot = labels;
    this.active = false;
    this.mode = "scroll";
    this.t = 0; this.target = 0; this.time = 0; this.now = 0; this.last = performance.now();
    this.view = { x: 88, z: -58, zoom: 1 };
    this.info = {};
    this.keys = new Set();
    this.frame = 0;
    this.filter = "";
    this.places = PLACES.map((p) => ({ ...p, h: p.y ?? 10 }));
    if (new URLSearchParams(window.location.search).has("snap")) window.__flat = this; // test hook, like window.__city
    this.tick = this.tick.bind(this);
    this.onKey = this.onKey.bind(this);
    this.bindInput();
    if (labels) this.buildLabels(labels);
  }

  // ---------- data from the 3D city ----------
  setData({ blds, roads, rails }) {
    this.blds = blds;
    this.roads = roads;
    this.rails = rails;
    // pin heights: just above the tallest roof around each place
    for (const p of this.places) {
      if (p.y != null) continue;
      let h = 0;
      for (const b of blds) {
        const q = b.pts;
        let cx = 0, cz = 0;
        for (let k = 0; k < q.length; k += 2) { cx += q[k]; cz += q[k + 1]; }
        cx /= q.length / 2; cz /= q.length / 2;
        if (Math.hypot(cx - p.at[0], cz - p.at[1]) < 10) h = Math.max(h, b.top);
      }
      p.h = h + 3;
    }
    this.sky = null;
    this.map = null;
    this.buildTraffic();
    this.ready = true;
    this.resize();
  }

  setActive(on) {
    if (on === this.active) return;
    this.active = on;
    this.canvas.classList.toggle("on", on);
    cancelAnimationFrame(this.raf);
    if (on) {
      if (this.mini && this.mini.width !== 60) { this.mini.width = this.mini.height = 60; }
      this.last = performance.now(); this.resize(); this.raf = requestAnimationFrame(this.tick);
    }
    else this.hidePins();
  }

  setRender() {}
  setLook(name) {
    this.filter = { dusk: "sepia(0.25) saturate(1.25) hue-rotate(-12deg) brightness(1.18)", snow: "saturate(0.65) brightness(1.18) contrast(0.95)", rain: "saturate(0.55) brightness(0.86) hue-rotate(12deg)" }[name] || "";
    this.canvas.style.filter = this.filter;
  }
  setProgress(t) {
    this.target = clamp(t, 0, STOPS_X.length - 1);
    if (!this.started) { this.started = true; this.t = this.target; }
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.ps = Math.max(2, Math.round(h / 300));
    const W = Math.ceil(w / this.ps), H = Math.ceil(h / this.ps);
    if (W !== this.W || H !== this.H) {
      this.W = W; this.H = H;
      this.canvas.width = W; this.canvas.height = H;
      this.g = this.canvas.getContext("2d");
      this.g.imageSmoothingEnabled = false;
      this.sky = null;
    }
    if (this.ready && !this.sky && this.active) this.buildSky();
  }

  // ---------- the side-on skyline ----------
  buildSky() {
    const H = this.H, S = H / 312, G = Math.round(H * 0.71), BW = Math.ceil((X1 - X0) * S) + 2;
    const R = new Raster(BW, H, C.sky[0]);
    const rnd = (() => { let s = 20261209; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    for (let y = 0; y < G; y++) {
      const t = (y / G) ** 1.6 * 4, i = Math.min(3, Math.floor(t)), f = t - i;
      for (let x = 0; x < BW; x++) R.u[y * BW + x] = dither(x, y, f) ? C.sky[i + 1] : C.sky[i];
    }
    for (let i = 0; i < BW * H * 0.0025; i++) R.px(rnd() * BW, rnd() * G * 0.75, rnd() < 0.35 ? C.star : C.star2);
    const sx = (x) => (x - X0) * S;
    const list = [];
    for (const b of this.blds) {
      if (b.top - (b.base || 0) < 0.6 || b.top < 2) continue;
      const q = b.pts;
      let x0 = Infinity, x1 = -Infinity, cz = 0;
      for (let k = 0; k < q.length; k += 2) { x0 = Math.min(x0, q[k]); x1 = Math.max(x1, q[k]); cz += q[k + 1]; }
      cz /= q.length / 2;
      if (cz > 95) continue;
      list.push({ b, x0, x1, cz, lk: look(b) });
    }
    list.sort((a, c) => a.cz - c.cz);
    const twinkles = [];
    for (const { b, x0, x1, cz, lk } of list) {
      const dp = clamp((60 - cz) / 560, 0, 1);
      let a = Math.floor(sx(x0)), e = Math.ceil(sx(x1));
      const thin = b.style === 4 && x1 - x0 < 0.6;
      if (e - a < (thin ? 1 : 2)) e = a + (thin ? 1 : 2);
      const top = G - Math.round(b.top * S), bot = G - Math.round((b.base || 0) * S);
      let base = dp > 0.66 ? C.far : dp > 0.33 ? C.mid : C.near, wc = [C.warm, C.warm, C.cool, C.blue], lit = (0.14 + 0.24 * (1 - dp)) * (0.6 + (b.lit ?? 0.5) * 0.8);
      if (lk === "scotia") { base = C.scotia; wc = [C.warm, C.scotia2]; lit = 0.45; }
      else if (lk === "gold") { base = C.gold; wc = [C.gold2, C.warm]; lit = 0.5; }
      else if (lk === "fcp") { base = C.fcp; wc = [C.white, C.cool]; lit = 0.35; }
      else if (lk === "td") { base = C.td; wc = [C.dim, C.warm]; lit = 0.25; }
      else if (lk === "steel") { base = C.steel; wc = [C.cool, C.warm]; lit = 0.3; }
      else if (lk === "stone") { base = C.stone; wc = [C.warm]; lit = 0.5; }
      if (b.style === 4) { base = C.near; lit = 0; }
      R.rect(a, top, e, bot, base);
      const stx = dp < 0.5 ? 2 : 3, sty = dp < 0.5 ? 3 : 4, sd = hash(x0, cz);
      for (let y = top + 2; y < bot - 1; y += sty) {
        if (hash(y, sd) > 0.86) continue;
        for (let x = a + 1; x < e - 1; x += stx) {
          if (hash(x * 1.3 + sd, y) < lit) {
            const c = wc[Math.floor(hash(x, y + sd) * wc.length)];
            R.px(x, y, c);
            if (dp < 0.45 && twinkles.length < 900 && hash(x, y * 2.1) < 0.12) twinkles.push(x, y, c, base);
          }
        }
      }
      if (e - a >= 3 && !lk && dp < 0.66) R.rect(e - 1, top, e, bot, C.edge);
      if (b.top > 34 && !lk && hash(sd, 3) < 0.4) R.rect(a, top, e, top + 1, [C.pink, C.cyan, C.amber, C.white][Math.floor(hash(sd, 5) * 4)]);
      if (thin) R.px(a, top - 1, C.red);
    }
    // Rogers Centre
    const dcx = sx(-38.1), dr = 23 * S, dh = 17 * S;
    for (let x = Math.floor(dcx - dr); x <= dcx + dr; x++) {
      const u = (x - dcx) / dr;
      if (Math.abs(u) > 1) continue;
      const t = G - Math.round(dh * 0.62 + dh * 0.38 * Math.sqrt(1 - u * u));
      R.rect(x, t, x + 1, G, C.near);
      R.px(x, t, Math.abs(u) < 0.97 ? C.white : C.edge);
      if (x % 3 === 0) R.px(x, G - Math.round(dh * 0.35), C.cool);
    }
    // CN Tower silhouette (its lights are drawn each frame)
    const tx = Math.round(sx(0)), TW = 1.5, tower = [];
    for (let y = G - Math.round(110.6 * S); y < G; y++) {
      const hh = (G - y) / S;
      const half = hh < 66 ? TW * (4.4 * S * (1 - hh / 66) ** 1.6 + 0.8 * S) : hh < 89 ? TW * 0.75 * S : Math.max(0.5, TW * 0.3 * S);
      tower.push([y, Math.round(tx - half), Math.round(tx + half) + 1, hh]);
      R.rect(Math.round(tx - half), y, Math.round(tx + half) + 1, y + 1, C.mid);
    }
    const podY = G - Math.round(68 * S), podW = Math.round(TW * 4.2 * S);
    R.rect(tx - podW, podY - 4, tx + podW + 1, podY + 4, C.mid);
    for (let x = tx - podW; x <= tx + podW; x++) R.px(x, podY - 1, x & 1 ? C.warm : C.amber), R.px(x, podY, x & 1 ? C.amber : C.warm);
    for (let x = tx - Math.round(TW * 3 * S); x <= tx + Math.round(TW * 3 * S); x++) R.px(x, podY + 4, x & 1 ? C.cool : C.cyan);
    const skyY = G - Math.round(89 * S);
    R.rect(tx - Math.round(TW * 1.6 * S), skyY - 1, tx + Math.round(TW * 1.6 * S) + 1, skyY + 2, C.mid);
    R.rect(tx - Math.round(TW * 1.6 * S), skyY, tx + Math.round(TW * 1.6 * S) + 1, skyY + 1, C.white);
    // Gardiner deck and the rail corridor
    const gy = G - Math.max(2, Math.round(2.6 * S));
    for (let x = 0; x < BW; x++) { R.px(x, gy, C.road); R.px(x, gy + 1, C.near); if (x % 6 === 0) R.rect(x, gy + 2, x + 1, G, C.near); }
    // lake with reflections
    for (let y = G; y < H; y++) {
      const t = (y - G) / (H - G);
      for (let x = 0; x < BW; x++) R.u[y * BW + x] = dither(x, y, 1 - t) ? C.water1 : C.water0;
      const src = G - 1 - Math.floor((y - G) * 1.6);
      if (src < 0) continue;
      for (let x = 0; x < BW; x++) {
        if (hash(x, y) > 0.55 - t * 0.4) continue;
        const c = R.get(x + Math.round(Math.sin(y * 0.9 + x * 0.05) * 1.5), src);
        const l = (c & 255) + ((c >> 8) & 255) + ((c >> 16) & 255);
        if (l > 300) R.u[y * BW + x] = mix(c, C.water0, 0.45 + 0.4 * t);
      }
      if ((y - G) % 3 === 2) for (let x = 0; x < BW; x++) if (hash(x * 3.1, y) < 0.04) R.u[y * BW + x] = C.water2;
    }
    // the island tree line in front
    const base = H - Math.max(6, Math.round((H - G) * 0.22));
    for (let x = 0; x < BW; x++) {
      const th = Math.round(3 + 3 * Math.sin(x * 0.11) + 2 * Math.sin(x * 0.37 + 1) + hash(x) * 2);
      R.rect(x, base - th, x + 1, base, C.tree);
      R.rect(x, base, x + 1, H, C.isle);
      if (x % 23 === 5) R.px(x, base - 1, C.amber);
    }
    this.sky = { cv: R.canvas(), S, G, BW, gy, tower, tx, twinkles, base };
  }

  drawSky(dt) {
    const g = this.g, W = this.W, H = this.H, k = this.time;
    const { cv, S, G, BW, gy, tower, twinkles } = this.sky;
    // pan along the skyline with the page
    const N = STOPS_X.length - 1, i = Math.min(N - 1, Math.floor(this.t)), f = this.t - i, ff = f * f * (3 - 2 * f);
    const cx = STOPS_X[i] + (STOPS_X[i + 1] - STOPS_X[i]) * ff;
    const off = Math.round(clamp((cx - X0) * S - W / 2, 0, BW - W));
    this.skyCentre = cx;
    g.drawImage(cv, -off, 0);
    const P = (wx) => Math.round((wx - X0) * S) - off;
    // moon, fixed in the sky
    const mx = Math.round(W * 0.84), my = Math.round(H * 0.13), mr = Math.max(4, Math.round(H * 0.035));
    g.fillStyle = hex(rgb(250, 244, 220));
    for (let y = -mr; y <= mr; y++) { const hw = Math.round(Math.sqrt(mr * mr - y * y)); g.fillRect(mx - hw, my + y, hw * 2 + 1, 1); }
    // window lights switching on and off
    for (let n = 0; n < twinkles.length; n += 4) {
      const x = twinkles[n] - off;
      if (x < 0 || x >= W) continue;
      const on = hash(n, Math.floor(k / 2.5 + n * 0.37)) > 0.28;
      g.fillStyle = hex(on ? twinkles[n + 2] : twinkles[n + 3]);
      g.fillRect(x, twinkles[n + 1], 1, 1);
    }
    // the CN Tower's LED colours drift slowly
    const hue = (k * 12) % 360;
    for (const [y, a, b, hh] of tower) {
      if (Math.abs(hh - 68) < 4 || Math.abs(hh - 89) < 1.6) continue;
      const hh2 = (hue + hh * 1.4) % 360;
      g.fillStyle = `hsl(${hh2.toFixed(0)} 95% ${hh > 89 ? 70 : 62}%)`;
      g.fillRect(a - off, y, b - a, 1);
      g.fillStyle = `hsl(${hh2.toFixed(0)} 70% 38%)`;
      g.fillRect(a - off, y, Math.max(1, Math.floor((b - a) / 2)), 1);
    }
    g.fillStyle = hex(C.red);
    if (Math.floor(k * 1.5) % 2 === 0) g.fillRect(P(0), tower[0][0] - 1, 1, 1);
    // traffic: eastbound cars show headlights, westbound ones taillights; the Gardiner on its deck, Lake Shore below
    const roads = [[gy - 1, 70, 12], [G - 1, 34, 6]];
    for (const [ry, count, base] of roads) {
      for (let n = 0; n < count; n++) {
        const dir = n % 2 ? 1 : -1, speed = base + hash(n, ry) * base * 0.5;
        const wx = X0 + ((((hash(n, 2 + ry) * (X1 - X0) + dir * k * speed) % (X1 - X0)) + (X1 - X0)) % (X1 - X0));
        const x = P(wx);
        if (x < -3 || x > W + 3) continue;
        g.fillStyle = hex([rgb(60, 62, 84), rgb(110, 40, 50), rgb(46, 64, 120), rgb(150, 120, 40)][n % 4]);
        g.fillRect(x, ry, 3, 1);
        g.fillStyle = dir > 0 ? "#fff4d6" : "#ff3048";
        g.fillRect(dir > 0 ? x + 2 : x, ry, 1, 1);
        if (dir > 0) { g.fillStyle = "rgba(255, 236, 180, 0.3)"; g.fillRect(x + 3, ry, 2, 1); }
      }
    }
    // GO trains in and out of Union
    for (let n = 0; n < 2; n++) {
      const span = 520, wx = -150 + ((((n * 260 + k * (n ? -11 : 13)) % span) + span) % span);
      const len = Math.round(47 * S), x = P(wx);
      if (x > W || x + len < 0) continue;
      g.fillStyle = hex(C.goW); g.fillRect(x, G - 4, len, 3);
      g.fillStyle = hex(C.go); g.fillRect(x, G - 2, len, 1);
      g.fillStyle = hex(C.warm);
      for (let q = 1; q < len; q += 2) g.fillRect(x + q, G - 3, 1, 1);
      g.fillStyle = hex(C.near);
      for (let q = Math.round(5.2 * S); q < len; q += Math.round(5.2 * S)) g.fillRect(x + q, G - 4, 1, 3);
      g.fillStyle = hex(rgb(255, 240, 200)); g.fillRect(n ? x - 1 : x + len, G - 3, 1, 1);
    }
    // a ferry crossing to the islands, and a plane now and then
    const fy = G + Math.round((H - G) * 0.42), fx = P(120 + Math.sin(k * 0.05) * 90);
    g.fillStyle = hex(C.goW); g.fillRect(fx, fy, Math.round(10 * S), 2);
    g.fillStyle = hex(C.go); g.fillRect(fx + 1, fy + 2, Math.round(10 * S) - 2, 1);
    g.fillStyle = hex(C.warm); g.fillRect(fx + 3, fy - 2, Math.round(4 * S), 2);
    const pt = (k % 46) / 46;
    if (pt < 0.6) {
      const px = Math.round(W * (1.05 - pt * 1.9)), py = Math.round(H * (0.32 - pt * 0.25));
      g.fillStyle = hex(C.white); g.fillRect(px, py, 6, 1); g.fillRect(px + 2, py - 1, 2, 1);
      if (Math.floor(k * 2) % 2) { g.fillStyle = hex(C.red); g.fillRect(px + 6, py, 1, 1); }
    }
  }

  // ---------- the top-down map ----------
  buildMap() {
    const R = new Raster(MW, MH, C.ground);
    const P = (x, z) => [x - MX0, z - MZ0];
    for (let y = 0; y < MH; y++) {
      const z = MZ0 + y;
      for (let x = 0; x < MW; x++) {
        const wx = MX0 + x, sz = shoreAt(wx);
        if (z > sz) R.u[y * MW + x] = (x + y * 3) % 7 === 0 ? C.mwater1 : C.mwater0;
        else if (z > sz - 1) R.u[y * MW + x] = C.shore;
      }
    }
    for (const [ix, iz, rx, rz] of ISLANDS) {
      for (let y = Math.floor(iz - rz); y <= iz + rz; y++) {
        const hw = rx * Math.sqrt(Math.max(0, 1 - ((y - iz) / rz) ** 2));
        const [a, py] = P(ix - hw, y), [b] = P(ix + hw, y);
        R.rect(Math.round(a), py, Math.round(b), py + 1, C.misle);
      }
    }
    const WID = [5, 4, 3, 2, 2];
    for (const t of [4, 3, 2, 1]) for (const r of this.roads) {
      if (r.type !== t) continue;
      const q = r.pts, col = t >= 3 ? C.mroad : t === 2 ? C.mroad1 : C.major;
      for (let k = 2; k < q.length; k += 2) { const [x0, y0] = P(q[k - 2], q[k - 1]), [x1, y1] = P(q[k], q[k + 1]); R.line(x0, y0, x1, y1, col, WID[t]); }
    }
    for (const r of this.roads) {
      if (r.type !== 1) continue;
      const q = r.pts;
      for (let k = 2; k < q.length; k += 2) {
        const [x0, y0] = P(q[k - 2], q[k - 1]), [x1, y1] = P(q[k], q[k + 1]), n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
        for (let s = 0; s < n; s += 4) R.px(Math.round(x0 + ((x1 - x0) * s) / n), Math.round(y0 + ((y1 - y0) * s) / n), C.dash);
      }
    }
    for (const q of this.rails) for (let k = 2; k < q.length; k += 2) { const [x0, y0] = P(q[k - 2], q[k - 1]), [x1, y1] = P(q[k], q[k + 1]); R.line(x0, y0, x1, y1, C.rail, 1); }
    for (const r of this.roads) {
      if (r.type !== 0) continue;
      const q = r.pts;
      for (let k = 2; k < q.length; k += 2) { const [x0, y0] = P(q[k - 2], q[k - 1]), [x1, y1] = P(q[k], q[k + 1]); R.line(x0, y0, x1, y1, C.gardiner, 4); }
    }
    // remember the streets before buildings go on, so cars can hide behind anything drawn over them
    const pre = R.u.slice();
    // buildings, north first so southern roofs overlap them; walls swept up to the lifted roof
    const list = this.blds.filter((b) => b.top >= 0.6).map((b) => {
      let zmax = -Infinity;
      for (let k = 1; k < b.pts.length; k += 2) zmax = Math.max(zmax, b.pts[k]);
      return { b, zmax };
    }).sort((a, c) => a.zmax - c.zmax);
    for (const { b } of list) {
      const q = b.pts, base = new Float32Array(q.length);
      for (let k = 0; k < q.length; k += 2) { base[k] = q[k] - MX0; base[k + 1] = q[k + 1] - MZ0; }
      const lift = b.top * LIFT, steps = Math.max(1, Math.ceil(lift)), roof = new Float32Array(q.length);
      for (let s = 0; s < steps; s++) {
        const d = (lift * s) / steps;
        for (let k = 0; k < q.length; k += 2) { roof[k] = base[k]; roof[k + 1] = base[k + 1] - d; }
        R.poly(roof, C.wall);
      }
      if (lift >= 2) {
        let x0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let k = 0; k < q.length; k += 2) { x0 = Math.min(x0, base[k]); x1 = Math.max(x1, base[k]); y1 = Math.max(y1, base[k + 1]); }
        for (let x = Math.ceil(x0) + 1; x < x1; x++) for (let y = Math.round(y1 - lift) + 1; y < y1; y += 2) if (hash(x, y) < 0.28) R.px(x, y, hash(y, x) < 0.75 ? C.warm : C.blue);
      }
      for (let k = 0; k < q.length; k += 2) { roof[k] = base[k]; roof[k + 1] = base[k + 1] - lift; }
      const lk = look(b);
      const rc = lk ? C[lk] : b.style === 4 ? C.roof : b.top < 10 ? C.roof : b.top < 30 ? C.roof2 : C.roofT;
      R.poly(roof, rc);
      if (b.top > 34 && !lk && hash(q[0], q[1]) < 0.4) {
        const c = [C.pink, C.cyan, C.amber][Math.floor(hash(q[1], q[0]) * 3)];
        for (let k = 0, n = q.length / 2; k < n; k++) { const j = (k + 1) % n; R.line(roof[k * 2], roof[k * 2 + 1], roof[j * 2], roof[j * 2 + 1], c, 1); }
      }
    }
    // Rogers Centre and the CN Tower
    const [dx, dz] = P(-38.1, 6.7), rr = 23, dl = 17 * LIFT;
    for (let y = -rr; y <= rr; y++) { const hw = Math.round(Math.sqrt(rr * rr - y * y)); R.rect(dx - hw, dz - dl + y, dx + hw + 1, dz - dl + y + 1, rgb(60, 60, 90)); R.px(dx - hw, dz - dl + y, C.white); R.px(dx + hw, dz - dl + y, C.white); }
    const [tx, tz] = P(0, 0), L = Math.round(110 * LIFT);
    R.rect(tx - 1, tz - L, tx + 1, tz, C.pink);
    R.rect(tx - 4, tz - Math.round(68 * LIFT) - 2, tx + 5, tz - Math.round(68 * LIFT) + 2, rgb(40, 36, 70));
    R.rect(tx - 4, tz - Math.round(68 * LIFT), tx + 5, tz - Math.round(68 * LIFT) + 1, C.amber);
    R.px(tx, tz - L - 1, C.red);
    this.cover = new Uint8Array(MW * MH);
    for (let k = 0; k < this.cover.length; k++) if (R.u[k] !== pre[k]) this.cover[k] = 1;
    this.map = R.canvas();
  }

  mapTransform() {
    const z = this.view.zoom, W = this.W, H = this.H;
    // snap the centre to whole map pixels so the scaled pixels stay crisp
    const ox = Math.round((this.view.x - MX0) * z - W / 2), oy = Math.round((this.view.z - MZ0) * z - H / 2);
    return { z, ox, oy };
  }

  drawMap() {
    const g = this.g, { z, ox, oy } = this.mapTransform();
    g.fillStyle = hex(C.mwater0);
    g.fillRect(0, 0, this.W, this.H);
    g.drawImage(this.map, -ox, -oy, MW * z, MH * z);
    const S = (x, y) => [Math.round((x - MX0) * z - ox), Math.round((y - MZ0) * z - oy)];
    this.drawTraffic(g, z, ox, oy);
    // a streetcar running along King
    const k = this.time, span = 700, sxw = -260 + (((k * 5) % span) + span) % span;
    const [sx, sy] = S(sxw, -98.4);
    g.fillStyle = hex(rgb(214, 44, 44)); g.fillRect(sx, sy - Math.ceil(z / 2), Math.max(3, 6 * z), Math.max(2, Math.ceil(z * 1.2)));
    // street names once zoomed in
    if (z >= 2) {
      g.font = "8px Silkscreen, monospace";
      g.textBaseline = "middle";
      g.textAlign = "center";
      for (const [name, x, y, ddx, ddz] of STREET_LABELS) {
        const [px, py] = S(x, y);
        if (px < -40 || py < -10 || px > this.W + 40 || py > this.H + 10) continue;
        g.save();
        g.translate(px, py);
        if (Math.abs(ddz) > Math.abs(ddx)) g.rotate(-Math.PI / 2);
        g.fillStyle = "rgba(8, 9, 26, 0.8)";
        const w = Math.ceil(g.measureText(name).width) + 4;
        g.fillRect(-Math.ceil(w / 2), -5, w, 10);
        g.fillStyle = "#e8e6fa";
        g.fillText(name, 0, 0);
        g.restore();
      }
    }
  }

  // ---------- traffic on the 2D map ----------
  // The roads arrive split at intersections, so their end points make a street network. Cars keep to the right,
  // turn at junctions (mostly going straight), queue behind each other and stop at lights on the bigger crossings.
  buildTraffic() {
    const edges = [], nodes = [], grid = new Map();
    const nodeAt = (x, z) => {
      const gx = Math.round(x), gz = Math.round(z);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const n of grid.get(`${gx + a},${gz + b}`) || []) if (Math.hypot(nodes[n].x - x, nodes[n].z - z) < 1.1) return n;
      nodes.push({ x, z, out: [], signal: false, off: 0 });
      const k = `${gx},${gz}`;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(nodes.length - 1);
      return nodes.length - 1;
    };
    for (const r of this.roads) {
      if (r.type > 3 || r.pts.length < 4) continue;
      const q = r.pts, cum = [0];
      for (let k = 2; k < q.length; k += 2) cum.push(cum[cum.length - 1] + Math.hypot(q[k] - q[k - 2], q[k + 1] - q[k - 1]));
      const len = cum[cum.length - 1];
      if (len < 1) continue;
      const e = { type: r.type, pts: q, cum, len, a: nodeAt(q[0], q[1]), b: nodeAt(q[q.length - 2], q[q.length - 1]) };
      edges.push(e);
      nodes[e.a].out.push(edges.length - 1);
      nodes[e.b].out.push(edges.length - 1);
    }
    // lights where three or more city streets meet (none on the Gardiner)
    nodes.forEach((n, i) => {
      n.signal = n.out.length >= 3 && n.out.every((k) => edges[k].type !== 0) && n.out.some((k) => edges[k].type <= 2);
      n.off = hash(i, 7) * 16;
    });
    const PALETTE = [rgb(236, 236, 244), rgb(200, 40, 48), rgb(40, 70, 170), rgb(250, 200, 40), rgb(34, 34, 44), rgb(150, 154, 170), rgb(20, 110, 90), rgb(120, 30, 120)];
    const cars = [];
    const rnd = (() => { let sd = 9127; return () => (sd = (sd * 16807) % 2147483647) / 2147483647; })();
    edges.forEach((e, i) => {
      const per = e.type === 0 ? 14 : e.type === 1 ? 30 : e.type === 2 ? 46 : 70;
      let n = e.len / per;
      n = Math.floor(n) + (rnd() < n % 1 ? 1 : 0);
      for (let k = 0; k < n; k++) {
        cars.push({ e: i, dir: rnd() < 0.5 ? 0 : 1, s: rnd() * e.len, v: 0, max: (e.type === 0 ? 13 : e.type === 1 ? 7 : 6) * (0.85 + rnd() * 0.3), lane: e.type === 0 ? (rnd() < 0.5 ? 0.9 : 1.9) : e.type === 1 ? 1.1 : 0.8, col: PALETTE[Math.floor(rnd() * PALETTE.length)] });
      }
    });
    this.traffic = { edges, nodes, cars };
  }

  // light state for a car reaching node n along axis ax (0: east-west, 1: north-south): 2 green, 1 amber, 0 red
  light(n, ax) {
    const t = (this.time + n.off) % 16;
    const ph = ax === 0 ? t : (t + 8) % 16;
    return ph < 6.5 ? 2 : ph < 8 ? 1 : 0;
  }

  // where a car is: point on the edge measured along its direction of travel, its heading, and its lane
  carPose(c) {
    const e = this.traffic.edges[c.e], q = e.pts, cum = e.cum;
    const d = c.dir === 0 ? c.s : e.len - c.s;
    let k = 1;
    while (k < cum.length - 1 && cum[k] < d) k++;
    const u = (d - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1]);
    const x0 = q[(k - 1) * 2], z0 = q[(k - 1) * 2 + 1], x1 = q[k * 2], z1 = q[k * 2 + 1];
    let dx = x1 - x0, dz = z1 - z0;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    if (c.dir === 1) { dx = -dx; dz = -dz; }
    // drive on the right: right of heading (dx, dz) is (-dz, dx) with x east and z south
    return { x: x0 + (x1 - x0) * u - dz * c.lane, z: z0 + (z1 - z0) * u + dx * c.lane, dx, dz };
  }

  updateTraffic(dt) {
    const T = this.traffic;
    if (!T) return;
    const { edges, nodes, cars } = T, lanes = new Map();
    for (const c of cars) {
      const k = c.e * 4 + c.dir * 2 + (c.lane > 1.5 ? 1 : 0);
      if (!lanes.has(k)) lanes.set(k, []);
      lanes.get(k).push(c);
    }
    for (const list of lanes.values()) {
      list.sort((a, b) => b.s - a.s);
      for (let i = 0; i < list.length; i++) {
        const c = list[i], e = edges[c.e], end = nodes[c.dir === 0 ? e.b : e.a];
        let limit = Infinity;
        const lead = list[i - 1];
        if (lead && lead.e === c.e && lead.dir === c.dir) limit = lead.s - 4; // (a leader that just turned off no longer blocks)
        if (end.signal) {
          const q = e.pts, n = q.length;
          const ax = c.dir === 0 ? Math.abs(q[n - 2] - q[n - 4]) >= Math.abs(q[n - 1] - q[n - 3]) : Math.abs(q[2] - q[0]) >= Math.abs(q[3] - q[1]);
          const st = this.light(end, ax ? 0 : 1), line = e.len - 3;
          if (st === 0 && c.s < line + 0.2) limit = Math.min(limit, line);
          if (st === 1 && c.s < line - 2) limit = Math.min(limit, line);
        }
        // ease toward the speed limit, braking smoothly for whatever is ahead
        const room = limit - c.s;
        const want = Math.min(c.max, room === Infinity ? c.max : Math.sqrt(Math.max(0, 2 * 14 * room)));
        c.v += Math.max(-30 * dt, Math.min(9 * dt, want - c.v));
        c.s = Math.min(c.s + Math.max(0, c.v) * dt, limit === Infinity ? Infinity : Math.max(c.s, limit));
        if (c.s >= e.len) this.turn(c, end, edges, nodes);
      }
    }
  }

  // pick the next street at a junction: prefer carrying straight on, never a U-turn unless it's a dead end
  turn(c, node, edges) {
    const e = edges[c.e], q = e.pts, n = q.length;
    const hx = c.dir === 0 ? q[n - 2] - q[n - 4] : q[0] - q[2], hz = c.dir === 0 ? q[n - 1] - q[n - 3] : q[1] - q[3];
    const hl = Math.hypot(hx, hz) || 1;
    let best = -1, bestW = -Infinity;
    for (const k of node.out) {
      if (k === c.e) continue;
      const f = edges[k], p = f.pts, m = p.length, fwd = Math.hypot(p[0] - node.x, p[1] - node.z) < Math.hypot(p[m - 2] - node.x, p[m - 1] - node.z);
      const ox = fwd ? p[2] - p[0] : p[m - 4] - p[m - 2], oz = fwd ? p[3] - p[1] : p[m - 3] - p[m - 1];
      const dot = (hx * ox + hz * oz) / (hl * (Math.hypot(ox, oz) || 1));
      if ((e.type === 0) !== (f.type === 0) && dot < 0.5) continue; // the Gardiner only joins by its ramps
      const w = dot * 1.4 + hash(c.s * 13.1 + k, this.time) * 1.6 + (f.type <= e.type ? 0.3 : 0);
      if (w > bestW) { bestW = w; best = k; }
    }
    const over = c.s - e.len;
    if (best < 0) { c.dir = 1 - c.dir; c.s = Math.min(over, e.len); c.v *= 0.3; return; }
    const f = edges[best], p = f.pts, m = p.length;
    c.e = best;
    c.dir = Math.hypot(p[0] - node.x, p[1] - node.z) < Math.hypot(p[m - 2] - node.x, p[m - 1] - node.z) ? 0 : 1;
    c.s = Math.min(over, f.len);
    if (f.type === 0) { if (c.lane < 0.85) c.lane = 0.9; c.max = Math.max(c.max, 11); }
    else { c.lane = f.type === 1 ? 1.1 : 0.8; c.max = Math.min(c.max, 7.5); }
  }

  drawTraffic(g, z, ox, oy) {
    const T = this.traffic;
    if (!T) return;
    const W = this.W, H = this.H, cover = this.cover;
    const cell = (mx, my, col) => {
      if (mx < 0 || my < 0 || mx >= MW || my >= MH || (cover && cover[my * MW + mx])) return;
      const sx = mx * z - ox, sy = my * z - oy;
      if (sx < -z || sy < -z || sx > W || sy > H) return;
      g.fillStyle = col;
      g.fillRect(sx, sy, z, z);
    };
    const glow = ["rgba(255, 236, 180, 0.34)", "rgba(255, 236, 180, 0.16)"];
    for (const c of T.cars) {
      const p = this.carPose(c);
      const mx = p.x - MX0, my = p.z - MZ0;
      if (mx * z - ox < -20 || my * z - oy < -20 || mx * z - ox > W + 20 || my * z - oy > H + 20) continue;
      // headlights throw a little light ahead
      for (let k = 0; k < 2; k++) cell(Math.round(mx + p.dx * (2.6 + k)), Math.round(my + p.dz * (2.6 + k)), glow[k]);
      cell(Math.round(mx - p.dx * 1.5), Math.round(my - p.dz * 1.5), c.v < 1 ? "#ff3048" : "#c0283a");
      cell(Math.round(mx - p.dx * 0.5), Math.round(my - p.dz * 0.5), hex(c.col));
      cell(Math.round(mx + p.dx * 0.5), Math.round(my + p.dz * 0.5), hex(c.col));
      cell(Math.round(mx + p.dx * 1.5), Math.round(my + p.dz * 1.5), "#fff4d6");
    }
    // the lights themselves, once you're close enough to see them
    if (z >= 2) {
      const COL = ["#ff3c3c", "#ffc83c", "#3cff7a"];
      for (const n of T.nodes) {
        if (!n.signal) continue;
        const mx = Math.round(n.x - MX0), my = Math.round(n.z - MZ0);
        if (mx * z - ox < -8 || my * z - oy < -8 || mx * z - ox > W + 8 || my * z - oy > H + 8) continue;
        cell(mx + 3, my - 3, COL[this.light(n, 0)]);
        cell(mx - 3, my + 3, COL[this.light(n, 1)]);
      }
    }
  }

  // ---------- frame loop ----------
  tick(now) {
    if (!this.active) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.now = now / 1000;
    if (!this.reduced) this.time += dt;
    if (!this.ready) return;
    if (!this.sky) this.buildSky();
    this.t += (this.target - this.t) * (1 - Math.exp(-dt * 3));
    if (this.mode === "scroll") this.drawSky(dt);
    else {
      this.updateExplore(dt);
      if (!this.reduced) this.updateTraffic(dt);
      if (!this.map) this.buildMap();
      this.drawMap();
      this.updatePins();
    }
    if (this.mini && this.frame++ % 2 === 0) this.drawMinimap();
  }

  // ---------- explore ----------
  setExplore(on) {
    if (on === (this.mode === "explore")) return;
    this.mode = on ? "explore" : "scroll";
    this.keys.clear();
    if (on) {
      if (this.ready && !this.map) this.buildMap();
      this.view = { x: 88, z: -58, zoom: this.fitZoom() };
      window.addEventListener("keydown", this.onKey);
      window.addEventListener("keyup", this.onKey);
    } else {
      this.stopTour();
      this.fly = null;
      this.hidePins();
      window.removeEventListener("keydown", this.onKey);
      window.removeEventListener("keyup", this.onKey);
    }
    this.emitInfo(true);
  }
  fitZoom() { return this.W < 300 ? 1 : 1; }
  zoomSteps() { return [1, 2, 3, 4]; }

  startFly(x, z, zoom, dur = 1.2, then) {
    this.fly = { x0: this.view.x, z0: this.view.z, s0: this.view.zoom, x, z, zoom, start: this.now, dur: this.reduced ? 0.001 : dur, then };
    this.emitInfo(true);
  }
  updateExplore(dt) {
    const v = this.view, f = this.fly;
    if (f) {
      const u = Math.min(1, (this.now - f.start) / f.dur), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      v.x = f.x0 + (f.x - f.x0) * e;
      v.z = f.z0 + (f.z - f.z0) * e;
      v.zoom = u < 1 ? f.s0 + (f.zoom - f.s0) * e : f.zoom;
      if (u >= 1) { this.fly = null; f.then?.(); this.emitInfo(true); }
    }
    if (this.keys.size) {
      const has = (...n) => (n.some((k) => this.keys.has(k)) ? 1 : 0), sp = (140 / v.zoom) * dt;
      v.x += (has("d", "arrowright") - has("a", "arrowleft")) * sp;
      v.z += (has("s", "arrowdown") - has("w", "arrowup")) * sp;
      this.fly = null;
      this.stopTour();
    }
    v.x = clamp(v.x, MX0 + 40, MX0 + MW - 40);
    v.z = clamp(v.z, MZ0 + 40, MZ0 + MH - 40);
    if (this.tour && this.tour.dwell && this.now - this.tour.dwell > TOUR_DWELL) this.nextStop();
    if (this.now - (this.infoAt || 0) > 0.25) this.emitInfo();
  }
  overview() { if (this.mode === "explore") { this.stopTour(); this.startFly(88, -58, this.fitZoom(), 1.1); } }
  flyTo(id, then) {
    const p = this.places.find((q) => q.id === id);
    if (!p || this.mode !== "explore") return;
    if (!then) this.stopTour();
    this.startFly(p.at[0], p.at[1] - p.h * LIFT, 3, then ? 1.8 : 1.2, then);
  }
  flyToPoint(x, z) { if (this.mode === "explore") { this.stopTour(); this.startFly(x, z, this.view.zoom, 0.8); } }
  select(id) {
    this.flyTo(id);
    window.dispatchEvent(new CustomEvent("city:select", { detail: id }));
  }
  highlight(id) {
    this.picked = id;
    for (const p of this.places) p.node?.classList.toggle("sel", p.id === id);
  }
  zoomBy(f) {
    if (this.mode !== "explore") return;
    const steps = this.zoomSteps(), i = steps.indexOf(Math.round(this.view.zoom));
    const j = clamp((i < 0 ? 0 : i) + (f < 1 ? 1 : -1), 0, steps.length - 1);
    this.stopTour();
    this.startFly(this.view.x, this.view.z, steps[j], 0.35);
  }
  faceNorth() {}
  ride() {}
  startTour(ids) {
    if (this.mode !== "explore" || !ids?.length) return;
    this.stopTour();
    this.tour = { ids, i: -1, dwell: 0 };
    this.nextStop();
  }
  nextStop() {
    const T = this.tour;
    if (!T) return;
    T.i++;
    T.dwell = 0;
    if (T.i >= T.ids.length) { this.tour = null; this.overview(); return; }
    this.flyTo(T.ids[T.i], () => { if (this.tour === T) T.dwell = this.now; });
    this.emitInfo(true);
  }
  stopTour() {
    if (!this.tour) return;
    this.tour = null;
    this.emitInfo(true);
  }
  emitInfo(force = false) {
    if (!this.onInfo) return;
    this.infoAt = this.now;
    const { x, z } = this.view;
    let district = z > shoreAt(x) + 4 ? (onIsland(x, z) ? "Toronto Islands" : "Lake Ontario") : "Downtown Toronto", best = 60;
    // pins sit on the lifted roofs, so measure to where each pin is drawn
    for (const p of this.places) { const d = Math.hypot(p.at[0] - x, p.at[1] - p.h * LIFT - z); if (d < best) { best = d; district = p.name; } }
    const info = { district, alt: Math.round(1800 / this.view.zoom / 10) * 10, riding: false, flying: !!this.fly, tour: this.tour ? this.tour.i : -1 };
    const o = this.info;
    if (force || info.district !== o.district || info.alt !== o.alt || info.flying !== o.flying || info.tour !== o.tour) { this.info = info; this.onInfo(info); }
  }

  // ---------- pins ----------
  buildLabels(root) {
    for (const p of this.places) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "place";
      el.tabIndex = -1;
      el.innerHTML = `<span class="place-pin"><span class="place-name"></span>${p.note ? '<span class="place-note"></span>' : ""}</span>`;
      el.querySelector(".place-name").textContent = p.name;
      if (p.note) el.querySelector(".place-note").textContent = p.note;
      el.addEventListener("click", () => this.select(p.id));
      root.appendChild(el);
      p.node = el;
    }
  }
  hidePins() { for (const p of this.places) if (p.node) { p.shown = false; p.node.classList.remove("on"); p.node.style.opacity = "0"; } }
  updatePins() {
    const { z, ox, oy } = this.mapTransform(), ps = this.ps, w = this.W * ps, h = this.H * ps, placed = [];
    if (!(this.now - this.avoidAt < 0.5)) {
      this.avoidAt = this.now;
      this.avoid = [...document.querySelectorAll(".explore.on > .explore-places, .explore.on > .place-card, .explore.on > .tour-caption, .explore.on > .explore-tools, .explore.on > .explore-looks")].map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
    }
    const order = this.places.slice().sort((a, b) => (b.id === this.picked) - (a.id === this.picked) || b.h - a.h);
    for (const p of order) {
      const x = ((p.at[0] - MX0) * z - ox) * ps, y = ((p.at[1] - p.h * LIFT - MZ0) * z - oy) * ps;
      let show = !this.fly && x > 40 && x < w - 40 && y > 150 && y < h - 20 && (z >= 2 || !p.far);
      const pw = p.node.firstChild.offsetWidth || 120;
      if (show) for (const r of this.avoid) if (x > r.left - pw / 2 && x < r.right + pw / 2 && y > r.top && y < r.bottom + 46) { show = false; break; }
      if (show) for (const q of placed) if (Math.abs(q.x - x) < (q.w + pw) / 2 + 6 && Math.abs(q.y - y) < 34) { show = false; break; }
      if (show) { placed.push({ x, y, w: pw }); p.node.style.transform = `translate3d(${x.toFixed(0)}px, ${y.toFixed(0)}px, 0)`; p.node.style.opacity = "1"; }
      if (show !== p.shown) { p.shown = show; p.node.classList.toggle("on", show); if (!show) p.node.style.opacity = "0"; }
    }
  }

  // ---------- input: drag to pan, wheel or pinch to zoom ----------
  bindInput() {
    const c = this.canvas, pts = new Map();
    let pinch = 0;
    c.addEventListener("pointerdown", (e) => {
      if (this.mode !== "explore") return;
      c.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      this.fly = null;
      this.stopTour();
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    });
    c.addEventListener("pointermove", (e) => {
      if (this.mode !== "explore" || !pts.has(e.pointerId)) return;
      const [px, py] = pts.get(e.pointerId);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) {
        const k = this.ps * this.view.zoom;
        this.view.x -= (e.clientX - px) / k;
        this.view.z -= (e.clientY - py) / k;
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch && Math.abs(d / pinch - 1) > 0.35) { this.zoomBy(d > pinch ? 0.6 : 1.65); pinch = d; }
      }
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; };
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    c.addEventListener("wheel", (e) => {
      if (this.mode !== "explore") return;
      e.preventDefault();
      const now = performance.now();
      if (now - (this.wheelAt || 0) < 220) return; // one zoom step per flick
      this.wheelAt = now;
      this.zoomBy(e.deltaY < 0 ? 0.6 : 1.65);
    }, { passive: false });
  }
  onKey(e) {
    const key = e.key.toLowerCase();
    if (!["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "+", "=", "-", "_"].includes(key)) return;
    if (e.type === "keyup") { this.keys.delete(key); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || e.target?.closest?.("input, textarea, select, [contenteditable]")) return;
    e.preventDefault();
    if (key === "+" || key === "=") return this.zoomBy(0.6);
    if (key === "-" || key === "_") return this.zoomBy(1.65);
    this.keys.add(key);
  }

  // ---------- minimap: around the skyline while scrolling, the whole map while exploring ----------
  drawMinimap() {
    const c = this.mini, g = c.getContext("2d"), S = c.width;
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, S, S);
    if (!this.map) { if (this.ready && this.blds) this.buildMap(); else return; }
    if (this.mode === "explore") {
      const sc = S / 520, cx = 90, cz = -100;
      const sx = (x) => (x - cx) * sc + S / 2, sy = (z) => (z - cz) * sc + S / 2;
      g.drawImage(this.map, sx(MX0), sy(MZ0), MW * sc, MH * sc);
      const { z } = this.mapTransform(), vw = this.W / z, vh = this.H / z;
      g.strokeStyle = "#ff4f9a"; g.lineWidth = 1;
      g.strokeRect(Math.round(sx(this.view.x - vw / 2)) + 0.5, Math.round(sy(this.view.z - vh / 2)) + 0.5, Math.round(vw * sc), Math.round(vh * sc));
      this.miniView = { sx, sy, sc, cx, cz };
    } else {
      const sc = S / 200, cx = this.skyCentre ?? 40, cz = -30;
      g.drawImage(this.map, (MX0 - cx) * sc + S / 2, (MZ0 - cz) * sc + S / 2, MW * sc, MH * sc);
      g.fillStyle = "#ff4f9a";
      g.fillRect(Math.round(S / 2) - 1, Math.round(S / 2) - 1, 3, 3);
      this.miniView = null;
    }
  }
  pickMinimap(clientX, clientY) {
    const m = this.miniView;
    if (!m || !this.mini) return;
    const r = this.mini.getBoundingClientRect(), S = this.mini.width;
    const px = ((clientX - r.left) / r.width) * S, py = ((clientY - r.top) / r.height) * S;
    this.flyToPoint((px - S / 2) / m.sc + m.cx, (py - S / 2) / m.sc + m.cz);
  }

  // ---------- photo mode ----------
  capture(lines = []) {
    const ps = this.ps, out = document.createElement("canvas");
    out.width = this.W * ps; out.height = this.H * ps;
    const g = out.getContext("2d");
    g.imageSmoothingEnabled = false;
    if (this.filter) g.filter = this.filter;
    g.drawImage(this.canvas, 0, 0, out.width, out.height);
    g.filter = "none";
    const u = Math.max(out.width, out.height) / 1440, x = Math.round(28 * u);
    let y = out.height - Math.round(26 * u);
    g.fillStyle = "#f4f2ff";
    lines.slice().reverse().forEach((line, k) => {
      const big = k === lines.length - 1;
      g.font = big ? `700 ${Math.round(32 * u)}px "Pixelify Sans Variable", monospace` : `400 ${Math.round(14 * u)}px Silkscreen, monospace`;
      g.fillText(line, x, y);
      y -= Math.round((big ? 40 : 24) * u);
    });
    return out.toDataURL("image/png");
  }

  dispose() {
    this.active = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onKey);
    this.labelsRoot?.replaceChildren();
  }
}
