// The browser half of a linked farm: how the game page talks to the OzBot hub when the hub opens it in a frame
// with ?linked=1. Without that in the address this file does nothing, and the game is the standalone game.
//
//   page -> hub   { kd: 'ready' }                      the page has loaded and wants its farm
//                 { kd: 'month-request' }              the player pressed "Finish the month"
//                 { kd: 'month-done', state, report }  the month has been played and its cards answered
//                 { kd: 'state', state }               the player changed something (orders, sales)
//                 { kd: 'exit' }                       "Back to the map"
//   hub -> page   { oz: 'init', state, economy? }      the farm to play (a linked save)
//                 { oz: 'month', economy }             go ahead, with the economy for the month
//                 { oz: 'economy', economy }           (optional) the economy of the month now on the map
//                 { oz: 'blocked', reason, economy? }  not yet: a decision is owed on the map
import { loadFarm, LINK_VERSION } from './adapter.js';
import { watchPage } from './words.js';
import { dressForCattle } from './herd.js';

const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const on = params.has('linked') && typeof window !== 'undefined' && window.parent !== window;

let waiting = null, granted = null, stateTimer = null, onInit = null;
// The month the hub believes the farm is about to play. A month end steps the farm on a month before its cards are
// answered, and the hub only learns of that from 'month-done'. Until then the farm must not send a 'state' (the hub
// would see a farm one month ahead of the map and take it back), so every 'state' is checked against this.
let hubDate = null;
const inSync = game => hubDate !== null && game.nextDate === hubDate;
const send = msg => { try { window.parent.postMessage({ ...msg, link: LINK_VERSION }, '*'); } catch (e) { console.warn('hub link', e); } };
const plain = S => JSON.parse(JSON.stringify(S));

if (on) {
  document.documentElement.classList.add('kd-linked');
  watchPage(document); // a linked farm is a cattle farm: see words.js
  window.addEventListener('message', e => {
    if (e.source !== window.parent) return;
    const d = e.data; if (!d || typeof d !== 'object' || !d.oz) return;
    if (d.oz === 'init' && onInit) { const f = onInit; onInit = null; f(d.state, d.economy); }
    else if (d.oz === 'economy') show(d.economy);
    else if (d.oz === 'month' && !waiting) { if (peeking) { peeking = false; show(d.economy); } }
    else if (d.oz === 'blocked' && !waiting) { if (peeking) { peeking = false; show(d.economy || fromMap()); } }
    else if (d.oz === 'month' && waiting) { const w = waiting; waiting = null; w({ ok: true, economy: d.economy }); }
    else if (d.oz === 'blocked' && waiting) { const w = waiting; waiting = null; w({ ok: false, reason: d.reason }); }
  });
}

/** Ask the hub for the farm to play. Resolves with a LinkedGame. */
export function fetchFarm() {
  return new Promise(res => { onInit = (S, eco) => { const g = loadFarm(S); hubDate = g.nextDate; if (eco) g.previewEconomy(eco); res(g); }; send({ kd: 'ready' }); });
}
// The cash rate, inflation and dollar on the farm's screen are the map's for the month about to be played. The
// farm only receives a month's economy when the month is granted, so between months it asks for a look: the same
// 'month-request', whose answer is only shown, not played. (The hub answers it without changing anything. If a
// decision is owed on the map the answer is 'blocked' and the figures stay as they were until the farm is reopened.)
let peeking = false, viewOf = null;
// When the answer is 'blocked' (a Budget or a Board meeting is owed on the map) it carries no economy unless the
// hub adds one. On the same site the farm can still read the three figures the hub's own bar shows.
const fromMap = () => { try { const s = window.parent.hub.game.snap, n = s.national; return typeof n.cash === 'number' ? { date: s.date, cash: n.cash, cpi: n.cpi, aud: n.aud } : null; } catch { return null; } };
const show = eco => { const v = viewOf; if (!v || !eco) return; const g = v.game(); if (g.linked && g.previewEconomy(eco)) v.redraw(); };
/** Bring the farm's cash rate, inflation and dollar up to the month on the map. `game()` returns the game now on screen. */
export function preview(game, redraw) {
  if (!on) return;
  viewOf = { game, redraw };
  if (waiting || !inSync(game())) return;
  peeking = true; send({ kd: 'month-request', date: game().nextDate, look: true });
}
/** Has the hub already cleared this month? */
export const cleared = game => granted === game.nextDate;
/** Ask the hub whether the month can run. Resolves true once the economy for the month is in the game. */
export function requestMonth(game, ui) {
  if (waiting) return Promise.resolve(false);
  return new Promise(res => {
    waiting = r => {
      if (r.ok) { try { game.setEconomy(r.economy); granted = game.nextDate; res(true); } catch (e) { console.warn(e); ui.toast('The farm and the map are out of step. Go back to the map and open the farm again.', true); res(false); } }
      else { ui.toast(r.reason || 'A decision is waiting for you on the map first.', true); res(false); }
    };
    send({ kd: 'month-request', date: game.nextDate });
  });
}
/** The month is over (cards answered): hand the farm and its report back. */
export function monthDone(game, R) { granted = null; clearTimeout(stateTimer); hubDate = game.nextDate; send({ kd: 'month-done', state: plain(game.S), report: R.link }); }
/** Something changed mid-month. Answers given on month-end cards are not sent here: they go with 'month-done'. */
export function changed(game) { clearTimeout(stateTimer); stateTimer = setTimeout(() => { if (inSync(game)) send({ kd: 'state', state: plain(game.S) }); }, 400); }
/** Back to the map. Leaving in the middle of a month end drops that month: the hub keeps the farm as it stood before it. */
export function exit(game) { clearTimeout(stateTimer); if (inSync(game)) send({ kd: 'state', state: plain(game.S) }); send({ kd: 'exit' }); }
/** Cattle in the paddocks and on the wind, in place of the standalone game's sheep. */
export function dress(world, sound) { if (on) dressForCattle(world, sound); }
