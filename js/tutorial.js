// Marg Kelly, the neighbour, walks the player through the first year and drops in with tips later.
// Steps run in order. t is the game month the step belongs to (0 = March 2027); a step whose month
// has passed is skipped. wait: 'next' (button), 'tab:x', 'pad:x', 'sow', 'input:n', 'lt:x', 'advance',
// or a function polled until it returns true.
import { portraitHtml } from './narrative.js';
import * as Art from './assets.js';
const $ = s => document.querySelector(s);
const money = n => { const a = Math.abs(n); return (n < 0 ? '−' : '') + (a >= 1e6 ? `$${(a / 1e6).toFixed(2)}M` : a >= 1e4 ? `$${Math.round(a / 1e3)}k` : `$${Math.round(a).toLocaleString('en-AU')}`); };

// Marg's drawn SVG portrait was retired in the art overhaul: she now uses the shared portrait frame (assets/characters/marg.webp, monogram until installed).

const sel = s => () => document.querySelector(s);
const inDrawer = s => () => { const d = $('#drawer'); return d && !d.classList.contains('closed') ? d.querySelector(s) : null; };
const dock = id => sel(`#dock [data-id="${id}"]`);

export const STEPS = [
  // March
  { id: 'intro', t: 0, text: () => globalThis.__kdStory ? "Right. I'll walk you through the first year the way your grandfather walked me through mine. You can tell me to hush any time, but I'd stick around until harvest." : "G'day. I'm Marg Kelly. I've run the block next door for forty-one years, so I'll walk you through your first year here. You can skip me any time, but I'd stick around until harvest.", btn: 'Go on' },
  { id: 'where', t: 0, text: g => `Here's what you've got: 1,350 hectares worth about ${money(g.landMarket())}, ${money(g.totalDebt())} owing to the bank and ${money(g.S.cash)} in the account. Sixteen hundred Merino ewes on the hill paddocks, and a crop of sorghum on Red Gum that's nearly ready.` },
  { id: 'look', t: 0, text: () => 'Have a look around first. Drag to spin the farm, scroll or pinch to zoom, and right-drag to slide across. Click any paddock to manage it.' },
  { id: 'hud', t: 0, target: sel('#gauges'), text: () => "That's your scoreboard. Cash is what's in the bank, and it'll dip below zero into the overdraft before harvest. Net worth counts your land at what it would sell for. The cash rate and the Aussie dollar move your costs and your prices." },
  { id: 'todo', t: 0, target: sel('#todo'), text: () => "This is your list for the month. Anything marked Due needs doing before the month's out. Underneath is what's coming up, so nothing sneaks up on you." },
  { id: 'redgum', t: 0, target: sel('#pl-redgum'), wait: 'pad:redgum', show: c => c.ui.selectPaddock('redgum'), enter: c => c.w.focus('redgum', 320), text: () => 'See Red Gum with the sorghum in it? Click on it.' },
  { id: 'crop', t: 0, target: inDrawer('.meter'), text: () => "Every paddock gets a card like this. The sorghum comes off next month. What it earns depends on yield, which comes down to rain and nitrogen, and on the price, which isn't up to you at all." },
  { id: 'markets', t: 0, target: dock('markets'), wait: 'tab:markets', show: c => c.ui.openTab('markets'), text: () => 'Open Markets, down the bottom.' },
  { id: 'price', t: 0, target: inDrawer('.note'), text: () => "You're a price taker. Wheat's priced in US dollars on the world market, then converted and freighted back to your gate. This box shows the sum. The only thing you control is when you sell." },
  { id: 'store', t: 0, target: inDrawer('.list'), enter: c => c.scrollTo('.list'), text: () => 'At harvest everyone sells at once, so prices dip. Store your grain and you can wait for a better price, but it costs about $1.50 a tonne a month. You choose store or sell for each crop here.' },
  { id: 'finish0', t: 0, target: sel('#advance'), wait: 'advance', enter: c => c.ui.closeDrawer(), text: () => "That'll do for March. Press Finish the month and watch it play out. You'll get a report on what happened and any decisions that come up." },
  // April
  { id: 'sow', t: 1, target: sel('#pl-creek'), wait: 'pad:creek', show: c => c.ui.selectPaddock('creek'), enter: c => c.w.focus('creek', 320), text: () => 'April. Time to sow the winter crops. Start with Creek Flat: click it on the map.' },
  { id: 'crops', t: 1, target: inDrawer('.seg'), text: () => "Each button shows the gross margin per hectare: what's left after seed, fertiliser and harvesting. Creek Flat is low and frosty. Canola looks best on paper, but frost hits it hardest." },
  { id: 'n', t: 1, target: inDrawer('#nChart'), wait: 'input:n', btn: 'Skip this', text: () => "This curve is the one that matters: diminishing returns. Drag the nitrogen slider. The first kilos lift the crop a lot and the later ones barely pay for themselves. The note underneath weighs the last 10 kilos' extra grain against what they cost." },
  { id: 'ins', t: 1, target: inDrawer('#insSeg'), enter: c => c.scrollTo('#insSeg'), text: () => "Then cover. Hail is cheap and narrow. Multi-peril pays if your yield falls below 70% of normal, whatever the cause. Buy it now if you want it: premiums jump if the Bureau declares an El Nino in May." },
  { id: 'sowbtn', t: 1, target: inDrawer('[data-act="sow"]'), wait: 'sow', enter: c => c.scrollTo('[data-act="sow"]'), text: () => "When you're happy, press the Sow button. It happens when you finish the month." },
  { id: 'rest', t: 1, target: sel('#todo'), wait: g => g.active().filter(p => !p.crop && !p.order && p.use !== 'pasture').length === 0, btn: "I'll do them later", text: () => 'Now plan Windmill and Back Paddock the same way. Rotation matters: a cereal after canola gets about 12% more, and cereal after cereal loses yield to disease.' },
  { id: 'cash', t: 1, target: sel('#gauges'), text: () => "Sowing that lot costs four or five hundred thousand, and harvest doesn't pay until spring. You'll be in the overdraft for months. That's normal out here, but watch you don't hit the limit." },
  { id: 'finish1', t: 1, target: sel('#advance'), wait: 'advance', enter: c => c.ui.closeDrawer(), text: () => 'Finish April when you are ready.' },
  // May
  { id: 'insur', t: 2, target: dock('insurance'), wait: 'tab:insurance', show: c => c.ui.openTab('insurance'), text: () => "May. Leanne, the insurance broker, has rainfall cover on sale until the end of the month. Open Insurance and have a look at what you're covered for." },
  { id: 'ins2', t: 2, target: inDrawer('.pol .rows'), enter: c => c.scrollTo('.pol .rows'), text: () => "Each policy shows the loss you'd expect in a year without it, beside the premium. The premium's always higher. That gap is the insurer's costs and profit: it's the price of certainty. Insure what would sink you, and carry what wouldn't." },
  { id: 'excess', t: 2, target: inDrawer('.pol .seg'), enter: c => c.scrollTo('.pol .seg'), text: () => 'A bigger excess means a cheaper premium, because you carry the small stuff yourself. Insure the buildings for less than they are worth and every claim gets cut in proportion.' },
  { id: 'register', t: 2, target: inDrawer('.risk'), enter: c => c.scrollTo('.risk'), text: () => "Further down is the risk register: every bad thing that can happen out here, with the real odds. When one hits, Leanne will ask whether you want to claim." },
  { id: 'finish2', t: 2, target: sel('#advance'), wait: 'advance', enter: c => c.ui.closeDrawer(), text: () => 'Finish May when you are done.' },
  // June
  { id: 'fy', t: 3, target: sel('#todo'), text: () => "June's the end of the financial year. On 30 June the books close and the year's profit gets taxed. In a good year, a Farm Management Deposit lets you put money aside before tax. Your insurance renews on 1 July, so look it over." },
  { id: 'finish3', t: 3, target: sel('#advance'), wait: 'advance', text: () => 'Finish June and the books will close.' },
  // July
  { id: 'ledger', t: 4, target: dock('ledger'), wait: 'tab:ledger', show: c => c.ui.openTab('ledger'), text: () => 'The first year of books is done. Open the Ledger.' },
  { id: 'statements', t: 4, target: inDrawer('.tabs'), text: () => "Three statements. The income statement is profit, counted when it's earned rather than when the cash arrives. The balance sheet is what you own and what you owe. The cash flow is where the money actually went. They rarely agree, and the gaps are the lesson." },
  { id: 'journal', t: 4, target: inDrawer('[data-act="lt"][data-v="jr"]'), wait: 'lt:jr', btn: 'Skip this', text: () => 'Click Journal to see every transaction as a debit and a credit. They always balance.' },
  { id: 'finish4', t: 4, target: sel('#advance'), wait: 'advance', enter: c => c.ui.closeDrawer(), text: () => 'Finish July when you are ready. Lambing is next.' },
  // August
  { id: 'sheep', t: 5, target: dock('flock'), wait: 'tab:flock', show: c => c.ui.openTab('flock'), text: () => 'Lambing month. Open Sheep.' },
  { id: 'flock', t: 5, target: inDrawer('.meter'), text: () => 'Watch the feed bar. When pasture cannot carry the flock you hand-feed, and that gets dear in a drought. The lambs are counted on the balance sheet as they grow, well before you sell a single one.' },
  { id: 'people', t: 5, target: dock('people'), wait: 'tab:people', show: c => c.ui.openTab('people'), text: () => 'Busy months need hands. Open People.' },
  { id: 'labour', t: 5, target: inDrawer('.meter'), text: () => "If the work needed is more than the people you've got, sowing runs late and someone gets hurt. Casuals cost more by the hour, but you only pay them when you need them." },
  { id: 'finish5', t: 5, target: sel('#advance'), wait: 'advance', enter: c => c.ui.closeDrawer(), text: () => 'Finish August when you are ready.' },
  // September
  { id: 'fwd', t: 6, target: dock('markets'), wait: 'tab:markets', show: c => c.ui.openTab('markets'), text: () => 'Harvest is close, and nobody knows what prices will do. Open Markets.' },
  { id: 'fwd2', t: 6, target: inDrawer('#fwdCalc'), enter: c => c.scrollTo('#fwdCalc'), text: () => "A forward contract locks in a harvest price now for tonnes you'll deliver later. Lock in some, never all. If the crop comes in short you still have to deliver, and you'll pay to buy grain to make it up. Half to two-thirds of what you expect is plenty." },
  { id: 'finish6', t: 6, target: sel('#advance'), wait: 'advance', enter: c => c.ui.closeDrawer(), text: () => 'Finish September when you are ready.' },
  // October
  { id: 'harvest', t: 7, target: sel('#advance'), wait: 'advance', text: () => "Harvest month. Watch the header go, then read the report: yields, protein grades, and what the market paid. Anything you've forward-sold gets delivered first." },
  // November
  { id: 'biz', t: 8, target: dock('business'), wait: 'tab:business', show: c => c.ui.openTab('business'), text: () => 'With harvest money in the bank, have a look at Business.' },
  { id: 'npv', t: 8, target: inDrawer('.list'), text: () => 'Each investment shows its net present value at your borrowing rate. Positive means it should earn more than the money costs, if the assumptions hold. Payback is simpler, but it ignores everything after the money comes back.' },
  { id: 'home', t: 8, target: dock('homestead'), text: () => "Homestead has the fun stuff. Achievements unlock upgrades for the place. They're purely for looks, and they come out of profit." },
  { id: 'alm', t: 8, target: dock('almanac'), text: () => "And the Almanac keeps every idea you've bumped into, with what it means out here." },
  { id: 'bye', t: 8, keep: true, btn: 'Thanks, Marg', text: () => "That's your first year. You'll be right. I'll lean over the fence if something new comes up. Good luck with it." },
];

// A shorter tour for anyone who turns the tutorial back on after the first year.
export const TOUR = [
  { id: 'tour1', text: () => "Back again? Here's the quick version.", btn: 'Go on' },
  { id: 'tour2', target: sel('#todo'), text: () => 'Your list for the month. Due items need doing before you finish it.' },
  { id: 'tour3', target: sel('#gauges'), text: () => 'Cash, net worth at market value, the cash rate, the dollar and recent rain.' },
  { id: 'tour4', target: sel('#dock'), text: () => 'Every part of the business lives down here: paddocks, sheep, markets, finance, insurance, the ledger, staff, investments, upgrades and the almanac.' },
  { id: 'tour5', target: sel('#advance'), btn: 'Thanks, Marg', text: () => "And when you're done for the month, finish it here." },
];

// One-off tips, shown when the tutorial isn't mid-step.
export const TIPS = [
  { id: 'overdraft', when: g => g.S.cash < 0, target: sel('#gauges'), text: g => `You've dipped into the overdraft. Interest runs at the cash rate plus 4.25%, ${(g.S.macro.cash + 4.25).toFixed(2)}% at the moment, so get back above zero when the harvest money lands.` },
  { id: 'claim', when: g => g.S.ins.log.some(c => c.lodged), text: () => "That was your first claim. Each one costs your no-claims discount and loads the premium for three years, so small ones are often cheaper to pay yourself." },
  { id: 'uninsured', when: g => g.S.ins.log.some(c => !c.covered), target: dock('insurance'), text: () => 'Nobody to send that bill to. Have a look at the risk register in Insurance and decide what you can afford to carry yourself.' },
  { id: 'short', when: g => { const l = g.labourNow(); return l.need > l.supply * 1.03; }, target: dock('people'), text: () => "You're short of hands this month. Book a casual in People, or jobs will slip and someone could get hurt." },
  { id: 'drought', when: g => g.S.mods.drought > g.S.t, text: () => "The district's in drought. Feed gets dear and lamb prices fall as everyone sells stock. Farm Management Deposits can come out early while the declaration lasts." },
  { id: 'ach', when: g => Object.keys(g.S.ach).length > 0, target: dock('homestead'), text: () => "You've unlocked an upgrade. Have a look in Homestead when you've got a minute." },
  { id: 'hard', when: g => g.S.ins.market > 1.12, target: dock('insurance'), text: () => "Insurers have put their prices up across the district after the recent disasters. It'll ease off in time, but your next renewal will sting." },
  { id: 'thin', when: g => g.equityRatio() < 0.56, target: dock('finance'), text: () => "Your equity's getting thin. The bank wants at least 50%, and below 35% they send in the receivers. Pay down debt or build some equity back." },
  { id: 'kelly', when: g => g.S.ev.seen.kelly, text: () => "That's my block. I'm getting too old for it. Buy it or lease it, I'd rather it went to someone who'll look after the soil." },
  { id: 'shop', when: g => g.S.own.shop && g.S.shop.hist.length >= 2, target: dock('business'), text: () => "The shop's trading. Try a few different prices over the months and watch the dots in Business. They'll trace out your demand curve." },
];

export class Coach {
  constructor(ui, world) {
    this.ui = ui; this.w = world; this.el = $('#coach'); this.spot = $('#spot'); this.tip = null; this.hidden = true;
    this.el.querySelector('.c-face').innerHTML = portraitHtml('marg', { size: 120 }); Art.hydrate(this.el);
    this.el.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; const a = b.dataset.c; if (a === 'next') this.next(); if (a === 'show') { const s = this.cur(); s && s.show && s.show(this); } if (a === 'skip') this.skip(); if (a === 'tip') this.dismissTip(); });
    const loop = () => { requestAnimationFrame(loop); this.place(); };
    loop();
    setInterval(() => this.sync(), 300);
  }
  get g() { return this.ui.g; }
  get T() { const S = this.g.S; if (!S.tut) S.tut = { on: S.t === 0, i: 0, tips: {}, tour: false }; return S.tut; }
  list() { return this.T.tour ? TOUR : STEPS; }
  cur() { const T = this.T; return T.on ? this.list()[T.i] : null; }
  start(tourIfLate = true) { const T = this.T; T.on = true; T.i = 0; T.tour = tourIfLate && this.g.S.t > 8; this.entered = null; this.sync(true); }
  skip() { const T = this.T; T.on = false; this.entered = null; this.hide(); this.ui.hooks.changed(); }
  // Called by the interface whenever the player does something.
  notify(type, a) {
    const s = this.cur(); if (!s || this.hidden && type !== 'advance') return;
    const w = s.wait; if (!w || typeof w === 'function') return;
    if (w === type || w === `${type}:${a}`) this.next();
  }
  next() { const T = this.T; T.i++; this.entered = null; if (T.i >= this.list().length) { T.on = false; T.tour = false; this.hide(); } this.ui.hooks.changed(); this.sync(true); }
  blocked() { return !$('#modal').classList.contains('hidden') || this.ui.busy || !$('#title').classList.contains('hidden'); }
  sync(force) {
    if (this.blocked()) return this.hide();
    const T = this.T, g = this.g;
    if (T.on) {
      let s = this.cur();
      while (s && !T.tour && !s.keep && s.t < g.S.t) { T.i++; s = this.cur(); }
      if (!s) { T.on = false; T.tour = false; }
      else if (T.tour || s.t === g.S.t || (s.keep && s.t <= g.S.t)) {
        if (typeof s.wait === 'function' && s.wait(g)) return this.next();
        if (this.entered !== s.id) { this.entered = s.id; s.enter && s.enter(this); this.render(s, false); }
        else if (force || this.hidden) this.render(s, false);
        return;
      }
    }
    // Tips appear only when Marg isn't mid-lesson.
    if (this.tip) { if (this.hidden) this.render(this.tip, true); return; }
    for (const t of TIPS) { if (!T.tips[t.id] && t.when(g)) { this.tip = t; T.tips[t.id] = g.S.t; return this.render(t, true); } }
    this.hide();
  }
  dismissTip() { this.tip = null; this.hide(); this.ui.hooks.changed(); setTimeout(() => this.sync(), 50); }
  scrollTo(q) { setTimeout(() => { const el = document.querySelector('#dBody ' + q); el && el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 120); }
  render(s, isTip) {
    const g = this.g, list = this.list(), i = this.T.i;
    const waiting = !isTip && s.wait && s.wait !== 'next';
    const chapter = isTip ? (globalThis.__kdStory ? 'A word from Gran' : 'A word from next door') : this.T.tour ? 'Quick tour' : `Your first year: ${['March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November'][s.t] || ''}`;
    this.el.querySelector('.c-who span').textContent = chapter;
    this.el.querySelector('.c-text').textContent = s.text(g);
    let b = '';
    if (isTip) b = '<button class="btn small primary" data-c="tip">Got it</button>';
    else {
      if (waiting) { if (s.show) b += '<button class="btn small primary" data-c="show">Show me</button>'; if (s.btn) b += `<button class="btn small" data-c="next">${s.btn}</button>`; }
      else b += `<button class="btn small primary" data-c="next">${s.btn || 'Next'}</button>`;
      if (s.id !== 'bye' && s.id !== 'tour5') b += '<button class="c-skip" data-c="skip">Skip the tutorial</button>';
      b += `<span class="c-step">${i + 1} of ${list.length}</span>`;
    }
    this.el.querySelector('.c-btns').innerHTML = b;
    this.target = s.target || null;
    this.el.classList.remove('hidden'); document.body.classList.add('coaching'); this.hidden = false;
  }
  hide() { if (this.hidden) return; this.el.classList.add('hidden'); this.spot.classList.add('hidden'); document.body.classList.remove('coaching'); this.hidden = true; this.target = null; }
  place() {
    if (this.hidden || !this.target) { this.spot.classList.add('hidden'); return; }
    const el = this.target(); if (!el || !el.offsetParent && el.id !== 'advance') { this.spot.classList.add('hidden'); return; }
    const r = el.getBoundingClientRect(); if (r.width === 0 || r.bottom < 0 || r.top > innerHeight) { this.spot.classList.add('hidden'); return; }
    const p = 6, s = this.spot.style;
    s.left = (r.left - p) + 'px'; s.top = (r.top - p) + 'px'; s.width = (r.width + p * 2) + 'px'; s.height = (r.height + p * 2) + 'px';
    this.spot.classList.remove('hidden');
  }
}
