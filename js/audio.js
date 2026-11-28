// The soundscape: layered, quiet and mostly outdoors. Three buses (ambience, effects, interface) under
// a master, each with its own volume. Every layer is synthesised, so the game has sound out of the box;
// a recording in assets/audio (see ART_ASSET_SPEC.md) replaces the matching layer when it is installed.
// Music is sparse and lives in music.js: scored cues that follow the land, with long silences between.
import * as Art from './assets.js';
import { Music } from './music.js';

const R = Math.random;
export class Sound {
  constructor() { this.on = false; this.ctx = null; this.vol = { master: 0.8, ambience: 0.8, effects: 0.8, ui: 0.6, music: 0.5 }; this.music = new Music(); this.scene = { month: 2, dry: 0, drought: false, wind: 0.4 }; this.tod = 16; this.focus = false; this.loops = {}; }
  start() {
    this.music.start();
    if (this.ctx) { this.ctx.resume(); this.on = true; this.master.gain.setTargetAtTime(this.vol.master * 0.7, this.ctx.currentTime, 0.4); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC(); this.on = true;
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination);
    this.master.gain.setTargetAtTime(this.vol.master * 0.7, c.currentTime, 1.2);
    this.amb = c.createGain(); this.fx = c.createGain(); this.uiBus = c.createGain();
    for (const b of [this.amb, this.fx, this.uiBus]) b.connect(this.master);
    this.applyVol();
    this.brown = this.makeNoise(4, true); this.white = this.makeNoise(2, false);
    // Wind in the gums: a low body of moving air plus a leafy hiss that rises with each gust.
    const wn = this.src(this.brown), wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 380; wf.Q.value = 0.55;
    this.windGain = c.createGain(); this.windGain.gain.value = 0.16; wn.connect(wf).connect(this.windGain).connect(this.amb); wn.start();
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.06; lg.gain.value = 160; lfo.connect(lg).connect(wf.frequency); lfo.start();
    const ln = this.src(this.white), lf = c.createBiquadFilter(); lf.type = 'bandpass'; lf.frequency.value = 5200; lf.Q.value = 0.4;
    this.leafGain = c.createGain(); this.leafGain.gain.value = 0.0; ln.connect(lf).connect(this.leafGain).connect(this.amb); ln.start();
    // Rain on iron: a bright hiss and a patter of tiny metallic ticks.
    const rn = this.src(this.white), rf = c.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 1500;
    this.rainGain = c.createGain(); this.rainGain.gain.value = 0; rn.connect(rf).connect(this.rainGain).connect(this.amb); rn.start();
    const rr = this.src(this.brown), rrf = c.createBiquadFilter(); rrf.type = 'lowpass'; rrf.frequency.value = 500;
    this.rumbleGain = c.createGain(); this.rumbleGain.gain.value = 0; rr.connect(rrf).connect(this.rumbleGain).connect(this.amb); rr.start();
    // Night insects: a pulsing high tone, only after dark in the warm months.
    const cr = c.createOscillator(), crg = c.createGain(), am = c.createOscillator(), amg = c.createGain();
    cr.type = 'sine'; cr.frequency.value = 4400; am.type = 'square'; am.frequency.value = 26; amg.gain.value = 0.5; crg.gain.value = 0;
    am.connect(amg).connect(crg.gain); cr.connect(crg); this.cricketGain = c.createGain(); this.cricketGain.gain.value = 0; crg.connect(this.cricketGain).connect(this.amb); cr.start(); am.start();
    this.crg = crg;
    // Distant machinery: a low diesel note, faded in while a job is under way.
    const d1 = c.createOscillator(), d2 = c.createOscillator(), df = c.createBiquadFilter(); d1.type = 'sawtooth'; d2.type = 'sawtooth'; d1.frequency.value = 46; d2.frequency.value = 46.7; df.type = 'lowpass'; df.frequency.value = 180;
    this.dieselGain = c.createGain(); this.dieselGain.gain.value = 0; d1.connect(df); d2.connect(df); df.connect(this.dieselGain).connect(this.fx); d1.start(); d2.start();
    this.timer = setInterval(() => this.tick(), 1000);
    this.loadRecordings();
  }
  makeNoise(sec, brown) { const c = this.ctx, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = R() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; } return b; }
  src(buf, loop = true) { const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = loop; return s; }
  // Recorded loops replace their synthesised stand-ins when present.
  async loadRecordings() {
    const map = { 'wind-gums': ['windGain', 0.5], 'rain-iron': ['rainGain', 1], 'night-crickets': ['cricketGain', 1] };
    for (const [k, [gainName, lvl]] of Object.entries(map)) {
      const r = await Art.resolve(`audio:${k}`); if (!r || !this.ctx) continue;
      try { const buf = await this.ctx.decodeAudioData(r.url.slice(0)); const s = this.src(buf), g = this.ctx.createGain(); g.gain.value = lvl; s.connect(g).connect(this[gainName]); s.start(); this.loops[k] = s; this.synthOff(gainName); } catch { /* keep the synth */ }
    }
    for (const k of ['magpies', 'thunder', 'gate', 'kookaburra', 'cockatoos', 'sheep-distant', 'windmill', 'radio-static']) {
      const r = await Art.resolve(`audio:${k}`); if (!r || !this.ctx) continue;
      try { this.loops[k] = await this.ctx.decodeAudioData(r.url.slice(0)); } catch { /* keep the synth */ }
    }
  }
  synthOff(gainName) { /* recordings are routed through the same gain; the synth source stays but is masked by a lower mix */ if (gainName === 'windGain') this.leafGain.gain.value = 0; }
  playBuf(k, bus, gain = 0.6, pan = 0) { const b = this.loops[k]; if (!(b instanceof AudioBuffer)) return false; const s = this.src(b, false), g = this.ctx.createGain(); g.gain.value = gain; let n = s.connect(g); if (this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; n = n.connect(p); } n.connect(bus); s.start(); return true; }

  applyVol() { if (!this.ctx) return; const t = this.ctx.currentTime, v = this.vol; this.amb.gain.setTargetAtTime(v.ambience * (this.focus ? 1.15 : 1), t, 0.3); this.fx.gain.setTargetAtTime(v.effects, t, 0.3); this.uiBus.gain.setTargetAtTime(v.ui * (this.focus ? 0.2 : 1), t, 0.3); if (this.on) this.master.gain.setTargetAtTime(v.master * 0.7, t, 0.3); }
  applyMusic() { this.music.setVolumes(this.vol.master, this.vol.music); }
  setVolumes(o) { for (const k of ['master', 'ambience', 'effects', 'ui', 'music']) if (o[k] !== undefined) this.vol[k] = o[k]; this.applyVol(); this.applyMusic(); }
  setFocus(f) { this.focus = f; this.applyVol(); this.music.setFocus(f); }
  setScene(s) { Object.assign(this.scene, s); this.setWind(this.scene.wind); this.music.setScene(this.scene); }
  setTod(tod) { this.tod = ((tod % 24) + 24) % 24; }
  stop() { this.music.stop(); if (!this.ctx) return; this.on = false; this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3); }
  toggle() { this.on ? this.stop() : this.start(); return this.on; }
  setRain(k) { if (!this.ctx) return; const t = this.ctx.currentTime; this.rainGain.gain.setTargetAtTime(0.2 * k, t, 0.4); this.rumbleGain.gain.setTargetAtTime(0.12 * k, t, 0.6); this.rainK = k; }
  setWind(k) { if (!this.ctx) return; const t = this.ctx.currentTime; this.windGain.gain.setTargetAtTime(0.1 + 0.15 * k, t, 0.8); }
  machinery(on) { if (!this.ctx) return; this.dieselGain.gain.setTargetAtTime(on ? 0.05 : 0, this.ctx.currentTime, on ? 0.8 : 0.5); }

  // Once a second: decide what the land is doing.
  tick() {
    if (!this.on || !this.ctx) return;
    const c = this.ctx, t = c.currentTime, h = this.tod, night = h < 5.5 || h > 19.8, dawn = h > 5 && h < 8.5, warm = [10, 11, 0, 1, 2].includes(this.scene.month);
    // Gusts move the leaves.
    const gust = Math.max(0, Math.sin(t * 0.21) * Math.sin(t * 0.077 + 1)) * (0.4 + this.scene.wind);
    this.leafGain.gain.setTargetAtTime(this.loops['wind-gums'] ? 0 : 0.012 + 0.03 * gust, t, 0.9);
    this.cricketGain.gain.setTargetAtTime(night ? (warm ? 0.012 : 0.004) : 0, t, 2);
    if (this.crg) this.crg.gain.value = 0.5;
    if (this.rainK > 0.3 && R() < 0.12 * this.rainK) this.thunder(0.35);
    if (this.rainK > 0.15) this.ticks(this.rainK);
    if (night) { if (R() < 0.02) this.owl(); return; }
    if (R() < (dawn ? 0.3 : this.scene.drought ? 0.08 : 0.15)) this.magpie();
    if (dawn && R() < 0.03) this.kookaburra();
    if (R() < 0.025) this.cockatoo();
    if (R() < (this.scene.drought ? 0.05 : 0.03)) this.sheep();
    if (R() < 0.02 + 0.03 * this.scene.wind) this.windmill();
  }
  env(g, t, peak, a, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  pan(node, v) { if (!this.ctx.createStereoPanner) return node; const p = this.ctx.createStereoPanner(); p.pan.value = v; node.connect(p); return p; }
  // Magpie carolling: liquid, gargled notes that leap and glide, with a soft harmonic.
  magpie() {
    if (this.playBuf('magpies', this.amb, 0.5, R() * 1.4 - 0.7)) return;
    const c = this.ctx, t0 = c.currentTime + 0.05, n = 4 + Math.floor(R() * 6), pv = R() * 1.6 - 0.8;
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2000; f.Q.value = 0.8;
    o.type = 'sine'; o2.type = 'triangle'; g.gain.value = 0; g2.gain.value = 0.3;
    let t = t0; const base = 700 + R() * 500;
    for (let i = 0; i < n; i++) { const fr = base * [1, 1.5, 1.25, 2, 1.68, 1.12, 2.5][Math.floor(R() * 7)], d = 0.08 + R() * 0.16; o.frequency.setValueAtTime(fr, t); o.frequency.exponentialRampToValueAtTime(fr * (0.82 + R() * 0.4), t + d); o2.frequency.setValueAtTime(fr * 2.01, t); o2.frequency.exponentialRampToValueAtTime(fr * 2 * (0.82 + R() * 0.4), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03, t + 0.02); g.gain.linearRampToValueAtTime(0.018, t + d * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + d); t += d + 0.02 + R() * 0.07; }
    o.connect(g); o2.connect(g2).connect(g); this.pan(g.connect(f), pv).connect(this.amb); o.start(t0); o2.start(t0); o.stop(t + 0.1); o2.stop(t + 0.1);
  }
  kookaburra() {
    if (this.playBuf('kookaburra', this.amb, 0.4, R() - 0.5)) return;
    const c = this.ctx, t0 = c.currentTime + 0.05, o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 2; g.gain.value = 0;
    let t = t0; for (let i = 0; i < 14; i++) { const fr = 700 + 500 * Math.sin(i / 14 * Math.PI) + R() * 120; o.frequency.setValueAtTime(fr, t); o.frequency.linearRampToValueAtTime(fr * 1.35, t + 0.05); this.env(g, t, 0.025, 0.01, 0.09); t += 0.11 + R() * 0.04; }
    o.connect(f).connect(g); this.pan(g, R() * 1.4 - 0.7).connect(this.amb); o.start(t0); o.stop(t + 0.2);
  }
  cockatoo() {
    if (this.playBuf('cockatoos', this.amb, 0.35, R() * 1.6 - 0.8)) return;
    const c = this.ctx, t = c.currentTime + 0.05, s = this.src(this.white, false), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.setValueAtTime(2200, t); f.frequency.linearRampToValueAtTime(3200, t + 0.35); f.Q.value = 5;
    this.env(g, t, 0.05, 0.03, 0.4); s.connect(f).connect(g); this.pan(g, R() * 1.6 - 0.8).connect(this.amb); s.start(t); s.stop(t + 0.6);
  }
  // A distant Merino: a bleat through two formants with a slight wobble.
  sheep() {
    if (this.playBuf('sheep-distant', this.amb, 0.35, R() * 1.2 - 0.6)) return;
    const c = this.ctx, t = c.currentTime + 0.05, d = 0.5 + R() * 0.4, o = c.createOscillator(), vib = c.createOscillator(), vg = c.createGain(), g = c.createGain(), f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), mix = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(260 + R() * 80, t); o.frequency.linearRampToValueAtTime(220 + R() * 40, t + d); vib.frequency.value = 7 + R() * 3; vg.gain.value = 12; vib.connect(vg).connect(o.frequency);
    f1.type = 'bandpass'; f1.frequency.value = 700; f1.Q.value = 4; f2.type = 'bandpass'; f2.frequency.value = 1200; f2.Q.value = 5; mix.gain.value = 1;
    this.env(g, t, 0.016, 0.06, d); o.connect(f1).connect(mix); o.connect(f2).connect(mix); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; mix.connect(lp).connect(g);
    this.pan(g, R() * 1.2 - 0.6).connect(this.amb); o.start(t); vib.start(t); o.stop(t + d + 0.2); vib.stop(t + d + 0.2);
  }
  windmill() {
    if (this.playBuf('windmill', this.amb, 0.25, -0.3)) return;
    const c = this.ctx, t = c.currentTime + 0.05, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'square'; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 8;
    o.frequency.setValueAtTime(380, t); o.frequency.linearRampToValueAtTime(520 + R() * 120, t + 0.35); this.env(g, t, 0.006, 0.08, 0.35); o.connect(f).connect(g); this.pan(g, -0.3).connect(this.amb); o.start(t); o.stop(t + 0.6);
  }
  owl() {
    const c = this.ctx, t = c.currentTime + 0.05; for (let i = 0; i < 2; i++) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(420, t + i * 0.6); o.frequency.linearRampToValueAtTime(380, t + i * 0.6 + 0.35); this.env(g, t + i * 0.6, 0.02, 0.05, 0.35); o.connect(g); this.pan(g, 0.5).connect(this.amb); o.start(t + i * 0.6); o.stop(t + i * 0.6 + 0.5); }
  }
  ticks(k) {
    const c = this.ctx, n = Math.floor(4 + 18 * k);
    for (let i = 0; i < n; i++) { const t = c.currentTime + R() * 1, s = this.src(this.white, false), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.value = 3000 + R() * 4000; f.Q.value = 12; this.env(g, t, 0.05 * k, 0.001, 0.04); s.connect(f).connect(g).connect(this.amb); s.start(t, R()); s.stop(t + 0.06); }
  }
  // A steel gate: inharmonic partials with a slow decay.
  gate() {
    if (!this.on || !this.ctx) return; if (this.playBuf('gate', this.fx, 0.5)) return;
    const c = this.ctx, t = c.currentTime + 0.02;
    for (const [f, a] of [[210, 0.03], [553, 0.02], [1170, 0.012], [1840, 0.008]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * (0.98 + R() * 0.04); this.env(g, t, a, 0.003, 1.4); o.connect(g).connect(this.fx); o.start(t); o.stop(t + 1.6); }
  }
  thunder(k = 1) {
    if (!this.on || !this.ctx) return; if (this.playBuf('thunder', this.fx, 0.6 * k, R() - 0.5)) return;
    const c = this.ctx, t = c.currentTime, b = c.createBuffer(1, c.sampleRate * 3.5, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (R() * 2 - 1)) / 1.02; const e = i / d.length; d[i] = l * 6 * Math.pow(1 - e, 1.6) * (0.6 + 0.4 * Math.sin(e * 23)); }
    const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 240; const g = c.createGain(); g.gain.value = 0.55 * k; s.connect(f).connect(g).connect(this.fx); s.start(t);
  }
  // Interface: paper and pencil rather than beeps.
  paper(k = 1) { if (!this.on || !this.ctx) return; const c = this.ctx, t = c.currentTime, s = this.src(this.white, false), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.value = 2600 + R() * 1200; f.Q.value = 0.7; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05 * k, t + 0.04); g.gain.linearRampToValueAtTime(0.02 * k, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32); s.connect(f).connect(g).connect(this.uiBus); s.start(t, R()); s.stop(t + 0.35); }
  stamp() { if (!this.on || !this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.12); this.env(g, t, 0.12, 0.003, 0.16); o.connect(g).connect(this.uiBus); o.start(t); o.stop(t + 0.2); this.paper(0.4); }
  click(hi) { if (!this.on || !this.ctx) return; if (hi) return this.stamp(); const c = this.ctx, t = c.currentTime, s = this.src(this.white, false), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'highpass'; f.frequency.value = 3500; this.env(g, t, 0.03, 0.002, 0.04); s.connect(f).connect(g).connect(this.uiBus); s.start(t, R()); s.stop(t + 0.06); }
  radio() {
    if (!this.on || !this.ctx) return; if (this.playBuf('radio-static', this.uiBus, 0.4)) return;
    const c = this.ctx, t = c.currentTime, s = this.src(this.white, false), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(1800, t + 0.5); f.Q.value = 3; this.env(g, t, 0.06, 0.05, 0.6); s.connect(f).connect(g).connect(this.uiBus); s.start(t, R()); s.stop(t + 0.8);
  }
  // A low swell under major scenes: felt more than heard.
  swell(k = 1) { if (!this.on || !this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sine'; o.frequency.value = 55; o2.type = 'sine'; o2.frequency.value = 82.4; f.type = 'lowpass'; f.frequency.value = 300; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05 * k, t + 1.6); g.gain.linearRampToValueAtTime(0.0001, t + 5.5); o.connect(f); o2.connect(f); f.connect(g).connect(this.fx); o.start(t); o2.start(t); o.stop(t + 6); o2.stop(t + 6); }
  cue(kind, id) {
    if (!this.on) return;
    if (kind === 'major') { this.swell(1); this.paper(0.8); if (id === 'fire' || id === 'flood') this.thunder(0.4); }
    else if (kind === 'minor') this.paper(1);
    else if (kind === 'paper') this.paper(1.2);
    else if (kind === 'radio') this.radio();
    else if (kind === 'rainbreak') { this.music.rainBreak(); this.thunder(1); setTimeout(() => { this.setRain(0.9); setTimeout(() => this.setRain(0.4), 6000); }, 900); }
  }
  monthStart(R) { if (R.weather.storm || R.weather.hail) setTimeout(() => this.thunder(0.8), 1800); }
  titleAmbience(on) { /* audio needs a user gesture; ambience starts with the first farm */ }
}
