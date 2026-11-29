// The title screen: brand, main menu, the new-enterprise sheet, the almanac and settings.
import { CONCEPTS, CATS } from './data.js';
import { CAST, portraitHtml, esc } from './narrative.js';
import * as Art from './assets.js';
import { settingsHtml } from './settings.js';

const $ = s => document.querySelector(s);

export function sheet(html, { wide = false, onClick, onInput } = {}) {
  const el = document.createElement('div'); el.className = 't-sheet';
  el.innerHTML = `<div class="card paper ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(el);
  const close = () => { el.remove(); removeEventListener('keydown', key, true); };
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  addEventListener('keydown', key, true);
  el.addEventListener('click', e => { if (e.target === el) return close(); onClick && onClick(e, close, el); });
  if (onInput) el.addEventListener('input', e => onInput(e, el));
  Art.hydrate(el);
  setTimeout(() => (el.querySelector('input[type=text]') || el.querySelector('button'))?.focus({ preventScroll: true }), 30);
  return { el, close };
}

export function almanacHtml(known = {}) {
  const ids = Object.keys(CONCEPTS), n = ids.filter(k => known[k] !== undefined).length;
  let h = `<div class="report-band" style="height:120px"><div class="art" data-art-keys="branding:almanac"><div class="plate" data-mood="harvest"><div class="sun"></div><div class="trees"></div></div></div></div>`;
  h += `<div class="from">For the Yarran Valley · ${ids.length} entries</div><h1>The Farmer's Almanac</h1><div class="body"><p>Every commerce concept the farm will teach you, and the people you will learn it from.${n ? ` Your saved farm has met <b>${n}</b> of them.` : ''}</p></div>`;
  h += `<h3>Who's who in the valley</h3><div class="cols2" style="column-gap:20px">${Object.entries(CAST).filter(([id]) => id !== 'priya').map(([id, c]) => `<div class="person" style="grid-template-columns:48px minmax(0,1fr)">${portraitHtml(id, { size: 48, cls: 'mini' })}<div><div class="role">${esc(c.role)}</div><div class="t">${esc(c.name)}</div><div class="s">${esc(c.blurb)}</div></div></div>`).join('')}</div>`;
  h += `<h3>Concepts</h3><div class="alm-book">`;
  for (const cat of CATS) {
    h += `<h4>${esc(cat)}</h4>`;
    for (const id of ids.filter(k => CONCEPTS[k][0] === cat)) { const [, t, d] = CONCEPTS[id]; h += `<div class="entry"><b>${esc(t)}</b><span>${esc(d)}</span></div>`; }
  }
  h += `</div><div class="btns" style="margin-top:16px"><button class="btn primary" data-close>Close</button></div>`;
  return h;
}

export function newEnterpriseHtml(name) {
  return `<div class="from">A new enterprise</div><h1>Name the farm</h1><div class="body"><p>You've taken over a 1,350-hectare mixed farm in the Yarran Valley, with a mortgage, a flock of Merinos and five years to prove it can pay its way.</p><p>Grow crops and run sheep, then learn to hedge, borrow, insure, hire, build a brand and read your own balance sheet. The weather will not be fair.</p></div>
    <label class="fld" style="margin:0 0 6px">The name on the gate</label><input type="text" id="nameIn" maxlength="24" value="${esc(name)}" autocomplete="off" aria-label="Farm name">
    <div class="btns" style="margin-top:16px"><button class="btn primary" data-start style="min-height:46px;padding:0 22px">Take on the farm</button><button class="btn" data-close>Not yet</button></div>`;
}

export { settingsHtml };

// Reset progress: one save slot holds the farm (story or classic); settings are separate and kept unless asked.
export function resetHtml(sum) {
  return `<div class="from">Reset progress</div><h1>Start from scratch?</h1><div class="body"><p>This deletes your saved farm${sum ? ` (<b>${esc(sum)}</b>)` : ''}: the story so far, the books, the tutorial and everything the almanac has noted. It can't be undone.</p><p>Your settings stay as they are, unless you tick the box below.</p></div>
    <label class="t-check"><input type="checkbox" id="resetAll"> Also put settings, graphics and sound back to their defaults</label>
    <div class="btns" style="margin-top:16px"><button class="btn danger" data-reset style="min-height:46px;padding:0 22px">Delete my progress</button><button class="btn primary" data-close>Keep my farm</button></div>`;
}
export function replaceHtml(sum) {
  return `<div class="from">A fresh start</div><h1>Replace your saved farm?</h1><div class="body"><p>There's one save slot, and it holds <b>${esc(sum)}</b>. Starting a new farm writes over it.</p></div>
    <div class="btns" style="margin-top:16px"><button class="btn primary" data-go style="min-height:46px;padding:0 22px">Start fresh</button><button class="btn" data-close>Not yet</button></div>`;
}
