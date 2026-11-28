// The edge country's mood: one value, from 0 (a wet run, the farm reads as green farmland) to 1 (a dry run,
// the outback walks in across the property). It is read from what the simulation already tracks (rainfall
// against the long-run mean, the dam and the drought declaration) and never writes to the game or draws
// from its random numbers, so the books are unaffected.
//
// Everything presentational follows it: the 3D world's light, colour and ground cover, which of a pair of
// dry and wet paintings shows, and (through the 'kd:country' event) the music.
import { RAIN_MEAN } from './data.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Rain over the last n months against the mean for those months. The newest entry is last month.
function rainRatio(rain, m, n) {
  const k = Math.min(n, rain.length); if (!k) return 1;
  let got = 0, mean = 0;
  for (let j = 0; j < k; j++) { got += rain[rain.length - 1 - j]; mean += RAIN_MEAN[((m - 1 - j) % 12 + 12) % 12]; }
  return got / Math.max(1, mean);
}

// Seasonal lean: summers read a little more like the outback, winters a little more like farmland.
const SEASON_LEAN = [0.1, 0.1, 0.05, 0, -0.04, -0.08, -0.1, -0.08, -0.06, -0.02, 0.04, 0.08];

export function aridityOf(S, m) {
  const c = S.climate || {}, rain = c.rain || [];
  const r6 = rainRatio(rain, m, 6), r12 = rainRatio(rain, m, 12), r2 = rainRatio(rain, m, 2);
  const dam = c.dam ?? 0.6, drought = S.mods && S.mods.drought > S.t;
  const a = 0.5 - 0.5 * (Math.min(1.8, r6) - 1) - 0.22 * (Math.min(1.8, r12) - 1) - 0.12 * (Math.min(2.5, r2) - 1)
    + 0.3 * (0.55 - dam) + (drought ? 0.22 : 0) + SEASON_LEAN[m];
  return clamp(a);
}

// How much of a dry/wet painting pair shows its wet twin: all of it in a wet run, none in a dry one, a blend between.
export const wetShare = arid => smoothstep(0.64, 0.36, arid);

// Tell the page (paintings, music) where the country stands.
export function announce(S, m, arid) {
  const wet = wetShare(arid);
  try { document.documentElement.style.setProperty('--kd-wet', wet.toFixed(3)); } catch { /* no document */ }
  const detail = { arid, wet, mood: arid > 0.6 ? 'outback' : arid < 0.4 ? 'farmland' : 'edge', drought: !!(S.mods && S.mods.drought > S.t), month: m };
  try { window.dispatchEvent(new CustomEvent('kd:country', { detail })); } catch { /* no window */ }
  if (typeof window !== 'undefined') window.__kdCountry = detail;
  return detail;
}
