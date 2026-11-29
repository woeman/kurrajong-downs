// Music: scored cues used sparingly, in two families that follow the land.
//   wet: green, settled seasons (title theme, Paddock Seasons)
//   dry: outback and drought (Long Paddock, Empty Country)
//   sting: First Rain, once, when a drought breaks
// The family follows the season's dryness. A cue plays through, then the land has the floor again for a
// while (longer silences in dry country). If the land swings the other way mid-cue, the cue fades out and
// the other family comes in. Cues stream through a media element, so nothing large is decoded into memory.
// Missing files are fine: with no music installed this stays silent.
// The title screen has its own mode: the title theme plays (after the browser allows sound, which needs a
// click or key press), rests a little and comes round again, until a farm begins.
import * as Art from './assets.js';

const FAMILY = { wet: ['seasons', 'title'], dry: ['long-paddock', 'empty-country'] };
let volOK = null;
const volumeWorks = () => { if (volOK === null) { try { const a = new Audio(); a.volume = 0.5; volOK = Math.abs(a.volume - 0.5) < 0.01; } catch { volOK = true; } } return volOK; };
const R = Math.random, between = (a, b) => a + R() * (b - a);

export class Music {
  constructor() {
    this.vol = 0.5; this.master = 0.8; this.duck = 1; this.on = false;
    this.el = null; this.id = null; this.level = 0; this.target = 0;
    this.family = 'wet'; this.dry = 0; this.drought = false;
    this.next = 0; this.last = {}; this.first = true; this.fader = null; this.titleMode = false; this.blocked = false;
  }
  setVolumes(master, music) { this.master = master; this.vol = music; if (music <= 0.001) this.fadeOut(1.5); else if (this.titleMode && !this.el) this.play('title'); this.apply(); }
  setFocus(f) { this.duck = f ? 0.55 : 1; this.apply(); }
  start() {
    if (this.on) return; this.on = true;
    // A short breath before the first cue, so the farm is heard before the score.
    this.next = Date.now() + (this.first ? 12000 : 25000);
    this.timer = setInterval(() => this.tick(), 1000);
  }
  stop() { this.on = false; this.titleMode = false; clearTimeout(this.tt); clearInterval(this.timer); this.fadeOut(0.8); }
  // Title screen: bring in the title theme (fading out whatever in-game cue was playing).
  startTitle() {
    if (this.titleMode) return; this.titleMode = true; this.first = false; clearTimeout(this.tt);
    if (this.el && this.id === 'title') return;
    if (this.el) { const el = this.el; this.fadeTo(0, 2, () => { if (this.el === el) this.kill(); if (this.titleMode) this.play('title'); }); }
    else this.play('title');
  }
  // A farm begins: the title theme gives way, and the land has a minute before any in-game cue.
  stopTitle(sec = 3) { if (!this.titleMode) return; this.titleMode = false; clearTimeout(this.tt); if (this.id === 'title') this.fadeOut(sec, 45000); }
  // Browsers hold back sound until the player clicks or presses a key; call this from that first gesture.
  unlock() { if (!this.blocked || !this.el) return; this.blocked = false; this.level = 0; this.apply(); this.el.play().then(() => this.fadeTo(1, 4)).catch(() => { this.blocked = true; }); }
  // `arid` (0 wet farmland, 1 dry outback, from js/country.js) is used when present; otherwise the
  // older `dry` value (0 to 0.8) from applySeason.
  setScene({ dry = 0, drought = false, arid } = {}) {
    this.dry = dry; this.drought = drought;
    // A little hysteresis so a borderline month does not flip the score back and forth.
    const k = typeof arid === 'number' ? arid : dry / 0.8, d = this.family === 'dry';
    const want = drought || k > (d ? 0.4 : 0.55) ? 'dry' : 'wet';
    if (want === this.family) return;
    this.family = want;
    if (this.id && this.id !== 'first-rain' && !FAMILY[want].includes(this.id)) this.fadeOut(7, 15000);
  }
  // The drought breaks: whatever was playing gives way to the release cue.
  rainBreak() {
    if (!this.on || this.vol <= 0.001) return;
    this.next = Date.now() + 60000; this.fadeOut(3, 60000); setTimeout(() => this.play('first-rain'), 3200);
  }
  tick() {
    if (!this.on || this.titleMode || this.vol <= 0.001 || this.el || Date.now() < this.next) return;
    const pool = FAMILY[this.family];
    const id = this.first && this.family === 'wet' ? 'title' : pool.filter(k => k !== this.last[this.family])[Math.floor(R() * (pool.length - 1 || 1))] || pool[0];
    this.first = false; this.last[this.family] = id; this.play(id);
  }
  async play(id) {
    const urls = await Art.streamUrls(`music:${id}`);
    if (!urls.length || !(this.on || this.titleMode) || this.vol <= 0.001) { this.rest(); return; }
    if (this.el) this.kill();
    const el = new Audio(); el.preload = 'metadata'; el.volume = 0; // streams as it plays; nothing downloads ahead while the browser holds back autoplay
    let i = 0; const tryNext = () => { if (i >= urls.length) { if (this.el === el) { this.kill(); this.rest(); } return; } el.src = urls[i++]; el.play().then(() => { if (this.el === el) this.blocked = false; }).catch(e => { if (e && e.name === 'NotAllowedError' && this.el === el) this.blocked = true; }); };
    el.onerror = tryNext; el.onended = () => { if (this.el === el) { this.kill(); this.rest(); } };
    this.el = el; this.id = id; this.level = 0; this.route(el); tryNext(); this.fadeTo(1, id === 'first-rain' ? 1.5 : 6);
  }
  // Silence between cues: the land is most of the score. Dry country gets longer silences.
  rest() { if (this.titleMode) { clearTimeout(this.tt); this.tt = setTimeout(() => { if (this.titleMode && !this.el) this.play('title'); }, 20000); return; } const [a, b] = this.family === 'dry' ? [120, 300] : [70, 200]; this.next = Date.now() + between(a, b) * 1000; }
  apply() {
    if (!this.el) return; const v = Math.max(0, Math.min(1, this.level * this.vol * this.master * this.duck));
    if (this.gain) { this.el.volume = 1; this.gain.gain.value = v; } else this.el.volume = v;
  }
  // Phones and tablets on iOS ignore a media element's volume, so fades and the music slider would do nothing
  // there. When that's the case, the music is played through the sound's own audio graph and faded there.
  attach(ctx, out) { this.ctx = ctx; this.out = out; }
  route(el) {
    this.gain = null;
    if (!this.ctx || volumeWorks()) return;
    try { const src = this.ctx.createMediaElementSource(el), g = this.ctx.createGain(); g.gain.value = 0; src.connect(g).connect(this.out || this.ctx.destination); this.gain = g; this.src = src; }
    catch { this.gain = null; }
  }
  fadeTo(target, sec, done) {
    clearInterval(this.fader); const from = this.level, t0 = Date.now(), ms = Math.max(50, sec * 1000);
    this.fader = setInterval(() => { const k = Math.min(1, (Date.now() - t0) / ms); this.level = from + (target - from) * k; this.apply(); if (k >= 1) { clearInterval(this.fader); this.fader = null; done && done(); } }, 60);
  }
  fadeOut(sec, gap) { if (!this.el) return; const el = this.el; this.fadeTo(0, sec, () => { if (this.el !== el) return; this.kill(); if (gap) this.next = Date.now() + gap; else this.rest(); }); }
  kill() { const el = this.el; if (!el) return; el.onended = el.onerror = null; try { el.pause(); el.removeAttribute('src'); el.load(); } catch { /* already gone */ } try { this.src?.disconnect(); this.gain?.disconnect(); } catch { /* already gone */ } this.src = this.gain = null; this.el = null; this.id = null; this.paused = false; }
}
