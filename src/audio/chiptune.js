/* "King Street Nights": an original 8-bar chiptune loop, synthesised live with Web Audio. No audio files.
   Four voices, like an 8-bit console: a 25% pulse lead, a 12.5% pulse arpeggio, a triangle bass and noise drums.
   Am · F · C · G · Am · F · C · E, at 112 BPM in sixteenth notes. */

const BPM = 112;
const STEP = 60 / BPM / 4; // one sixteenth note, in seconds
const BAR = 16;
const LOOP = BAR * 8;

// chords as MIDI notes (root, third, fifth), one per bar
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60], [48, 52, 55], [52, 56, 59]];
// lead melody: [step in bar, MIDI note, length in steps]
const LEAD = [
  [[0, 76, 3], [3, 81, 3], [6, 84, 2], [8, 83, 2], [10, 81, 2], [12, 76, 4]],
  [[0, 77, 3], [3, 81, 3], [6, 84, 2], [8, 86, 2], [10, 84, 2], [12, 81, 4]],
  [[0, 79, 3], [3, 84, 3], [6, 88, 2], [8, 86, 2], [10, 84, 2], [12, 79, 4]],
  [[0, 79, 2], [2, 83, 2], [4, 86, 4], [8, 83, 2], [10, 79, 2], [12, 74, 4]],
  [[0, 81, 2], [2, 84, 2], [4, 88, 3], [7, 86, 1], [8, 84, 2], [10, 83, 2], [12, 81, 4]],
  [[0, 81, 2], [2, 84, 2], [4, 89, 3], [7, 88, 1], [8, 86, 2], [10, 84, 2], [12, 81, 4]],
  [[0, 79, 2], [2, 84, 2], [4, 88, 2], [6, 91, 2], [8, 88, 2], [10, 84, 2], [12, 86, 4]],
  [[0, 88, 3], [3, 86, 1], [4, 84, 2], [6, 83, 2], [8, 80, 2], [10, 83, 2], [12, 76, 4]],
];
const ARP = [0, 1, 2, 3, 2, 1, 0, 1, 0, 1, 2, 3, 2, 1, 2, 1]; // chord tone per sixteenth (3 = root an octave up)
const BASS = [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 2, 0]; // 1 = root, 2 = octave up
const KICK = [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0];
const SNARE = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1];

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

function pulseWave(ctx, duty) {
  const n = 64, re = new Float32Array(n), im = new Float32Array(n);
  for (let k = 1; k < n; k++) {
    re[k] = (2 / (k * Math.PI)) * Math.sin(2 * Math.PI * k * duty);
    im[k] = (2 / (k * Math.PI)) * (1 - Math.cos(2 * Math.PI * k * duty));
  }
  return ctx.createPeriodicWave(re, im);
}

// Everything that plays on one sixteenth note. Works on a live or an offline context.
function makeVoices(ctx, out) {
  const lead = pulseWave(ctx, 0.25), arp = pulseWave(ctx, 0.125);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  const tone = (t, midi, dur, wave, type, peak) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    if (wave) o.setPeriodicWave(wave); else o.type = type;
    o.frequency.setValueAtTime(mtof(midi), t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.004);
    g.gain.setValueAtTime(peak * 0.8, t + Math.max(0.01, dur - 0.03));
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  };
  const hit = (t, dur, peak, hp, lp) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise;
    f.type = lp ? "lowpass" : "highpass";
    f.frequency.value = lp || hp;
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.01);
  };
  const kick = (t) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.18);
  };

  return (step, t) => {
    const bar = Math.floor(step / BAR) % 8, s = step % BAR, ch = CHORDS[bar];
    for (const [at, midi, len] of LEAD[bar]) if (at === s) tone(t, midi, len * STEP * 0.92, lead, null, 0.16);
    const a = ARP[s], am = a === 3 ? ch[0] + 12 : ch[a];
    tone(t, am + 12, STEP * 0.85, arp, null, 0.06);
    if (BASS[s]) tone(t, ch[0] - 12 + (BASS[s] === 2 ? 12 : 0), STEP * 1.7, null, "triangle", 0.34);
    if (KICK[s]) kick(t);
    if (SNARE[s]) hit(t, 0.12, 0.32, 0, 2600);
    if (s % 2 === 0) hit(t, 0.035, s % 4 === 2 ? 0.12 : 0.07, 7000);
  };
}

// The site's music player. Starts only from a click (browsers require that), loops until stopped.
export function createChiptune({ volume = 0.5 } = {}) {
  let ctx = null, master = null, play = null, timer = 0, step = 0, next = 0, on = false;
  const tick = () => {
    while (next < ctx.currentTime + 0.12) { play(step, next); next += STEP; step = (step + 1) % LOOP; }
  };
  const onHidden = () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (on) ctx.resume();
  };
  return {
    get playing() { return on; },
    async start() {
      if (on) return;
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        const comp = ctx.createDynamicsCompressor();
        master.connect(comp).connect(ctx.destination);
        play = makeVoices(ctx, master);
        document.addEventListener("visibilitychange", onHidden);
      }
      await ctx.resume();
      on = true;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(0, ctx.currentTime);
      master.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.4);
      step = 0;
      next = ctx.currentTime + 0.06;
      clearInterval(timer);
      timer = setInterval(tick, 25);
      tick();
    },
    stop() {
      if (!on || !ctx) return;
      on = false;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.25);
      setTimeout(() => { if (!on) { clearInterval(timer); ctx.suspend(); } }, 300);
    },
    dispose() {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onHidden);
      ctx?.close();
      ctx = null;
      on = false;
    },
  };
}

// For previews: render whole loops into an offline context (returns an AudioBuffer).
export async function renderChiptune(loops = 2, sampleRate = 44100) {
  const secs = loops * LOOP * STEP + 0.5;
  const ctx = new OfflineAudioContext(2, Math.ceil(secs * sampleRate), sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  const play = makeVoices(ctx, master);
  for (let i = 0; i < loops * LOOP; i++) play(i % LOOP, 0.05 + i * STEP);
  return ctx.startRendering();
}
