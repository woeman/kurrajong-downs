// Things the month report and the stock screen tell the player, checked against the books they come from:
// the feed read-out against the month step, the cash headline against its own lines, sowing against the money
// on hand, and what the report says when the bank steps in. Headless. Usage: node tests/report-test.mjs
import assert from 'node:assert/strict';
import { Game } from '../js/sim.js';
import { CROPS } from '../js/data.js';
import { goalOf, CLASSIC_OPENING_NW } from '../js/goal.js';

let n = 0; const test = (name, f) => { f(); n++; console.log('ok  ' + name); };
const near = (a, b, tol = 1) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
const settle = (g, R) => { while (g.S.ins.queue.length) g.settleClaim(g.S.ins.queue[0].id, true); for (const id of R.events) { g.resolveEvent(id, 0); while (g.S.ins.queue.length) g.settleClaim(g.S.ins.queue[0].id, true); } };

test('feed: the stock screen counts burnt country, as the month step does', () => {
  const a = Game.create(7, 'Test'), b = Game.create(7, 'Test');
  b.S.mods.burnt = 5; // as the story opens, after the January fire
  const clean = a.pastureNow(), burnt = b.pastureNow();
  assert.equal(clean.burnt, false); assert.equal(burnt.burnt, true);
  near(burnt.cap, clean.cap * 0.45, 1e-6);
  // The step and the read-out are one function: with the month's rain in the record they give the same answer
  // (but for the little the soil moved during the month).
  const R = b.advance();
  near(R.pasture.cap / b.pastureCap(R.m), 1, 0.02);
  assert.ok(R.pasture.cap < clean.cap * 0.75, 'the month was fed from burnt country');
});

test('feed: the read-out before the month and the step after it stay close in an ordinary month', () => {
  const g = Game.create(11, 'Test');
  for (let i = 0; i < 12; i++) { const pn = g.pastureNow(); const R = g.advance(); settle(g, R); const r = R.pasture.cap / Math.max(1, pn.cap); assert.ok(r > 0.4 && r < 2.5, `month ${i}: read-out ${pn.cap}, step ${R.pasture.cap}`); }
});

test('month report: the cash headline is the whole month and equals its lines', () => {
  const g = Game.create(20270301, 'Test');
  let R = g.advance(), last = R.cash1; settle(g, R); // cards answered after a report belong to the next month
  for (let i = 0; i < 14; i++) {
    if (i === 1) assert.ok(g.borrow(120000, 5).ok, 'a loan mid-month');
    if (i === 2) g.sellEwes(100);
    if (i === 0 || i === 7) for (const p of g.active()) { if (p.crop || p.order || p.use === 'pasture') continue; const c = Object.keys(CROPS).find(k => g.canSow(k)); if (c) g.orderSow(p.id, c, 60, 'none'); }
    const mid = g.S.cash - last;
    R = g.advance();
    const lines = R.cashBy.reduce((s, [, v]) => s + v, 0);
    near(R.cashM, R.cash1 - last, 0.01);          // the headline is the change since the last report
    near(R.cashM, lines, 2);                      // and the lines add up to it (lines under $1 are left out)
    near(R.pre.cash, mid, 0.01);
    last = R.cash1;
    if (i === 1) assert.ok(R.cashM - (R.cash1 - R.cash0) > 119000, 'the loan drawn mid-month is in the headline');
    settle(g, R);
  }
});

test('month report: profit for the month includes what was booked before the month ran', () => {
  const g = Game.create(5, 'Test'); let R = g.advance(); settle(g, R);
  g.pay('Test expense mid-month', 'xRepairs', 5000);
  R = g.advance();
  near(R.profitMonth, R.profitM - 5000, 0.01);
});

test('sowing: the planned spend is close to what the month charges', () => {
  const g = Game.create(4242, 'Test');
  assert.equal(g.plannedSpend(), 0);
  settle(g, g.advance()); // March: nothing can be sown yet. April opens the winter window.
  let k = 0; for (const p of g.active()) { if (p.crop || p.order || p.use === 'pasture') continue; const c = Object.keys(CROPS).find(x => g.canSow(x)); if (c) { g.orderSow(p.id, c, 80, k++ % 2 ? 'mpci' : 'none'); } }
  assert.ok(k > 0, 'something was ordered');
  const plan = g.plannedSpend(); assert.ok(plan > 10000);
  const R = g.advance(), sown = R.items.filter(i => /^Sowed /.test(i.text));
  assert.equal(sown.length, k, 'every order was sown');
  // Prices move a little when the month runs, before the seed is bought, so the plan is close, not exact.
  near(plan / -sown.reduce((s, i) => s + i.amt, 0), 1, 0.03);
  near(g.headroom(), g.S.cash + g.S.odLimit, 1e-9);
});

test('overdraft: the report only claims a forced sale that happened', () => {
  // Nothing to sell: the bank lends, and the report says so.
  let g = Game.create(7, 'Test'); for (const c in g.S.silo) if (g.S.silo[c] && g.S.silo[c].t) { g.S.silo[c].t = 0; g.S.silo[c].v = 0; }
  g.S.flock.ewes = 300; g.post('Test: money gone', [['xRepairs', 900000], ['cash', -900000]]);
  let R = g.advance(), line = R.items.find(i => /overdraft limit/.test(i.text));
  assert.ok(line, 'the report mentions the overdraft'); assert.ok(!/forced the sale/.test(line.text), line.text); assert.match(line.text, /emergency loan/);
  assert.equal(g.S.over, false);
  // Ewes to sell: the bank sells them, and the report says how many.
  g = Game.create(7, 'Test'); for (const c in g.S.silo) if (g.S.silo[c] && g.S.silo[c].t) { g.S.silo[c].t = 0; g.S.silo[c].v = 0; }
  const ewes = g.S.flock.ewes; const gone = g.S.cash + g.S.odLimit + 60000; g.post('Test: money gone', [['xRepairs', gone], ['cash', -gone]]);
  R = g.advance(); line = R.items.find(i => /overdraft limit/.test(i.text));
  assert.match(line.text, /forced the sale of [\d,]+ ewes/); assert.ok(g.S.flock.ewes < ewes - 50);
});

test('receivership: no warning cards after the bank has taken the farm', () => {
  const g = Game.create(7, 'Test'); for (const c in g.S.silo) if (g.S.silo[c] && g.S.silo[c].t) { g.S.silo[c].t = 0; g.S.silo[c].v = 0; }
  g.S.flock.ewes = 300; g.post('Test: money gone', [['xRepairs', 2600000], ['cash', -2600000]]);
  g.S.ev.pending.push('covenant');
  const R = g.advance();
  assert.equal(g.S.over, true); assert.equal(g.S.ended, 'receivership');
  assert.deepEqual(R.events, [], 'no decision cards'); assert.equal(g.S.ins.queue.length, 0, 'no claim cards'); assert.equal(g.S.ev.pending.length, 0);
  const line = R.items.find(i => /receivers/.test(i.text)); assert.ok(line && !/forced the sale/.test(line.text), line && line.text);
  assert.equal(goalOf(g).status, 'lost');
});

test('goal: a new classic farm starts at +0%, and the appraisal says where it started', () => {
  const g = Game.create(99, 'Test');
  near(g.netWorthMarket(), CLASSIC_OPENING_NW, 1);
  assert.match(goalOf(g).label, /\(\+0%\)/);
  const a = g.appraisal(); assert.equal(a.months, 0); assert.ok(a.h0 > 4e6);
});

test('stock screen: lambs to leave for April replacements', () => {
  const g = Game.create(7, 'Test'), f = g.S.flock;
  f.ewes = 1000; f.target = 1000; g.S.t = 9; // December: the February cull is still ahead
  assert.equal(g.moy(), 11); assert.equal(g.replacementsNeeded(), Math.ceil(1000 * 0.18 / 0.48));
  f.target = 600; assert.equal(g.replacementsNeeded(), 0);
  g.S.t = 12; f.target = 1100; assert.equal(g.moy(), 2); assert.equal(g.replacementsNeeded(), Math.ceil(100 / 0.48)); // March: the cull is done
});

console.log(`PASS report (${n} tests)`);
