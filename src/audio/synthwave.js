/* "King Street Nights": an original synthwave loop, synthesised live with Web Audio. No audio files.
   Detuned sawtooth pads, a rolling sidechained bass, a plucked arpeggio through a dotted-eighth delay,
   a gliding lead in the second half, and drums with a big gated-reverb snare.
   16 bars at 96 BPM: Am · F · C · G · Am · F · Dm · E, two bars each. */

const BPM = 96;
const STEP = 60 / BPM / 4; // a sixteenth note
const BAR = 16;
const LOOP = BAR * 16;

const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]]; // per two bars
// lead, second half only: [step in loop, MIDI note, length in steps]
const LEAD = [
  [128, 76, 6], [134, 74, 2], [136, 72, 4], [140, 74, 4], [144, 76, 8], [152, 81, 8],
  [160, 77, 6], [166, 76, 2], [168, 72, 4], [172, 69, 4], [176, 72, 8], [184, 77, 8],
  [192, 74, 6], [198, 76, 2], [200, 77, 4], [204, 81, 4], [208, 79, 8], [216, 77, 8],
  [224, 76, 6], [230, 77, 2], [232, 76, 4], [236, 74, 4], [240, 71, 8], [248, 68, 8],
];
const ARP = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 2, 3]; // chord tones climbing into the next octave
const BASS = [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 2, 1]; // sixteenth pulses, 2 = octave up
const KICK = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
const SNARE = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
const HAT = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1];

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

function impulse(ctx, secs, decay, gate = 0) {
  const n = Math.floor(ctx.sampleRate * secs), ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      d[i] = (Math.random() * 2 - 1) * (gate ? (t < gate ? 1 - t * 0.4 : 0) : Math.pow(1 - t, decay));
    }
  }
  return ir;
}

function makeVoices(ctx, out) {
  // buses: everything melodic goes through a sidechain "duck" that the kick pumps
  const duck = ctx.createGain(); duck.connect(out);
  const verb = ctx.createConvolver(); verb.buffer = impulse(ctx, 3.2, 2.6);
  const verbIn = ctx.createGain(); verbIn.gain.value = 0.32; verbIn.connect(verb); verb.connect(out);
  const gated = ctx.createConvolver(); gated.buffer = impulse(ctx, 0.42, 1, 0.82);
  const gatedIn = ctx.createGain(); gatedIn.gain.value = 0.55; gatedIn.connect(gated); gated.connect(out);
  const delay = ctx.createDelay(1.5); delay.delayTime.value = STEP * 3;
  const fb = ctx.createGain(); fb.gain.value = 0.38;
  const dlp = ctx.createBiquadFilter(); dlp.type = "lowpass"; dlp.frequency.value = 2400;
  const delayIn = ctx.createGain(); delayIn.gain.value = 0.42;
  delayIn.connect(delay); delay.connect(dlp); dlp.connect(fb); fb.connect(delay); dlp.connect(duck); dlp.connect(verbIn);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  const voice = (t, midi, dur, { type = "sawtooth", detune = [0], peak = 0.1, attack = 0.005, release = 0.08, cutoff = 2000, cutEnd = null, q = 1, sends = [], dest = duck, glideFrom = null }) => {
    const f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = "lowpass"; f.Q.value = q;
    f.frequency.setValueAtTime(cutoff, t);
    if (cutEnd) f.frequency.exponentialRampToValueAtTime(cutEnd, t + Math.min(dur, 0.35));
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + Math.max(attack, dur));
    g.gain.linearRampToValueAtTime(0, t + Math.max(attack, dur) + release);
    for (const d of detune) {
      const o = ctx.createOscillator();
      o.type = type; o.detune.value = d;
      if (glideFrom) { o.frequency.setValueAtTime(mtof(glideFrom), t); o.frequency.exponentialRampToValueAtTime(mtof(midi), t + 0.07); }
      else o.frequency.setValueAtTime(mtof(midi), t);
      o.connect(f); o.start(t); o.stop(t + Math.max(attack, dur) + release + 0.05);
    }
    f.connect(g); g.connect(dest);
    for (const s of sends) g.connect(s);
  };
  const kick = (t) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
    g.gain.setValueAtTime(1, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.4);
    duck.gain.cancelScheduledValues(t);
    duck.gain.setValueAtTime(0.32, t); duck.gain.linearRampToValueAtTime(1, t + STEP * 3);
  };
  const snare = (t) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = "bandpass"; f.frequency.value = 1900; f.Q.value = 0.7;
    g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    s.connect(f); f.connect(g); g.connect(out); g.connect(gatedIn); s.start(t, Math.random() * 0.5); s.stop(t + 0.22);
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    og.gain.setValueAtTime(0.4, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(og); og.connect(out); og.connect(gatedIn); o.start(t); o.stop(t + 0.14);
  };
  const hat = (t, open) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), len = open ? 0.22 : 0.04;
    s.buffer = noise; f.type = "highpass"; f.frequency.value = 8000;
    g.gain.setValueAtTime(open ? 0.09 : 0.11, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.01);
  };

  return (step, t) => {
    const bar = Math.floor(step / BAR), s = step % BAR, ch = CHORDS[Math.floor(bar / 2) % 8];
    // pad: a new chord every two bars, slow attack, through the reverb
    if (s === 0 && bar % 2 === 0) {
      for (const n of [ch[0], ch[1], ch[2], ch[0] + 12]) {
        voice(t, n, STEP * 32 - 0.1, { detune: [-9, 7], peak: 0.035, attack: 0.9, release: 1.2, cutoff: 1400, q: 0.6, sends: [verbIn] });
      }
    }
    // bass: sidechained sixteenth pulses on the root
    if (BASS[s]) voice(t, ch[0] - 24 + (BASS[s] === 2 ? 12 : 0), STEP * 0.7, { detune: [0, 6], peak: 0.15, release: 0.05, cutoff: 900, cutEnd: 260, q: 3 });
    // arp: plucked, through the dotted-eighth delay
    const a = ARP[s], note = a < 3 ? ch[a] : ch[a - 3] + 12;
    voice(t, note + 12, STEP * 0.5, { type: "square", peak: 0.035, release: 0.06, cutoff: 3400, cutEnd: 700, q: 5, sends: [delayIn] });
    // lead: second half of the loop, with a little glide between notes
    for (let i = 0; i < LEAD.length; i++) {
      const [at, midi, len] = LEAD[i];
      if (at === step % LOOP) voice(t, midi, len * STEP * 0.95, { detune: [-6, 6], peak: 0.07, attack: 0.02, release: 0.25, cutoff: 3000, q: 1.5, sends: [delayIn, verbIn], glideFrom: i ? LEAD[i - 1][1] : null });
    }
    if (KICK[s]) kick(t);
    if (SNARE[s]) snare(t);
    if (HAT[s]) hat(t, s === 14);
  };
}

// The site's music player. Starts only from a click (browsers require that) and loops until stopped.
export function createMusic({ volume = 0.55 } = {}) {
  let ctx = null, master = null, play = null, timer = 0, step = 0, next = 0, on = false;
  const tick = () => {
    while (next < ctx.currentTime + 0.15) { play(step, next); next += STEP; step = (step + 1) % LOOP; }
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
        comp.threshold.value = -14; comp.ratio.value = 3;
        master.connect(comp).connect(ctx.destination);
        play = makeVoices(ctx, master);
        document.addEventListener("visibilitychange", onHidden);
      }
      await ctx.resume();
      on = true;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(0, ctx.currentTime);
      master.gain.linearRampToValueAtTime(volume, ctx.currentTime + 1.2);
      step = 0;
      next = ctx.currentTime + 0.08;
      clearInterval(timer);
      timer = setInterval(tick, 25);
      tick();
    },
    stop() {
      if (!on || !ctx) return;
      on = false;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
      setTimeout(() => { if (!on) { clearInterval(timer); ctx.suspend(); } }, 700);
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

// For previews: render whole loops offline (returns an AudioBuffer).
export async function renderMusic(loops = 1, sampleRate = 44100) {
  const secs = loops * LOOP * STEP + 3.5;
  const ctx = new OfflineAudioContext(2, Math.ceil(secs * sampleRate), sampleRate);
  const master = ctx.createGain();
  master.gain.value = 0.55;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 3;
  master.connect(comp).connect(ctx.destination);
  const play = makeVoices(ctx, master);
  for (let i = 0; i < loops * LOOP; i++) play(i % LOOP, 0.05 + i * STEP);
  return ctx.startRendering();
}
