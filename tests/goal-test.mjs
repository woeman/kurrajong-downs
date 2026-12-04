// The goal banner and the weather chip are read straight from the game: check they follow real state in all
// three games (classic, story, linked to the hub) and never write to it.
//   node tests/goal-test.mjs
import assert from 'node:assert/strict';
import { Game } from '../js/sim.js';
import { goalOf, bankHealth } from '../js/goal.js';
import { aridityOf, weatherOf, conditionsOf } from '../js/country.js';
import { openFarm, stepFarm, readEconomy } from '../js/linked/adapter.js';

let n = 0; const test = (name, f) => { f(); n++; console.log('ok  ' + name); };
const snap = g => JSON.stringify(g.S);

test('classic: the bar is months played out of sixty, and reading it changes nothing', () => {
  const g = Game.create(7, 'Test'); const before = snap(g);
  let G = goalOf(g);
  assert.equal(G.mode, 'classic'); assert.equal(G.value, 0); assert.equal(G.status, 'ok'); assert.match(G.label, /^Month 0 of 60/);
  assert.equal(snap(g), before, 'goalOf must not write to the game');
  for (let i = 0; i < 6; i++) g.advance();
  G = goalOf(g); assert.equal(G.value, 6 / 60); assert.match(G.label, /^Month 6 of 60/); assert.match(G.kicker, /year 1 of 5/);
});

test('the colour follows the bank: equity and the overdraft', () => {
  const g = Game.create(7, 'Test');
  assert.equal(bankHealth(g).status, 'ok');
  g.S.cash = -0.6 * g.S.odLimit; assert.equal(bankHealth(g).status, 'warn'); assert.equal(goalOf(g).status, 'warn');
  g.S.cash = -0.9 * g.S.odLimit; assert.equal(bankHealth(g).status, 'bad');
  g.S.cash = 0; g.S.over = true; g.S.ended = 'receivership';
  const G = goalOf(g); assert.equal(G.status, 'lost'); assert.match(G.title, /bank has taken/);
});

test('classic: finished after sixty months', () => {
  const g = Game.create(11, 'Test'); g.S.t = 60; g.S.over = true; g.S.ended = 'complete';
  const G = goalOf(g); assert.equal(G.value, 1); assert.equal(G.status, 'won'); assert.match(G.label, /^Final rating /);
});

test('story: two years, out of the bank\'s hands', () => {
  const g = Game.create(5, 'Test'); g.S.saga = { ending: null };
  let G = goalOf(g); assert.equal(G.mode, 'story'); assert.match(G.title, /out of the bank's hands until the end of year two/); assert.match(G.kicker, /year one/);
  g.S.t = 18; G = goalOf(g); assert.equal(G.value, 18 / 24); assert.match(G.kicker, /year two/); assert.match(G.label, /^Month 18 of 24/);
  g.S.t = 24; G = goalOf(g); assert.equal(G.value, 1); assert.equal(G.status, 'won');
  g.S.saga.ending = 'sold'; assert.match(goalOf(g).title, /sold on your own terms/);
});

test('linked: the run to the next million of net worth, with the year\'s change', () => {
  const hub = i => readEconomy({ date: (2027 + Math.floor(i / 12)) + '-' + String(i % 12 + 1).padStart(2, '0'), month: i,
    national: { cash: 4.35, farmRate: 7.75, cpi: 2.6, outputGap: 0, aud: 0.67, wageGrowth: 3.6, consumerConfidence: 100, fuelPrice: 185 },
    region: { state: 'QLD', localConfidence: 98, enso: 0, weather: { rainfallAnomaly: 0, soilMoisture: 0.5, fireDanger: 0 } },
    commodity: { beef: 100, wheat: 100, barley: 100, cotton: 100 }, costs: { awardWageStep: null }, policy: { programs: [] }, shocks: [], headlines: [] }, { commodity: { wool: 100, lamb: 100, oil: 100, lng: 100 } });
  const farm = openFarm({ seed: 3, economy: hub(2) });
  let G = goalOf(farm); assert.equal(G.mode, 'linked'); assert.ok(G.value >= 0 && G.value <= 1); assert.match(G.label, /just opened/);
  for (let i = 2; i < 16; i++) stepFarm(farm, hub(i));
  const before = snap(farm); G = goalOf(farm); assert.equal(snap(farm), before);
  const nw = farm.netWorthMarket(); assert.ok(Math.abs(G.value - (nw / 1e6 - Math.floor(nw / 1e6))) < 1e-9, 'bar = share of the way to the next million');
  assert.match(G.label, /(up|down) \d+% in a year/); assert.match(G.title, /nation's economy/);
});

test('conditions: the chip, the showers and the frost come from the rainfall record', () => {
  const g = Game.create(7, 'Test'), S = g.S, mk = (m, mm, o = {}) => { S.climate.rain = [mm]; const a = aridityOf(S, m); return conditionsOf(S, m, a, weatherOf(S, m, a), o); };
  const before = JSON.stringify({ ...S, climate: null });
  let c = mk(6, 120); assert.ok(c.rain > 0.4 && ['rain', 'storm'].includes(c.kind), 'a soaking month rains: ' + c.kind);
  c = mk(6, 30); assert.equal(c.kind, 'frost'); assert.ok(c.frost > 0.4 && c.rain === 0, 'a clear July month is frosty');
  c = mk(0, 40); assert.equal(c.frost, 0, 'no frost in January');
  c = mk(3, 40, { last: { frost: true } }); assert.equal(c.label, 'Hard frost');
  c = mk(0, 2); assert.ok(['dry', 'heat', 'dust', 'drought'].includes(c.kind), 'a dry January: ' + c.kind);
  assert.equal(JSON.stringify({ ...S, climate: null }), before, 'conditionsOf must not write to the game');
});

console.log('PASS goal and weather (' + n + ' tests)');
