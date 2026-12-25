// The linked farm (js/linked/): the same simulation, fed by a hub economy and run by an autopilot.
// Headless, like the other tests. Usage: node tests/linked-test.mjs
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { openFarm, loadFarm, stepFarm, readEconomy, canOpen, describe, LinkedGame, NORMAL_OUTPUT, cattleWords } from '../js/linked/adapter.js';
import { ACCT } from '../js/sim.js';
import { EVENTS } from '../js/events.js';

// A stand-in for the OzBot hub: Economy Snapshots in the hub's own shape, month i counted from January 2027.
function hubSnapshot(i, o = {}) {
  const y = 2027 + Math.floor(i / 12), m = i % 12, cash = o.cash ?? 4.35;
  return {
    date: `${y}-${String(m + 1).padStart(2, '0')}`, month: i,
    national: { cash, farmRate: cash + 3.4 + (o.stress ?? 0), cpi: o.cpi ?? 2.6, outputGap: 0, aud: o.aud ?? 0.67, wageGrowth: 3.6, consumerConfidence: 100, fuelPrice: 185 },
    region: { state: 'QLD', localConfidence: 98, enso: o.enso ?? 0, weather: { rainfallAnomaly: o.rain ?? 0.2 * Math.sin(i * 1.7), soilMoisture: 0.5, fireDanger: 0 } },
    commodity: { beef: 100, wheat: o.wheat ?? 100, barley: 100, cotton: o.cotton ?? 100 },
    costs: { awardWageStep: m === 6 ? 3.5 : null },
    policy: { programs: [] }, shocks: o.shocks ?? [], headlines: [],
  };
}
const world = { commodity: { wool: 100, lamb: 100, oil: 100, lng: 100 } };
const eco = (i, o) => readEconomy(hubSnapshot(i, o), world);
const hash = S => crypto.createHash('sha256').update(JSON.stringify(S)).digest('hex').slice(0, 16);
const run = (farm, from, months, o) => { let r; for (let i = from; i < from + months; i++) r = stepFarm(farm, eco(i, typeof o === 'function' ? o(i) : o)); return r; };
let n = 0; const test = (name, f) => { f(); n++; console.log('ok  ' + name); };

test('reads a hub snapshot', () => {
  const e = eco(2, { cash: 4.85, aud: 0.68, wheat: 110 });
  assert.equal(e.date, '2027-03'); assert.equal(e.m, 2); assert.equal(e.cash, 4.85); assert.equal(e.aud, 0.68);
  assert.ok(Math.abs(e.px.wheat - 1.1) < 1e-9); assert.equal(e.px.wool, 1); assert.equal(e.px.lamb, 1);
});

test('opens only in March, and refuses the wrong month', () => {
  assert.equal(canOpen(eco(0)), false); assert.equal(canOpen(eco(2)), true);
  assert.throws(() => openFarm({ economy: eco(5) }));
  const farm = openFarm({ seed: 7, economy: eco(2) });
  assert.equal(farm.nextDate, '2027-03');
  assert.throws(() => stepFarm(farm, eco(3)), /out|handed/);
  const r = stepFarm(farm, eco(2));
  assert.equal(r.date, '2027-03'); assert.equal(farm.nextDate, '2027-04');
});

test('the hub owns the economy: cash rate, dollar and world news', () => {
  const farm = openFarm({ seed: 11, economy: eco(2, { cash: 4.85 }) });
  assert.equal(farm.S.macro.cash, 4.85);
  run(farm, 2, 120, i => ({ cash: i < 40 ? 4.85 : 3.1, aud: 0.61 }));
  assert.equal(farm.S.macro.cash, 3.1); assert.equal(farm.S.macro.fx, 0.61);
  for (const id of ['recession', 'oil', 'fxslump', 'tariff', 'strike', 'corridor', 'bumper', 'fert-spike', 'takeover']) assert.ok(!farm.S.ev.seen[id], id + ' must not draw in a linked farm');
  assert.ok(farm.S.news.every(x => !/citing inflation/.test(x.text)), 'the farm\'s own Reserve Bank rule is off');
});

test('runs for decades on autopilot with balanced books', () => {
  for (const seed of [1, 2, 3]) {
    const farm = openFarm({ seed, economy: eco(2) });
    const r = run(farm, 2, 300);
    assert.equal(farm.S.over, false, 'still trading'); assert.equal(farm.S.t, 300);
    const sum = Object.keys(ACCT).reduce((s, a) => s + farm.bal(a), 0);
    assert.ok(Math.abs(sum) < 1, 'ledger balances'); assert.ok(farm.S.flock.ewes > 30 && farm.S.flock.ewes < 260, 'the herd is kept up');
    for (const v of [r.activity, r.output.value, r.finance.cash, r.finance.debt, r.spending.local, r.spending.wages, r.jobs.staff]) assert.ok(Number.isFinite(v));
    assert.ok(r.activity >= -1 && r.activity <= 1);
    assert.ok(r.output.yearValue / farm.S.link.level > NORMAL_OUTPUT * 0.4 && r.output.yearValue / farm.S.link.level < NORMAL_OUTPUT * 2.2, 'output stays in a sane range');
    assert.ok(JSON.stringify(farm.S).length < 200000, 'the save stays small');
  }
});

test('a higher cash rate costs the farm interest', () => {
  const lo = openFarm({ seed: 5, economy: eco(2, { cash: 3 }) }), hi = openFarm({ seed: 5, economy: eco(2, { cash: 7 }) });
  let a = 0, b = 0; for (let i = 2; i < 26; i++) { a += stepFarm(lo, eco(i, { cash: 3 })).finance.interestPaid; b += stepFarm(hi, eco(i, { cash: 7 })).finance.interestPaid; }
  assert.ok(b > a * 1.4, `interest ${Math.round(a)} at 3% against ${Math.round(b)} at 7%`);
});

test('a lower dollar lifts farm-gate prices', () => {
  const a = openFarm({ seed: 5, economy: eco(2, { aud: 0.75 }) }), b = openFarm({ seed: 5, economy: eco(2, { aud: 0.58 }) });
  assert.ok(b.price('wheat') > a.price('wheat') * 1.2);
});

test('a hub drought dries the farm out', () => {
  const wet = openFarm({ seed: 9, economy: eco(2) }), dry = openFarm({ seed: 9, economy: eco(2) });
  const drought = [{ id: 'drought', stage: 'active', severity: 'major', region: 'national' }];
  let a = 0, b = 0; for (let i = 2; i < 14; i++) { a += stepFarm(wet, eco(i)).weather.rain; b += stepFarm(dry, eco(i, { shocks: drought, rain: -0.6 })).weather.rain; }
  assert.ok(b < a * 0.5, `rain ${a} mm against ${b} mm in drought`);
  assert.ok(dry.S.stats.inDrought || dry.S.mods.drought > 0, 'the district is drought-declared');
});

test('saves and loads mid-game without changing the outcome', () => {
  const a = openFarm({ seed: 21, economy: eco(2) }); run(a, 2, 30);
  const b = loadFarm(JSON.parse(JSON.stringify(a.S)));
  assert.ok(b instanceof LinkedGame);
  run(a, 32, 30); run(b, 32, 30);
  assert.equal(hash(a.S), hash(b.S));
  assert.throws(() => loadFarm({ v: 2, t: 3 }));
});

test('describes itself for the hub panel', () => {
  const farm = openFarm({ seed: 3, economy: eco(2) }), d = describe(farm);
  assert.equal(d.date, '2027-03'); assert.ok(d.netWorth > 3e6); assert.equal(d.stock.breeders, 70); assert.ok(d.pastureHa < d.farmedHa * 0.3, 'most of the farm is under crop'); assert.equal(d.stock.kind, 'cattle'); assert.ok(d.inGround.length >= 1);
  assert.equal(d.region.town, 'Dalby'); assert.ok(d.prices.weaner > 700 && d.prices.weaner < 1700, 'a weaner is priced like cattle');
});

test('is a cattle and cropping farm on the Darling Downs', () => {
  const farm = openFarm({ seed: 4, economy: eco(2) }); let wool = 0, summer = 0, winter = 0, sold = 0; const grown = {};
  for (let i = 2; i < 122; i++) {
    const r = stepFarm(farm, eco(i)), m = i % 12;
    if ([11, 0, 1].includes(m)) summer += r.weather.rain; if ([5, 6, 7].includes(m)) winter += r.weather.rain;
    for (const c in r.output.volume.grainT) grown[c] = 1; sold += r.output.volume.cattleSold;
    wool += farm.S.ledger.journal.filter(e => e.t === farm.S.t - 1 && /Wool|Shearing|ewes|lambs/.test(e.d)).length;
    for (const x of [...r.story.news, r.headline || '']) assert.ok(!/sheep|ewes|lambs|wool|canola|Yarran/i.test(x), 'sheep wording in: ' + x);
  }
  assert.equal(wool, 0, 'no wool, shearing, ewes or lambs in the books');
  assert.ok(summer > winter * 1.8, `rain falls in summer here (${summer} mm against ${winter} mm in winter)`);
  assert.ok(sold > 250000, 'cattle are sold every year'); assert.ok(!grown.canola, 'chickpeas, not canola');
  assert.ok(!farm.canSow('wheat', 3) && farm.canSow('wheat', 6), 'wheat goes in from May to July');
  for (const id of ['lambdeal', 'mulesing', 'coldsnap']) assert.ok(!farm.S.ev.seen[id], id + ' is a sheep card');
});

test('rewrites sheep wording for a cattle farm, and is safe to run twice', () => {
  for (const [a, b] of [['Breeding ewes', 'Breeding cows'], ['Lambing', 'Calving'], ['Sheep', 'Cattle'], ['the flock is insured too', 'the herd is insured too'], ['Canola', 'Chickpeas'], ['The Yarran Valley Advocate', 'The Northern Downs Advocate'], ['Kurrajong Downs', 'Kurrajong Downs']]) {
    assert.equal(cattleWords(a), b); assert.equal(cattleWords(b), b);
  }
  assert.ok(!/ewes|rams|shearing/.test(cattleWords('The sheep year: rams join the ewes in March, lambs arrive in August, shearing is in September, older ewes are culled each February, and unsold lambs go to market in April.')));
});

test('grows cotton: priced off the hub, sold in bales, and added to an older save', () => {
  const lo = openFarm({ seed: 6, economy: eco(2, { cotton: 70 }) }), hi = openFarm({ seed: 6, economy: eco(2, { cotton: 140 }) });
  assert.ok(hi.price('cotton') > lo.price('cotton') * 1.7, 'the hub cotton index moves the price');
  assert.ok(lo.canSow('cotton', 9) && !lo.canSow('cotton', 4), 'cotton goes in during October and November');
  const farm = openFarm({ seed: 6, economy: eco(2) }); let bales = '', lint = 0, most = 0;
  for (let i = 2; i < 122; i++) {
    const r = stepFarm(farm, eco(i)); lint += r.output.volume.grainT.cotton || 0;
    most = Math.max(most, farm.S.paddocks.filter(p => p.crop && p.crop.type === 'cotton').length);
    for (const it of farm.report.items) if (/bales of cotton/.test(it.text)) bales = it.text;
  }
  assert.ok(lint > 100, `the manager grows some cotton (${lint} t of lint in ten years)`); assert.equal(most, 1, 'but never more than one paddock at a time');
  assert.match(bales, /\d bales of cotton \(\d\.\d bales\/ha\)/);
  const old = JSON.parse(JSON.stringify(farm.S)); delete old.silo.cotton; delete old.px.cotton; delete old.harvestPolicy.cotton;
  const again = loadFarm(old); run(again, 122, 24); assert.ok(again.S.silo.cotton && again.S.px.cotton.base > 0, 'a save from before cotton gains it');
});

test('two farms in one program do not share anything', () => {
  // The hub can hold more than one game at once (a reloaded save beside the running one).
  const a = openFarm({ seed: 77, economy: eco(2) }), b = openFarm({ seed: 77, economy: eco(2) });
  for (const [i, p] of a.S.paddocks.entries()) assert.notEqual(p.last, b.S.paddocks[i].last, 'paddock history is its own array');
  run(a, 2, 40);
  const fresh = openFarm({ seed: 77, economy: eco(2) }); run(b, 2, 40); run(fresh, 2, 40);
  assert.equal(hash(b.S), hash(a.S)); assert.equal(hash(fresh.S), hash(a.S), 'a farm opened later plays the same');
});

test('refuses a farm saved before the move', () => {
  const farm = openFarm({ seed: 3, economy: eco(2) }), old = JSON.parse(JSON.stringify(farm.S)); old.link.v = 1;
  assert.throws(() => loadFarm(old), /Darling Downs/);
});

test('shows the map\'s cash rate, inflation and dollar for the month about to be played', () => {
  // The page looks at the coming month's economy before it is played, so its gauges match the hub's bar.
  const a = openFarm({ seed: 9, economy: eco(2) }), b = openFarm({ seed: 9, economy: eco(2) });
  run(a, 2, 3); run(b, 2, 3);
  const next = eco(5, { cash: 4.85, cpi: 3.9, aud: 0.71 });
  assert.equal(a.previewEconomy(eco(6, { cash: 9 })), false, 'an economy for another month is ignored'); assert.equal(a.S.macro.cash, 4.35);
  assert.equal(a.previewEconomy(next), true);
  assert.equal(a.S.macro.cash, 4.85); assert.equal(a.S.macro.infl, 3.9); assert.equal(a.S.macro.fx, 0.71);
  assert.equal(a.previewEconomy(next), false, 'nothing moves the second time');
  // It survives the trip to the hub and back as plain JSON, and the month then plays exactly as it would have:
  // same books, and the report still says the Reserve Bank moved.
  const back = loadFarm(JSON.parse(JSON.stringify(a.S)));
  // (Played by hand here. A sale made before the month runs is priced at the dollar on screen, so the manager's
  // own grain sales would differ by the move in the dollar.)
  stepFarm(back, next, { autopilot: false }); stepFarm(b, next, { autopilot: false });
  assert.equal(back.S.link.prev, undefined);
  assert.equal(hash(back.S), hash(b.S), 'looking first does not change the month');
  assert.ok(back.report.news.some(t => /Reserve Bank raised the cash rate to 4\.85%/.test(t)), 'the rise is still reported');
});

test('going broke on a cattle farm: true messages, cows not ewes, and no cards afterwards', () => {
  const broke = (cows, gone) => { const f = openFarm({ seed: 12, economy: eco(2) }); run(f, 2, 2); f.S.flock.ewes = cows; for (const c in f.S.silo) if (f.S.silo[c] && f.S.silo[c].t) { f.S.silo[c].t = 0; f.S.silo[c].v = 0; } const x = f.S.cash + f.S.odLimit + gone; f.post('Test: money gone', [['xRepairs', x], ['cash', -x]]); return f; };
  // A small gap: the bank sells cows (down to the ten breeders the stock screen keeps), and says how many.
  let f = broke(70, 30000); f.setEconomy(eco(4)); let R = f.advance();
  let line = R.items.find(i => /overdraft limit/.test(i.text));
  assert.match(line.text, /forced the sale of \d+ cows/); assert.ok(f.S.flock.ewes < 70 && f.S.flock.ewes >= 10); assert.equal(f.S.over, false);
  // A herd already at its floor and a hole too deep to lend into: receivers, nothing "sold", and no cards after.
  f = broke(10, 2400000); f.S.ev.pending.push('covenant'); f.setEconomy(eco(4)); R = f.advance();
  assert.equal(f.S.ended, 'receivership'); assert.equal(f.S.flock.ewes, 10);
  line = R.items.find(i => /overdraft limit/.test(i.text)); assert.ok(!/forced the sale/.test(line.text), line.text); assert.match(line.text, /receivers/);
  assert.deepEqual(R.events, []); assert.equal(f.S.ins.queue.length, 0);
  // The bank's card never offers to sell no cows.
  const g = openFarm({ seed: 12, economy: eco(2) }), cov = EVENTS.find(e => e.id === 'covenant');
  assert.equal(cov.choices(g).length, 2); assert.match(cov.choices(g)[0].label, /^Sell 21 cows/);
  g.S.flock.ewes = 10; assert.equal(cov.choices(g).length, 1); assert.ok(!/Sell/.test(cov.choices(g)[0].label));
});

test('Darling Downs wording: the district, its agencies and its country', () => {
  for (const [a, b] of [
    ['Seasonal climate outlook, Riverina district', 'Seasonal climate outlook, Darling Downs district'],
    ['Local Land Services', 'Biosecurity Queensland'],
    ['Every New South Wales employer must hold workers compensation insurance.', 'Every Queensland employer must hold workers compensation insurance.'],
    ['SALTBUSH COUNTRY', 'BRIGALOW COUNTRY'],
    ['Premiums will jump, so cover bought at April sowing is cheaper.', 'Premiums will jump, so cover bought at May sowing is cheaper.'],
  ]) { assert.equal(cattleWords(a), b); assert.equal(cattleWords(b), b); }
  const sow = cattleWords('Nothing can be sown in March. Winter crops (wheat, barley, canola) go in from April to June, and sorghum from October to December. Fallow paddocks store rain.');
  assert.match(sow, /chickpeas\) go in from May to July, sorghum from October to December, and cotton in October and November\./);
  const feed = cattleWords('Pasture and stubble can carry about 900 dry sheep equivalents (DSE). The flock needs 700.');
  assert.ok(!/sheep|stock equivalents/.test(feed), feed); assert.match(feed, /DSE, the standard grazing unit \(a cow counts as about ten\)\. The herd needs 700\./);
  const bio = cattleWords('Has classed wool on every board in the valley. Knows the buyers in Melbourne by first name.');
  assert.ok(!/Melbourne|wool|beef on every board/.test(bio), bio);
});

console.log(`PASS linked (${n} tests)`);
