/* CN Tower light shows. The tower's LEDs (TOWER_FRAG in shaders.js) normally run a slow two-colour wave in the
   current look's colours; this sequencer slips in a show every so often and holds it a while: a rainbow climbing
   the shaft, a red-and-white Canada moment, and white pulses chasing up to the SkyPod. Each new pattern rises
   up the tower over a few seconds. The lake's reflection of the tower follows along. With reduced motion the
   clock is frozen, so the tower simply keeps its everyday colours. */

// [pattern, seconds]: 0 everyday wave, 1 rainbow, 2 red and white, 3 chasing pulses
const SEQ = [[0, 42], [1, 20], [0, 34], [3, 18], [0, 38], [2, 20]];
const RISE = 3.5;
const TOTAL = SEQ.reduce((a, s) => a + s[1], 0);
const START = 26; // so the first show comes about a quarter of a minute after the page opens

export const towerShow = {
  id: "cn-tower-show",
  build(kit) {
    this.tmp = new kit.THREE.Color();
    return null;
  },
  update(t, dt, city) {
    const u = city.towerShow;
    if (!u) return;
    let tt = (t + START) % TOTAL, i = 0;
    while (tt >= SEQ[i][1]) { tt -= SEQ[i][1]; i++; }
    let now = SEQ[i][0], before = SEQ[(i + SEQ.length - 1) % SEQ.length][0], blend = Math.min(1, tt / RISE);
    const force = city.nightForce?.tower;
    if (force != null) { now = before = force; blend = 1; }
    u.value.set(now, before, blend);
    // the harbour reflects the show: rainbow and red-and-white colour the water too
    const led = city.shared.uLed.value;
    if (this.tone(now, t)) led.lerp(this.tmp, blend);
    if (this.tone(before, t)) led.lerp(this.tmp, 1 - blend);
  },
  // the colour a pattern throws on the water, written into this.tmp; false for the everyday wave
  tone(p, t) {
    if (p === 1) { this.tmp.setHSL((((50 * 0.0085 - t * 0.09) % 1) + 1) % 1, 1, 0.5); return true; }
    if (p === 2) { this.tmp.setRGB(1.1, 0.06, 0.05); return true; }
    return false;
  },
};
