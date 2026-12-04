// The farm's share of the OzBot look (js/oz-ui.js, the kit every OzBot game loads): the goal banner, the radio,
// and the weather bed under the music. The look itself is the last section of css/kurrajong.css.
//
// Radio. Standalone, the farm has one station, Kurrajong Country (its own five tracks), and the radio replaces the
// old scored-cue music player, so there is only ever one source of music. Two things were kept from the old
// player because they belong to the land: the station opens on the title theme, and when a drought breaks it
// plays First Rain. Framed by the OzBot hub, the widget is the hub's radio (its stations, its music carrying on
// from the map) and the farm adds no music of its own.
//
// Weather on the radio: OzUI.radio.ambience follows what the 3D farm is doing right now (rain while it rains,
// a storm bed when it thunders, fire while a fire is on the ridge), read from the world a few times a second.
import { OzUI } from './oz-ui.js';
import * as Art from './assets.js';
import { goalOf } from './goal.js';

const $ = s => document.querySelector(s);
const BUILD = globalThis.KD_BUILD || {};
const TRACKS = [['title', 'Kurrajong Downs (theme)'], ['seasons', 'Paddock Seasons'], ['long-paddock', 'Long Paddock'], ['empty-country', 'Empty Country'], ['first-rain', 'First Rain']];
const GKEY = 'kurrajong-goal';
let goal = null, goalKey = '', radioUI = null, amb = { kind: null, level: 0 };
export const own = !OzUI.framedByHub; // true when the farm runs its own radio

export async function installOz({ world, sound }) {
  OzUI.theme();
  document.documentElement.classList.add('oz');
  // The goal banner: always on screen with the HUD; click it to fold the explanation away (remembered).
  const host = $('#ozGoal');
  if (host) {
    goal = OzUI.goal(host, { kicker: 'Your goal', title: '', why: '' });
    let folded = false; try { folded = localStorage.getItem(GKEY) === 'folded'; } catch { /* no storage */ }
    goal.el.classList.toggle('is-collapsed', folded);
    goal.el.setAttribute('tabindex', '0'); goal.el.setAttribute('aria-expanded', String(!folded));
    const remember = () => { const f = goal.el.classList.contains('is-collapsed'); goal.el.setAttribute('aria-expanded', String(!f)); try { localStorage.setItem(GKEY, f ? 'folded' : 'open'); } catch { /* no storage */ } };
    goal.el.addEventListener('click', remember);
    goal.el.setAttribute('role', 'button'); goal.el.setAttribute('aria-label', 'Your goal. Press Enter to show or hide the details');
    goal.el.addEventListener('keydown', e => { if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); e.stopPropagation(); goal.el.click(); } });
  }
  // The radio.
  const radio = OzUI.radio;
  if (own) {
    const tracks = [];
    for (const [id, title] of TRACKS) { try { const u = await Art.streamUrls('music:' + id); if (u.length) tracks.push({ id, title, src: u[0] }); } catch { /* not installed */ } }
    radio.configure({ stations: [{ id: 'kurrajong', name: 'Kurrajong Country', blurb: 'Slow country from the Yarran Valley: the farm\'s own five tunes', tracks }] });
    // The station opens on the title theme the first time it is heard.
    try { if (!localStorage.getItem('ozbot.radio.v1')) radio.idx = 0; } catch { /* no storage */ }
    if (!(BUILD.standalone && !BUILD.external)) radio.setAmbienceSources({ rain: 'assets/audio/ambience/rain-glass.mp3', storm: 'assets/audio/ambience/city-rain.mp3', fire: 'assets/audio/ambience/fire.mp3' });
    // When a drought breaks, the station plays First Rain (the old score's one sting).
    const prev = sound.music.rainBreak.bind(sound.music);
    sound.music.rainBreak = () => { prev(); const i = tracks.findIndex(t => t.id === 'first-rain'); if (i >= 0 && radio.on) { radio.idx = i; radio._play(); radio._emit(); } };
  }
  const slot = $('#ozRadio'); if (slot) radioUI = radio.mount(slot);
  // Weather under the music, from what the farm is showing. Fire wins over rain.
  setInterval(() => {
    if (document.hidden || world.hold) { setAmbience(null, 0); return; }
    const fire = world.atmos ? world.atmos.fire : 0, rain = world.rain || 0, storm = Math.max(world.wxA ? world.wxA.storm : 0, world.monthStorm ? 1 : 0);
    if (fire > 0.2) setAmbience('fire', Math.min(1, 0.35 + fire * 0.65));
    else if (rain > 0.06) setAmbience(storm > 0.3 && rain > 0.3 ? 'storm' : 'rain', Math.min(1, 0.25 + rain));
    else setAmbience(null, 0);
  }, 400);
  addEventListener('pagehide', () => setAmbience(null, 0));
  window.__kdOz = { OzUI, goal: () => goal, ambience: () => amb };
}

/** The weather bed: only talks to the radio when something changes. */
export function setAmbience(kind, level = 0) {
  const l = Math.round(level * 10) / 10;
  if (kind === amb.kind && l === amb.level) return;
  amb = { kind, level: l };
  try { OzUI.radio.ambience(kind, l); } catch { /* the hub's radio has gone away */ }
}

/** Redraw the goal banner from the game (call whenever the HUD refreshes). */
export function syncOz(game) {
  if (!goal) return;
  const G = goalOf(game), key = G.mode + '|' + G.title + '|' + G.kicker;
  if (key !== goalKey) { goalKey = key; goal.set({ kicker: G.kicker, title: G.title, why: G.why, icon: G.icon }); }
  goal.update({ value: G.value, label: G.label, status: G.status });
  goal.el.dataset.status = G.status;
}
