// The farm's one big goal, read from the game as it stands: what the banner at the top of the screen says and how
// full its bar is. Pure (no page, no drawing, nothing written to the game), so the same answer can be checked in
// a test. Three games share the farm:
//   - Come Home (story): two years on the place. Keep it out of the bank's hands until the end of year two.
//   - A New Enterprise (classic): five years. Grow what the farm is worth and keep the bank onside.
//   - Linked to the OzBot hub: no last month. Build net worth while the national economy shifts around you.
// The bar is months survived (or, linked, the run to the next million of net worth). Its colour is the bank's
// mood, from the two things the bank acts on in the simulation: equity (a covenant warning under 50%,
// receivership under 35%) and how far into the overdraft limit the cash has gone.
const money = n => { const a = Math.abs(n), s = n < 0 ? '−' : ''; return a >= 1e6 ? s + '$' + (a / 1e6).toFixed(2) + 'M' : s + '$' + Math.round(a / 1e3) + 'k'; };
const pc = x => Math.round(x * 100) + '%';
// What a new classic farm is worth at market value on its first day (the same for every seed; tests/report-test.mjs
// checks it against a fresh game), so the banner starts at +0%.
export const CLASSIC_OPENING_NW = 4429439;

/** The bank's mood: { status: 'ok'|'warn'|'bad', text, equity 0..1, room: share of the overdraft limit still unused 0..1 } */
export function bankHealth(g) {
  const S = g.S, equity = g.equityRatio(), limit = Math.max(1, S.odLimit || 1), used = Math.max(0, -S.cash) / limit, room = Math.max(0, 1 - used);
  const status = equity < 0.42 || used > 0.85 ? 'bad' : equity < 0.5 || used > 0.5 ? 'warn' : 'ok';
  let text = 'Bank content (equity ' + pc(equity) + ')';
  if (status === 'bad') text = equity < 0.42 ? 'Bank close to stepping in (equity ' + pc(equity) + ')' : 'Overdraft nearly spent (' + money(S.cash) + ' of ' + money(-limit) + ')';
  else if (status === 'warn') text = equity < 0.5 ? 'Bank is watching (equity ' + pc(equity) + ')' : 'Deep in the overdraft (' + money(S.cash) + ')';
  return { status, text, equity, room };
}

export function goalOf(g) {
  const S = g.S, bank = bankHealth(g), nw = g.netWorthMarket();
  const lost = S.ended === 'receivership';
  if (g.linked) {
    // No last month, so the bar is the run to the next million of net worth, and the label carries the year's change.
    const step = 1e6, prev = Math.floor(nw / step) * step, next = prev + step;
    const h = S.hist || [], then = h.length >= 12 ? h[h.length - 12].nw : h.length ? h[0].nw : nw, ch = then > 0 ? nw / then - 1 : 0;
    // Under half a per cent either way is "steady", so the banner never reads "down 0%".
    const trend = h.length < 2 ? 'just opened' : (Math.abs(ch) < 0.005 ? 'steady ' : (ch >= 0 ? 'up ' : 'down ') + Math.abs(ch * 100).toFixed(0) + '% ') + (h.length >= 12 ? 'in a year' : 'so far');
    return {
      mode: 'linked', icon: '★', kicker: 'Your goal · Dalby, Darling Downs',
      title: lost ? 'The bank has taken the farm' : "Build the farm's net worth while the nation's economy shifts around you",
      why: 'The Treasurer and the Reserve Bank set your interest rate, the dollar and the prices at the silo. You choose the crops, the herd and the debt. Keep equity above 35% and stay inside the overdraft, or the bank takes over and new owners start again in March.',
      value: lost ? 0 : Math.max(0, Math.min(1, (nw - prev) / step)), status: lost ? 'lost' : ch < -0.05 && bank.status === 'ok' ? 'warn' : bank.status,
      // "next mark", not "of": the mark moves with net worth (down as well as up), so it must not read as a target that got easier.
      label: lost ? 'In receivership' : money(nw) + ' · next mark ' + money(next) + ' · ' + trend, bank,
    };
  }
  const story = !!S.saga, total = story ? 24 : g.gameMonths, t = Math.min(S.t, total), done = S.t >= total || (S.over && !lost);
  const yearTxt = story ? (t < 12 ? 'year one' : 'year two') : 'year ' + Math.min(5, Math.floor(t / 12) + 1) + ' of 5';
  let label = 'Month ' + t + ' of ' + total + ' · ' + bank.text, status = bank.status, title, why;
  if (story) {
    title = "Keep Kurrajong Downs out of the bank's hands until the end of year two";
    why = 'Gran has given you the place for two years. Keep the stock fed, get a crop in and off, and keep equity above 35% and the overdraft inside its limit. Do that and how it ends is yours to choose: stay on, sell up, or leave it listed. Let the debt get away and the bank chooses for you.';
    if (done) { const e = S.saga.ending; title = e === 'sold' ? 'You saw it through, and sold on your own terms' : e === 'leaving' ? 'You saw it through, and left it in good hands' : 'You saw it through. Kurrajong Downs is still yours'; label = 'Two years home · ' + bank.text; status = 'won'; }
  } else {
    const ch = nw / CLASSIC_OPENING_NW - 1;
    title = 'Grow Kurrajong Downs for five years and keep the bank onside';
    why = 'After sixty months the bank rates the farm from AAA down to D. Net worth at market value counts most, then the soil, your name in the district and what you have learned. If equity falls under 35% the bank steps in and it ends early.';
    label = 'Month ' + t + ' of ' + total + ' · ' + money(nw) + ' (' + (Math.round(ch * 100) < 0 ? '−' : '+') + Math.abs(Math.round(ch * 100)) + '%) · ' + bank.text.replace(/ \(equity.*\)$/, '');
    if (done) { let grade = ''; try { grade = g.appraisal().grade; } catch { /* no appraisal */ } title = S.ended === 'sold' ? 'Five years done: you sold the farm' : 'Five years done: the bank has rated the farm'; label = 'Final rating ' + grade + ' · ' + money(nw); status = 'won'; }
  }
  if (lost) { title = 'The bank has taken Kurrajong Downs'; label = 'Receivership in month ' + t + ' · equity ' + pc(bank.equity); status = 'lost'; }
  return { mode: story ? 'story' : 'classic', icon: '★', kicker: 'Your goal · ' + yearTxt, title, why, value: done && !lost ? 1 : t / total, status, label, bank };
}
