// The Darling Downs pack: what makes a linked Kurrajong Downs a cattle and cropping farm near Dalby, Queensland,
// instead of the sheep and wheat farm of the standalone game.
//
// Only a linked farm uses this file. It works by changing the farm's tables (rainfall, crops, a few event cards)
// once, the first time a linked farm is made, and by giving LinkedGame a cattle year in place of the sheep year.
// The saved farm keeps the standalone game's field names so the rest of the game needs no changes:
//
//   S.flock.ewes   breeding cows          S.flock.lambs  this year's calves (weaners once they are six months old)
//   'canola'       chickpeas              px.lamb        a weaner, per head       px.wool   cattle, per kg liveweight
import { CROPS, GRAINS, RAIN_MEAN, PADDOCKS } from '../data.js';
import { HARVEST_MONTH } from '../sim.js';
import { EVENTS } from '../events.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export const REGION = { id: 'darling-downs', name: 'Darling Downs', town: 'Dalby', state: 'Queensland' };

// Long-run rainfall at Dalby (mm): wet summers, dry winters, about 650 mm a year.
const DALBY_RAIN = [88, 76, 58, 32, 36, 34, 32, 26, 32, 62, 74, 96];
// How fast pasture grows each month on summer rain (the standalone farm peaks in spring).
export const PASTURE_GROWTH = [1.25, 1.2, 1.0, 0.8, 0.55, 0.4, 0.4, 0.45, 0.7, 0.95, 1.1, 1.2];
// Winter crops are sown later here, and every crop leans on moisture stored in the soil over a fallow: winter rain
// alone will not grow a crop, so a paddock cropped twice a year yields poorly. Chickpeas take canola's place.
const DOWNS_CROPS = {
  wheat: { sow: [4, 5, 6], grow: 6, yPot: 4.2, water: 370, cost: 330 },
  barley: { sow: [4, 5, 6], grow: 5, yPot: 4.5, water: 330, cost: 305 },
  canola: { name: 'Chickpeas', sow: [4, 5], grow: 5, yPot: 2.0, water: 320, cost: 395, frost: 0.9, colour: '#b9a56a' },
  sorghum: { sow: [9, 10, 11], grow: 5, yPot: 4.8, water: 430, cost: 345 },
};
// Dryland cotton, a crop the standalone farm does not have. Tonnes are tonnes of lint (a bale is 227 kg). It is
// thirsty and dear to grow, so it pays well on a full soil profile in a wet summer and badly in a dry one.
// pilotMax: the most paddocks the manager will put under it at once.
export const COTTON = { name: 'Cotton', season: 'summer', sow: [9, 10], grow: 6, yPot: 0.92, water: 560, cost: 900, frost: 0, cereal: false, colour: '#e8e4d8', pilotMax: 1, pilotMoisture: 42 };
export const COTTON_HARVEST_MONTH = 3;
export const BALE_T = 0.227;
const DOWNS_SOILS = { creek: 'Black alluvial clay', redgum: 'Black cracking clay', windmill: 'Brigalow clay', tophill: 'Red-brown loam', stony: 'Shallow basalt ridge', back: 'Brigalow clay', kelly: 'Grey cracking clay' };
// World prices that mean something different on this farm (US dollars): chickpeas a tonne, a weaner a head,
// cattle a kilogram liveweight. The hub's beef index moves the last two.
export const REGION_PX = { canola: 480, lamb: 760, wool: 2.75, cotton: 1860 };
export const REGION_INDEX = { lamb: 'beef', wool: 'beef' };
// Sheep cards that have no place on a cattle farm.
export const REGION_BLOCKED_EVENTS = ['lambdeal', 'mulesing', 'coldsnap'];
// The farm is cropping first: most of the place is under grain, with a small herd on the roughest paddock.
// (The beef game of the set is the Northern Territory station.) These are the balance knobs.
export const OPENING_COWS = 70;
// Paddocks under crop rotation when the farm opens, besides the standalone game's own. The rest stay pasture.
export const OPENING_CROPPED = { tophill: { last: ['barley', 'wheat'], moisture: 42, sinceHarvest: 4 } };
// The stock screen's buttons, sized for cattle.
export const STOCK_TRADE = { lots: [5, 10, 25], floor: 10, target: [20, 260, 5] };

let applied = false;
/** Switch the farm's tables to the Darling Downs. Safe to call many times. */
export function applyRegion() {
  if (applied) return; applied = true;
  for (let i = 0; i < 12; i++) RAIN_MEAN[i] = DALBY_RAIN[i];
  for (const k in DOWNS_CROPS) Object.assign(CROPS[k], DOWNS_CROPS[k]);
  CROPS.cotton = { ...COTTON }; if (!GRAINS.includes('cotton')) GRAINS.push('cotton'); HARVEST_MONTH.cotton = COTTON_HARVEST_MONTH;
  for (const p of PADDOCKS) if (DOWNS_SOILS[p.id]) p.soilType = DOWNS_SOILS[p.id];
  const cov = EVENTS.find(e => e.id === 'covenant');
  if (cov) cov.choices = g => {
    const n = Math.max(0, Math.min(Math.round(g.S.flock.ewes * 0.3), g.S.flock.ewes - STOCK_TRADE.floor));
    // With the herd already at its floor there are no cows to offer, so the card does not offer any.
    return [
      ...(n >= 1 ? [{ label: `Sell ${n} ${n === 1 ? 'cow' : 'cows'} and put it against the mortgage`, sub: `Raises about $${Math.round(n * g.ewePrice() * 0.96).toLocaleString('en-AU')}`, act: g => { const before = g.S.cash; g.sellEwes(n); g.repay('mortgage', g.S.cash - before); } }] : []),
      { label: 'Tell Diane you\'ll trade out of it', sub: n >= 1 ? 'No change. Risky if the season turns.' : 'The herd is already down to its last breeders, so there are no cows to sell. Risky if the season turns.' },
    ];
  };
}

/** The cattle year, mixed into LinkedGame. */
export const CattleMethods = {
  get stockTrade() { return STOCK_TRADE; },
  get cullRate() { return 0.15; },
  // When the overdraft is blown the bank sells cows down to the breeders the stock screen also keeps back.
  get forcedStock() { return { min: STOCK_TRADE.floor + 5, keep: STOCK_TRADE.floor, name: 'cows' }; },
  ewePrice() { return this.lambPrice() * 1.45; },
  // A cow is about ten dry sheep equivalents. A calf eats little until it is weaned.
  dse() { const f = this.S.flock; return f.ewes * 10 + f.lambs * (f.lambAge < 3 ? 1.5 : f.lambAge < 6 ? 3.5 : 5.5); },
  buyEwes(n) { const pr = this.ewePrice() * 1.04, cost = n * pr; this.S.flock.ewes += n; this.post(`Bought ${n} cows at $${pr.toFixed(0)}`, [['livestock', cost], ['cash', -cost]], 'op:stock'); this.learnAll(['biological-assets']); },
  sellEwes(n) { const f = this.S.flock; n = Math.min(n, f.ewes); if (n <= 0) return; const pr = this.ewePrice() * 0.96, amt = n * pr; f.ewes -= n; this.post(`Sold ${n} cows at $${pr.toFixed(0)}`, [['cash', amt], ['livestock', -amt]], 'op:stock'); this.learn('biological-assets'); },
  sellLambs(n) { const f = this.S.flock; n = Math.min(n, f.lambs); if (n <= 0) return; const pr = this.lambSalePrice() * this.ageFactor(), amt = n * pr; f.lambs -= n; this.S.stats.lambsSold += n; this.post(`Sold ${n} weaners at $${pr.toFixed(0)}`, [['cash', amt], ['livestock', -amt]], 'op:stock'); this.learnAll(['biological-assets', 'accrual-cash']); },
  // Local bids sag while everyone is harvesting: cotton is picked in autumn with the sorghum.
  basis(c, m = this.moy()) { return c === 'cotton' ? ([3, 4, 5].includes(m) ? 13 : 0) + (this.S.mods.portStrike > this.S.t ? 26 : 0) : this.baseBasis(c, m); },
  // Cotton on cotton builds up disease and pests.
  rotF(p, c) { return c === 'cotton' && p.use !== 'pasture' && p.last[0] === 'cotton' ? 0.8 : this.baseRotF(p, c); },
  // Chickpeas fix their own nitrogen, so they yield as if well fertilised whatever was spread.
  expYield(p, c, n, W, m) { return this.baseExpYield(p, c, c === 'canola' ? Math.max(n, 90) : n, W, m); },

  // As in sim.js: `ahead` is 1 for the stock tab (before the month's rain) and 0 in the month step. Burnt country is in here.
  pastureCap(m = this.moy(), ahead = 0) {
    const S = this.S, growth = PASTURE_GROWTH[m];
    const r3 = S.climate.rain.slice(-3).reduce((a, b) => a + b, 0), m3 = [0, 1, 2].reduce((s, i) => s + RAIN_MEAN[(m - ahead - i + 12) % 12], 0);
    const rf = Math.pow(clamp(r3 / m3, 0.25, 1.4), 0.8);
    let cap = 0;
    for (const p of this.active()) {
      const ha = this.meta(p.id).ha;
      if (p.use === 'pasture') cap += ha * 7 * growth * rf * (0.7 + p.soil / 100 * 0.6) * (p.estab > 0 ? 0.3 : 1);
      else if (!p.crop && p.sinceHarvest < 5) cap += ha * 1.8 * rf;
    }
    if (S.mods.burnt > S.t) cap *= 0.45;
    return cap;
  },
  pastureNow() { return { cap: this.pastureCap(this.moy(), 1), demand: this.dse(), burnt: this.S.mods.burnt > this.S.t }; },

  livestockStep(m, R, item, rain, dryness, strain) {
    const S = this.S, f = S.flock;
    const cap = this.pastureCap(m);
    const demand = this.dse(), deficit = Math.max(0, demand - cap);
    R.pasture = { cap, demand };
    if (deficit > 0) {
      let tFeed = deficit * 0.011; const own = Math.min(S.silo.barley.t, tFeed);
      let cost = 0;
      if (own > 0) { const s = S.silo.barley, carry = s.v * own / s.t; s.t -= own; s.v -= carry; this.post(`Fed ${own.toFixed(0)} t of your own barley to cattle`, [['xFeed', carry], ['grain', -carry]]); cost += carry; this.learn('opportunity-cost'); tFeed -= own; }
      if (tFeed > 0) { const c2 = tFeed * (this.price('barley') + 60); this.pay(`Bought ${tFeed.toFixed(0)} t feed grain and hay`, 'xFeed', c2); cost += c2; }
      if (deficit > demand * 0.25) { for (const p of this.active()) if (p.use === 'pasture') p.soil -= 0.5; this.learn('natural-capital'); }
      if (cost > 4000) item(`Hand-feeding: pasture fed ${Math.round(cap / Math.max(1, demand) * 100)}% of the herd's needs`, -cost);
    }
    f.cond = clamp(f.cond + (deficit > demand * 0.3 ? -0.03 : 0.02), 0.82, 1);
    if (S.climate.dam < 0.15) { this.pay('Carting stock water', 'xFeed', 2600); item('The dam is nearly dry. You are carting water for stock.', -2600); }
    this.pay('Animal health and husbandry', 'xStock', f.ewes * 4.2 * S.macro.costIdx);
    // Deaths.
    f.ewes -= Math.round(f.ewes * 0.002 * (deficit > demand * 0.3 ? 2 : 1));
    if (f.lambs > 0) { f.lambAge++; f.lambs = Math.round(f.lambs * 0.997); }
    // Calving.
    if (m === 7) {
      const rate = 0.88 * f.cond * (S.own.shelter ? 1.03 : 1) * (strain > 1.1 ? 0.96 : 1);
      f.lambs = Math.round(f.ewes * rate); f.lambAge = 0;
      item(`Calving: ${f.lambs.toLocaleString()} calves on the ground (${Math.round(rate * 100)}%)`);
      this.learnAll(['biological-assets', 'accrual-cash']);
    }
    // Branding and marking.
    if (m === 9 && f.lambs > 0) { const c = f.lambs * 21 * S.macro.costIdx; this.pay('Branding, marking and vaccines', 'xStock', c); item(`Branded and marked ${f.lambs.toLocaleString()} calves`, -c); }
    // Culling for age (February) and weaner sales (April).
    if (m === 1) { const n = Math.round(f.ewes * this.cullRate); if (n > 0) { const pr = this.ewePrice() * 0.78, amt = n * pr; this.post(`Sold ${n} cull cows`, [['cash', amt], ['livestock', -amt]], 'op:stock'); f.ewes -= n; item(`Sold ${n} older cows as culls`, amt); this.learnAll(['exchange-rate', 'price-taker']); } }
    if (m === 3 && f.lambs > 0) {
      const heifers = Math.round(f.lambs * 0.48), keep = clamp(f.target - f.ewes, 0, heifers);
      f.ewes += keep; f.lambs -= keep;
      const pr = this.lambSalePrice(), amt = f.lambs * pr;
      S.stats.lambsSold += f.lambs;
      if (f.lambs > 0) { this.post(`Sold ${f.lambs} weaners at the ${REGION.town} saleyards`, [['cash', amt], ['livestock', -amt]], 'op:stock'); item(`Kept ${keep} heifers as replacements and sold ${f.lambs} weaners`, amt); }
      f.lambs = 0;
    }
  },

  // The standalone game's stock perils are sheep perils (theft by the truckload, flystrike). Run the rest of the
  // insurance month with the herd out of sight, then the cattle ones.
  perils(m, R, rain) {
    const S = this.S, f = S.flock, cows = f.ewes;
    f.ewes = 0; try { this.basePerils(m, R, rain); } finally { f.ewes = cows; }
    if (f.ewes > 60 && this.chance(0.012)) {
      const n = Math.min(f.ewes - 40, 6 + Math.floor(this.rand() * 14)); f.ewes -= n;
      this.addLoss('livestock', 'theft', 'Stock theft', `${n} cows vanished from a back paddock overnight. Police think a truck and portable yards were used.`, n * this.ewePrice() * 0.96, { payLoss: false });
    }
    if ([10, 11, 0, 1].includes(m) && f.ewes > 30 && this.chance(0.03)) {
      const n = 2 + Math.floor(this.rand() * 5); f.ewes -= n;
      this.addLoss('livestock', 'lightning', 'Lightning strike', `A summer storm killed ${n} cows sheltering along a fence line.`, n * this.ewePrice() * 0.96, { payLoss: false });
    }
    if ([11, 0, 1, 2].includes(m) && rain > RAIN_MEAN[m] * 1.3 && f.ewes > 30 && this.chance(0.14)) {
      const n = 2 + Math.floor(this.rand() * 6), treat = f.ewes * 9; f.ewes -= n;
      this.pay('Treating the herd for three-day sickness', 'xStock', treat);
      this.addLoss('livestock', 'disease', 'Three-day sickness', `A wet, humid month brought mosquitoes and three-day sickness. ${n} cows went down and did not get up, and treating the herd cost $${Math.round(treat).toLocaleString('en-AU')}.`, n * this.ewePrice() * 0.96, { payLoss: false });
    }
  },
};
