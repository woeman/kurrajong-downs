// Story mode: the community slice. The player comes home to the family farm after a bushfire. Marg Kelly,
// their grandmother and the shire's mayor, is holding Yarran together. One autumn of farm work, a few
// neighbours and townsfolk who remember what you do, two damaged shared places (the fire trail along the
// northern boundary and the creek crossing on the track west), a short walk at each, a district meeting
// with real money on the table, and a hot day in December that shows what the choices were worth.
//
// Story mode is allowed to change the economy: its costs and payments go through the ordinary books
// (game.pay / game.earn / game.addLoss). Classic mode never creates S.saga, so its books are untouched.
//
// Writing here is a working draft, written to be replaced by the commissioned script; the structure
// (conditions on what the player did, memories, district state) is what this slice is testing.
import { Game } from './sim.js';
import { CAST, portraitHtml, standing, adjust, record, standingText, standingPips, esc } from './narrative.js';
import { FIRE_TRAIL, CROSSING_TRACK, SITES } from './gfx/sites.js';
import { NORTH_TRACK, RUINS } from './gfx/outback.js';

const $ = s => document.querySelector(s);
const full = n => (n < -0.5 ? '−' : '') + '$' + Math.round(Math.abs(n)).toLocaleString('en-AU');
const paras = t => String(t).split(/\n\n+/).map(p => `<p>${esc(p)}</p>`).join('');

// ---------- The people ----------
const PEOPLE = {
  col: { name: 'Col Brennan', role: 'Neighbour to the north', org: "Brennan's Hill", c: ['#5a4d40', '#33291f'], env: 'boundary-fence', exprs: ['neutral', 'angry', 'friendly'],
    blurb: 'Runs sheep on the saltbush country over the northern boundary. The fire took his hay shed and four hundred ewes, and he was not insured for the shed. Says little, forgets nothing.',
    open: ['Col lifts two fingers off the wheel and pulls over.', 'Col is at the boundary gate, waiting.', "Col doesn't get out of the ute."] },
  kath: { name: 'Kath Dunn', role: 'Neighbour across the creek', org: "Dunn's place", c: ['#4f5848', '#2c3228'], env: 'creek-crossing', exprs: ['neutral', 'pleased', 'concerned'],
    blurb: 'Cattle and a few crop paddocks west of the creek. Runs the school bus roster and keeps a list of who owes whom, written down, in pen.',
    open: ['Kath waves you in and puts the kettle on.', 'Kath rings, list in hand.', 'Kath is polite. She has written something down about you.'] },
  jenny: { name: 'Jenny Tran', role: 'Yarran store and fuel', org: 'Main Street, Yarran', c: ['#5b5046', '#352e27'], env: 'main-street', exprs: ['neutral', 'pleased', 'concerned'],
    blurb: 'Took over the last shop in Yarran from her parents. Post office, fuel bowser, bread on Tuesdays. Every account that goes to the co-op in town is one more reason to shut.',
    open: ['Jenny comes out from behind the counter.', 'Jenny looks up from the post.', 'Jenny serves you and says nothing else.'] },
  ros: { name: 'Ros Harding', role: 'Captain, Yarran fire brigade', org: 'Volunteer', c: ['#5d4a40', '#352a24'], env: 'fire-trail', exprs: ['neutral', 'serious', 'pleased'],
    blurb: 'Has captained the brigade for eleven years and been at every fire in the district for longer. Volunteer, tired, still turning up.',
    open: ['Ros pulls up in the brigade ute.', 'Ros rings from the shed.', 'Ros leaves a message. It is short.'] },
};
const GRAN = { role: 'Your grandmother · Mayor of Yarran Shire', org: 'Kurrajong Downs', blurb: "Your grandmother. Forty-one years on this place and twelve as the shire's mayor. Sharp, warm when she has time, and carrying more of the district than one person can." };

const NEIGHBOUR = { role: CAST.marg.role, org: CAST.marg.org, blurb: CAST.marg.blurb };
// Register the story cast (portraits, standing, almanac) and make Marg the grandmother. Safe to call twice.
export function castStory() {
  for (const [id, p] of Object.entries(PEOPLE)) CAST[id] = { ...p, story: true };
  Object.assign(CAST.marg, GRAN); globalThis.__kdStory = true; document.body.classList.add('story');
}
// Back to the classic cast, where Marg is the neighbour and the story people are not in the valley.
export function castClassic() {
  for (const id of Object.keys(PEOPLE)) delete CAST[id];
  Object.assign(CAST.marg, NEIGHBOUR); globalThis.__kdStory = false; document.body.classList.remove('story');
}
export const isStory = g => !!(g && g.S && g.S.saga);

// ---------- Starting the story ----------
export function newStory(name) {
  castStory();
  const g = Game.create((Date.now() ^ (Math.random() * 1e9)) & 0x7fffffff, name || 'Kurrajong Downs');
  const S = g.S;
  S.saga = {
    v: 1, beat: 'home', done: {}, flags: {}, mem: { marg: [], col: [], kath: [], jenny: [], ros: [] },
    trail: 'blocked', crossing: 'undercut', store: 0.5, storeOpen: true, brigade: 0.4, promise: null, chats: {}, spent: { district: 0 },
  };
  // The fire came through in January: four months of burnt country, and the clean-up already paid for.
  S.mods.burnt = 5;
  g.pay('Fire clean-up, fencing and hay lost in January', 'xRepairs', 42000);
  record(S, { kind: 'setback', h: 'Home after the fire', b: 'The January fire burnt the hill paddocks and the boundary fences. Gran asked you to come home.' });
  return g;
}

function remember(S, who, text) { const m = S.saga.mem[who] || (S.saga.mem[who] = []); m.push({ t: S.t, text }); if (m.length > 8) m.shift(); }
const trust = (S, who) => standing(S, who);
const F = S => S.saga.flags;

// ---------- Conversations ----------
// Each node has lines ([speaker id or '', text]) and choices. A choice can need a condition, change flags,
// standing and memories, spend money, and lead to another node, a walk, or the end.
const C = {};
C.home = {
  cast: 'marg', expr: 'neutral', place: 'The verandah, Kurrajong Downs', title: 'Coming home',
  nodes: {
    start: { lines: g => [['', 'The verandah still smells of smoke when the wind is from the north. Gran has two mugs of tea on the rail and a folder under her arm that she pretends is not for you.'],
      ['marg', "You made good time. Sit. The hill paddocks are black to the fence, but the house came through and so did most of the ewes. Your grandfather's fences didn't."],
      ['marg', `The bank is patient for now. ${full(-g.S.cash)} in the overdraft after the clean-up, and Diane wants a plan by winter.`]],
      choices: [{ label: 'Ask what she needs from you', to: 'needs' }, { label: 'Ask about the district', to: 'district' }] },
    needs: { lines: () => [['marg', "From you? Run this place properly. Keep the sheep alive through autumn and get some feed back on the hill."], ['marg', "From the district, more than I can give it. There's a fire trail along our northern boundary that nobody has touched since January, a crossing on the Dunns' track that the March rain will finish off, and a store in town that won't last the winter if people keep driving past it."]],
      choices: [{ label: 'Ask about the district', to: 'district' }, { label: 'Tell her what you mean to do', to: 'promise' }] },
    district: { lines: () => [['marg', "Col Brennan to the north lost his hay shed and four hundred ewes, and he wasn't insured for the shed. He won't ask anyone for anything, least of all a Kelly. Kath Dunn across the creek keeps the school bus going and a list of who owes whom. Jenny Tran has the store. Ros Harding has the brigade."],
      ['marg', "The Hendersons walked off their place up the north track two droughts ago. You'll see the windmill from the trail. Nobody wants to be the next one."]],
      choices: [{ label: 'Tell her what you mean to do', to: 'promise' }] },
    promise: { lines: () => [['', 'Gran waits. She has always been good at waiting.']],
      choices: [
        { label: "I'll stay the year and see it through with you", sub: 'A promise to her and to the district', set: { promise: 'stay' }, rel: [['marg', 2]], mem: ['marg', 'Promised to stay the year and see it through.'], to: 'stay' },
        { label: "I'll get the farm right first. The district can wait", sub: 'Honest, and she will hold you to it', set: { promise: 'farm' }, rel: [['marg', 0]], mem: ['marg', 'Said the farm comes first.'], to: 'farm' },
        { label: 'Teach me how you hold it all together', sub: 'Learn the district from the person who runs it', set: { promise: 'learn' }, rel: [['marg', 1]], mem: ['marg', 'Asked to learn how the district works.'], to: 'learn' },
      ] },
    stay: { lines: () => [['marg', "Then I'll hold you to it. A year. Long enough for people to see you keep turning up. That's all trust is out here, love. Turning up."]], end: true },
    farm: { lines: () => [['marg', "Fair. A farm that goes under helps nobody. But the fire trail is your boundary as much as Col's, and the crossing is your road as much as Kath's. You'll find the district comes to you whether you go to it or not."]], end: true },
    learn: { lines: () => [['marg', "Ha. Nobody holds it together. You just notice what's about to break and get there first, and you keep your word, so that when you ask, people come. Start with the neighbours. Do what you say."]], end: true },
  },
};
C.strays = {
  cast: 'col', expr: 'neutral', place: 'The northern boundary', title: "Col's ewes are through the fence",
  nodes: {
    start: { lines: () => [['', "Sixty of Col Brennan's ewes are in Top Hill, eating the first green pick you have had since the fire. The boundary fence is down for two hundred metres where it burnt. Col's ute is at the gate."],
      ['col', "They're mine. Fence is gone. Yours or mine, it's gone."]],
      choices: [
        { label: 'Help him muster them back and fix the fence together', sub: 'About $1,800 in wire and posts, and two days of your time', pay: [['Boundary fence repair with Col Brennan', 'xRepairs', 1800]], set: { helpedStrays: 1 }, rel: [['col', 2]], mem: ['col', 'Helped muster his ewes and fix the boundary fence, and split nothing.'], to: 'helped' },
        { label: 'Muster them back, then send him half the fencing bill', sub: 'Fair by the book: $900 each', pay: [['Boundary fence repair, your half', 'xRepairs', 900]], set: { billedCol: 1 }, rel: [['col', -1]], mem: ['col', 'Sent him half the fencing bill the week after the fire.'], to: 'billed' },
        { label: 'Tell him to come and get them', sub: 'Free. Your pasture takes the hit', set: { leftStrays: 1 }, rel: [['col', -1]], mem: ['col', 'Told him to come and get his own sheep.'], to: 'left' },
      ] },
    helped: { lines: () => [['', 'You work the dogs together and say perhaps twenty words in two days. On the second afternoon Col strains the last wire, looks at it, and nods.'], ['col', "Your grandfather would've sent me a bill."]], end: true },
    billed: { lines: () => [['', 'Col pays the invoice in cash, exact, left in your mailbox in an envelope with nothing written on it.']], end: true },
    left: { lines: () => [['col', 'Right.'], ['', 'He gets them out by dark. The fence stays down until you fix it yourself.']], pay: [['Boundary fence repair', 'xRepairs', 1800]], end: true },
  },
};
C.store = {
  cast: 'jenny', expr: 'concerned', place: 'Yarran store', title: 'The last shop in Yarran',
  nodes: {
    start: { lines: g => [['', 'The bread is in, the post is sorted, and there is nobody else in the shop.'],
      ['jenny', "I'll be straight with you, because your Gran was straight with me. Half the district drives past me to the co-op in Wirraway. Fuel's four cents dearer here, I know. But if the farm accounts don't come back, I'm done by spring, and then it's ninety kilometres for a loaf of bread and a parcel."],
      ...(g.S.saga.crossing !== 'repaired' ? [['jenny', "And with the Dunns' crossing out, the bus run and the mail both go the long way, which doesn't help."]] : [])],
      choices: [
        { label: 'Move your fuel and stores account to Jenny', sub: 'About $220 a month dearer than the co-op. The store gets a steady customer', set: { storeAccount: 1 }, rel: [['jenny', 2], ['marg', 1]], mem: ['jenny', 'Moved the farm account to the store.'], to: 'yes' },
        { label: 'Buy what you can here, keep the co-op account', sub: 'No ongoing cost. It helps a little', set: { storeSome: 1 }, rel: [['jenny', 0]], mem: ['jenny', 'Said they would buy what they could.'], to: 'some' },
        { label: "Tell her you can't afford to this year", sub: 'Honest', rel: [['jenny', -1]], mem: ['jenny', "Couldn't afford to switch."], to: 'no' },
      ] },
    yes: { lines: () => [['jenny', "Thank you. I mean it. I'll tell Kath. She's been waiting for someone to go first."]], end: true },
    some: { lines: () => [['jenny', "Every bit helps. It's just that bits don't pay the rent."]], end: true },
    no: { lines: () => [['jenny', "No. I know. Nobody can, this year."]], end: true },
  },
};
C.trail = {
  cast: 'ros', expr: 'serious', place: 'The fire trail, northern boundary', title: 'The fire trail',
  nodes: {
    start: { lines: g => [['ros', "I'm doing the rounds before winter. Your northern boundary trail is the only break between the saltbush and the hill paddocks, yours and Col's. In January it held for an hour, and an hour was enough. Right now it wouldn't hold for ten minutes: there's a tree across it and the culvert's gone."],
      ['ros', "I've asked Col to walk it with you. Be warned."],
      ...(F(g.S).helpedStrays ? [['col', "We fixed the boundary. Might as well look at the trail."]] : F(g.S).billedCol ? [['col', "Hope you're not sending me a bill for walking."]] : [['col', "Let's get it over with."]])],
      choices: [{ label: 'Walk the trail with Col', to: 'walk:trail' }] },
  },
};
C.trailAfter = {
  cast: 'col', expr: 'neutral', place: 'The fire trail, eastern end', title: 'What Col thinks',
  nodes: {
    start: { lines: g => [[ 'col', "Twenty-eight thousand to do it properly. Grader, a new culvert, a contractor to clear the tree. Half of it's mine, by rights."],
      trust(g.S, 'col') >= 1 && !F(g.S).billedCol ? ['col', "I can find my half. Not this month. By the meeting."] : ['col', "And I haven't got half. I haven't got a hay shed. Your Gran'll have a committee for it, I expect."]],
      choices: [{ label: 'Tell him it will go to the district meeting in August', set: { sawTrail: 1 }, to: 'end' }] },
    end: { lines: () => [['', 'Col drives off without waving. Then, at the gate, he lifts two fingers off the wheel.']], end: true },
  },
};
C.crossing = {
  cast: 'kath', expr: 'concerned', place: "The creek crossing, Dunns' track", title: 'The creek crossing',
  nodes: {
    start: { lines: g => [['kath', "The March rain undercut the causeway. The bus won't cross it, the fuel truck won't cross it, and my kids are on the road an extra fifty minutes a day. I've rung the shire four times."],
      ['kath', g.S.saga.flags.storeAccount ? "Jenny says you moved your account to her. Good. That's one of us, then." : "I keep a list of who helps. I'm not saying that to be unkind."]],
      choices: [{ label: 'Walk down and look at it with her', to: 'walk:crossing' }] },
  },
};
C.meeting = {
  cast: 'marg', expr: 'neutral', place: 'Yarran hall', title: 'The district meeting',
  nodes: {
    start: { lines: g => [['', "Thirty people in the hall, the urn going, the honour board from 1919 looking down. Gran chairs it. Col stands at the back by the door. Kath sits at the front with her list."],
      ['marg', "Two items. The northern fire trail, and the Dunns' crossing. The shire has no money until next financial year, and summer is not waiting for next financial year."]],
      choices: [{ label: 'The fire trail first', to: 'trail' }] },
    trail: { lines: g => [['ros', "Twenty-eight thousand to do it properly before November. Fourteen if two of you share it."], ['marg', 'Col? It runs along your fence as much as ours.']],
      choices: [
        { label: 'Offer to split it with Col, $14,000 each', sub: 'Whether he can is up to Col, and to how things stand between you', to: g => (trust(g.S, 'col') >= 1 && !F(g.S).billedCol ? 'splitYes' : 'splitNo') },
        { label: 'Pay for all of it, $28,000', sub: 'The trail is fixed. How Col takes it is another matter', pay: [['Fire trail repair, northern boundary', 'xRepairs', 28000]], act: g => { g.S.saga.trail = 'repaired'; g.S.saga.spent.district += 28000; if (F(g.S).helpedStrays) { adjust(g.S, [['col', 1]]); remember(g.S, 'col', 'Paid for the whole trail. Col said he would pay it back in work.'); g.S.saga.flags.colOwes = 1; } else { adjust(g.S, [['col', -1]]); remember(g.S, 'col', 'Paid for the whole trail in front of the district. Col felt shown up.'); } }, rel: [['ros', 2]], mem: ['ros', 'Paid to repair the northern fire trail.'], to: 'crossing' },
        { label: 'Patch it: clear the tree and fill the washout, $6,000', sub: 'Cheap. It will hold a small fire, not a big one', pay: [['Fire trail patched, northern boundary', 'xRepairs', 6000]], act: g => { g.S.saga.trail = 'patched'; g.S.saga.spent.district += 6000; }, rel: [['ros', 0]], mem: ['ros', 'Patched the trail rather than rebuild it.'], to: 'crossing' },
        { label: 'Ask Gran to push the shire for an emergency grant', sub: '$3,000 for the engineering report. Might be done by summer, might not. Spends her favours', pay: [['Fire trail engineering report for the grant', 'xOther', 3000]], act: g => { g.S.saga.trail = 'grant'; g.S.saga.spent.district += 3000; }, rel: [['marg', -1]], mem: ['marg', 'Asked her to spend her favours on a grant for the trail.'], to: 'crossing' },
      ] },
    splitYes: { lines: () => [['col', "I said I'd find my half. I found it."], ['', 'A murmur goes round the hall. Somebody at the back says "about time", and nobody is sure who they mean.']], pay: [['Fire trail repair, your half', 'xRepairs', 14000]], act: g => { g.S.saga.trail = 'repaired'; g.S.saga.flags.trailSplit = 1; g.S.saga.spent.district += 14000; adjust(g.S, [['col', 2], ['ros', 2]]); remember(g.S, 'col', 'Split the fire trail repair, half each.'); remember(g.S, 'ros', 'Got the trail rebuilt with Col.'); }, to: 'crossing' },
    splitNo: { lines: () => [['col', "I haven't got fourteen thousand. I haven't got a shed."], ['', 'Nobody looks at him. The silence in the hall is the kind that gets remembered.']],
      choices: [
        { label: 'Pay for all of it, $28,000', pay: [['Fire trail repair, northern boundary', 'xRepairs', 28000]], act: g => { g.S.saga.trail = 'repaired'; g.S.saga.spent.district += 28000; adjust(g.S, [['col', -1], ['ros', 2]]); remember(g.S, 'col', 'Paid for the whole trail after he said he could not.'); }, to: 'crossing' },
        { label: 'Patch it for $6,000', pay: [['Fire trail patched, northern boundary', 'xRepairs', 6000]], act: g => { g.S.saga.trail = 'patched'; g.S.saga.spent.district += 6000; }, to: 'crossing' },
        { label: 'Offer to carry his half until after shearing', sub: 'You pay $28,000 now; Col pays back $14,000 in September if he can', pay: [['Fire trail repair, carrying Col\'s half', 'xRepairs', 28000]], act: g => { g.S.saga.trail = 'repaired'; g.S.saga.flags.colLoan = 1; g.S.saga.spent.district += 28000; adjust(g.S, [['col', 2], ['ros', 2]]); remember(g.S, 'col', 'Carried his half of the trail until after shearing.'); }, to: 'crossing' },
      ] },
    crossing: { lines: () => [['kath', "The crossing. Twenty-one thousand. Three properties use it: mine, theirs, and Col's back gate. Seven thousand each."], ['marg', 'Col?']],
      choices: [
        { label: 'Put in your third, $7,000', sub: "If Col doesn't, you and Kath split his share", to: g => (trust(g.S, 'col') >= 2 || (trust(g.S, 'col') >= 1 && F(g.S).trailSplit) ? 'crossAll' : 'crossTwo') },
        { label: 'Offer your tractor, loader and a week of work instead of cash', sub: 'About $3,000 in fuel and wages. Kath has to agree', to: g => (trust(g.S, 'kath') >= 1 ? 'kindYes' : 'kindNo') },
        { label: 'Leave it for the shire next year', sub: 'Free now. The detour and the bus run stay as they are', act: g => { adjust(g.S, [['kath', -2]]); remember(g.S, 'kath', 'Left the crossing for the shire.'); }, to: 'close' },
      ] },
    crossAll: { lines: () => [['col', "Seven. I use the back gate."], ['kath', 'Then that is three of us.']], pay: [['Creek crossing repair, a third share', 'xRepairs', 7000]], act: g => { g.S.saga.crossing = 'repaired'; g.S.saga.spent.district += 7000; adjust(g.S, [['kath', 2], ['col', 1]]); remember(g.S, 'kath', 'Put in a third for the crossing.'); remember(g.S, 'col', 'Paid his third of the crossing.'); }, to: 'close' },
    crossTwo: { lines: () => [['col', "I'll use it when it's fixed. Same as everyone."], ['', 'Kath writes something on her list.']], pay: [['Creek crossing repair, half share (Col did not contribute)', 'xRepairs', 10500]], act: g => { g.S.saga.crossing = 'repaired'; g.S.saga.spent.district += 10500; adjust(g.S, [['kath', 2]]); remember(g.S, 'kath', "Paid half the crossing when Col wouldn't."); remember(g.S, 'col', 'Watched you and Kath pay for the crossing he uses.'); }, to: 'close' },
    kindYes: { lines: () => [['kath', "Done. A loader's worth more than a cheque to me, if you actually turn up with it."]], pay: [['Creek crossing: fuel and wages for a week of works', 'xWages', 3000]], act: g => { g.S.saga.crossing = 'repaired'; g.S.saga.spent.district += 3000; adjust(g.S, [['kath', 2]]); remember(g.S, 'kath', 'Brought the loader and did a week of work on the crossing.'); }, to: 'close' },
    kindNo: { lines: () => [['kath', "No offence, but I need money, not promises. I've had promises."]],
      choices: [
        { label: 'Put in a half share, $10,500', pay: [['Creek crossing repair, half share', 'xRepairs', 10500]], act: g => { g.S.saga.crossing = 'repaired'; g.S.saga.spent.district += 10500; adjust(g.S, [['kath', 1]]); remember(g.S, 'kath', 'Put in half for the crossing.'); }, to: 'close' },
        { label: 'Leave it for the shire', act: g => { adjust(g.S, [['kath', -2]]); remember(g.S, 'kath', 'Left the crossing for the shire.'); }, to: 'close' },
      ] },
    close: { lines: g => [['marg', g.S.saga.trail === 'repaired' && g.S.saga.crossing === 'repaired' ? "Both items carried. I've chaired this meeting for twelve years, and that is the first time that has happened before Christmas." : "That's what we can do. Minutes will show it. Tea's in the urn."]], end: true },
  },
};

// Quick visits from the District record: a few lines that reflect where things stand. Once a month each.
const CHAT = {
  marg: g => { const s = g.S.saga; return [['marg', s.promise === 'stay' ? "You're turning up. People notice. Kath noticed first, which means everyone knows." : s.promise === 'farm' ? "The farm's looking better. Ros says the trail's the next worry. I'm only passing it on." : "Today's lesson: the meeting is decided before the meeting. Go and see people."], ['marg', g.S.cash < -300000 ? 'And watch that overdraft. Diane rings me when she gets nervous, which she should not do, and does.' : 'Have a cup of tea before you go.']]; },
  col: g => [['col', trust(g.S, 'col') >= 2 ? "Ewes are holding up. Yours look all right too. That saltbush is the only thing out here that likes a drought." : trust(g.S, 'col') <= -1 ? 'Busy.' : "Hay's dear. Everything's dear."]],
  kath: g => [['kath', g.S.saga.crossing === 'repaired' ? "The bus is back on the short run. The kids think it's a miracle; I think it's arithmetic." : 'Still the long way round. I have it written down how many hours that is. You do not want to know.']],
  jenny: g => [['jenny', !g.S.saga.storeOpen ? '' : g.S.saga.store > 0.65 ? "Two more farms moved their accounts. I've put bread on Thursdays as well." : g.S.saga.store < 0.35 ? "I've told the post office I might not renew. Don't tell your Gran yet." : "Holding on. Tell your Gran the new fridges are in."]],
  ros: g => [['ros', g.S.saga.trail === 'repaired' ? 'Trail is the best it has been in ten years. I drove it with the tanker last week.' : g.S.saga.trail === 'patched' ? "Patch'll hold a grass fire. Don't ask it to hold a bad day." : 'Every week that trail stays blocked is a week closer to summer.'], ...(g.S.saga.flags.joinedBrigade ? [] : [['ros', "We train the second Sunday. We're short of people under sixty."]])],
};

// ---------- Walks ----------
const WALKS = {
  trail: { with: 'col', path: [[-215, -194], [-170, -196], [-128, -202], [-112, -203], [-70, -201], [-55, -201], [-20, -200], [28, -202], [52, -203], [100, -205], [124, -206]],
    stops: [
      { at: 1, look: [-200, -230], text: "The boundary fence on the north side of the trail is charcoal posts and loose wire for as far as you can see. Col's side is the same.", say: ['col', 'Went through here at about forty k an hour. You could hear it before you saw it.'] },
      { at: 2, look: [SITES.culvert[0], SITES.culvert[1], -1], text: 'The culvert is gone. The pipe lies in two pieces in a gully the March storm cut straight across the trail. No tanker gets past this.', say: ['col', "That's the shire's pipe. Shire's not coming."] },
      { at: 5, look: [RUINS.windmill[0], RUINS.windmill[1], 16], text: "Where the north track crosses the trail you can see up the red road to the Hendersons' old place: the windmill stopped, the verandah down at one end, a pepper tree still green by the back door.", say: ['col', "Ron Henderson walked off in the drought before last. Good bloke. Nobody fixed anything for him either."] },
      { at: 8, look: [SITES.fallenTree[0], SITES.fallenTree[1]], text: 'A big box gum, burnt through at the base, lies right across the trail. It will take a contractor and a day to cut it and drag it clear.', say: ['col', "My father planted that. Well. His father."] },
      { at: 10, look: [SITES.colShed[0], SITES.colShed[1]], text: "From the eastern end you can see Col's place: the house standing, and beside it a square of ash and black posts where the hay shed was.", say: ['col', "Two hundred tonne of hay in that. Wasn't insured. Seemed a waste of money at the time."] },
    ] },
  crossing: { with: 'kath', path: [[-120, 79], [-150, 78], [-172, 77], [-184, 76], [-192, 76], [-200, 76], [-206, 77]],
    stops: [
      { at: 1, look: [-197, 76], text: 'The track down to the creek is scoured to bare clay, with gravel fanned out across the flat where the water came over the top.', say: ['kath', 'It was a metre over the causeway at the peak. I have a photo. I have several photos.'] },
      { at: 3, look: [SITES.gauge[0], SITES.gauge[1]], text: 'The depth gauge leans downstream. Its red marks go up to two metres, and there is flood trash caught at the top of it.', say: ['kath', "The bus driver won't cross if the gauge shows anything at all. Which is fair."] },
      { at: 5, look: [-197, 71], text: 'The causeway slabs have tipped where the water undercut them. One has dropped half a metre. Branches and fence wire are jammed against the downstream side.', say: ['kath', "Twenty-one thousand to fix properly, the contractor says. The shire says next financial year. My kids say they're sick of the bus."] },
    ] },
};

// ---------- Beats: what happens when ----------
// t is the game month the beat opens at (0 = March). Each runs once.
const BEATS = [
  { id: 'home', t: 0, run: (ui, done) => ui.converse('home', done) },
  { id: 'strays', t: 1, run: (ui, done) => ui.converse('strays', done) },
  { id: 'store', t: 2, run: (ui, done) => ui.converse('store', done) },
  { id: 'trail', t: 3, run: (ui, done) => ui.converse('trail', () => ui.converse('trailAfter', done)) },
  { id: 'crossing', t: 4, run: (ui, done) => ui.converse('crossing', done) },
  { id: 'meeting', t: 5, run: (ui, done) => ui.converse('meeting', done) },
  { id: 'firetest', t: 9, run: (ui, done) => ui.fireTest(done) },
];

// The district's month: money that follows from the state of shared things, and the slow drift of the store.
function districtMonth(g) {
  const S = g.S, s = S.saga, m = g.moy(), news = [];
  if (s.crossing !== 'repaired' && S.t >= 1) g.pay('Freight and bus detour while the creek crossing is out', 'xFreight', 650);
  if (s.storeOpen) {
    s.store = Math.max(0, Math.min(1, s.store - 0.025 + (s.flags.storeAccount ? 0.05 : s.flags.storeSome ? 0.015 : 0) - (s.crossing !== 'repaired' ? 0.02 : 0) + (trust(S, 'jenny') >= 2 ? 0.01 : 0)));
    if (s.flags.storeAccount) g.pay('Fuel and stores through the Yarran store (dearer than the co-op)', 'xOther', 220);
    if (s.store < 0.18 && S.t > 3) { s.storeOpen = false; news.push('Jenny Tran has closed the Yarran store. The nearest fuel, bread and post office are now in Wirraway, ninety kilometres away.'); remember(S, 'jenny', 'The store closed.'); record(S, { kind: 'setback', h: 'The Yarran store closed', b: 'Ninety kilometres to Wirraway for fuel and post.' }); }
  } else g.pay('Fuel and stores from Wirraway, ninety kilometres away', 'xOther', 480);
  s.brigade = Math.max(0, Math.min(1, s.brigade + (s.trail === 'repaired' ? 0.06 : s.trail === 'patched' ? 0.02 : 0) + (s.flags.joinedBrigade ? 0.03 : 0) - 0.01));
  // The grant: decided in October.
  if (s.trail === 'grant' && S.t === 7) {
    if (g.rand() < 0.45 + 0.1 * Math.max(0, trust(S, 'marg'))) { s.trail = 'repaired'; news.push("The shire's emergency grant came through. Contractors rebuilt the northern fire trail in a fortnight."); remember(S, 'marg', 'Her grant for the trail came through.'); }
    else { s.trail = 'blocked'; news.push('The emergency grant for the northern fire trail was knocked back. The trail goes into summer as it is.'); remember(S, 'marg', 'Her grant for the trail was knocked back.'); }
  }
  // Shearing in September: reciprocity, in work.
  if (m === 8) {
    if (s.flags.colLoan) { if (trust(S, 'col') >= 2) { g.earn("Col Brennan repaid his half of the fire trail", 'revOther', 14000); news.push('Col Brennan left an envelope in the mailbox: fourteen thousand dollars, exact.'); remember(S, 'col', 'Paid back his half of the trail after shearing.'); } else { news.push('Col says he cannot pay his half of the trail this year.'); } s.flags.colLoan = 0; }
    if (trust(S, 'col') >= 2 || s.flags.colOwes) { g.earn("Col's crew worked your shearing in exchange", 'revOther', 4200); news.push("Col and his son turned up for your shearing without being asked. Labour swap, he says. That's four thousand dollars you didn't spend on a contract crew."); s.flags.colOwes = 0; }
  }
  for (const n of news) g.news(n, 'district');
  return news;
}

// Run the story after a month's events. done() continues the month's flow.
export function runStory(g, ui, done) {
  if (!isStory(g)) return done();
  const s = g.S.saga;
  if (g.S.t > 0 && s.lastMonth !== g.S.t) { s.lastMonth = g.S.t; districtMonth(g); ui.w.setSites?.({ trail: s.trail === 'grant' ? 'blocked' : s.trail, crossing: s.crossing }); }
  const due = BEATS.filter(b => !s.done[b.id] && g.S.t >= b.t);
  const next = () => { const b = due.shift(); if (!b) { ui.hooks.changed(); ui.refresh(); return done(); } s.done[b.id] = 1; s.beat = b.id; b.run(ui, () => { ui.w.setSites?.({ trail: s.trail === 'grant' ? 'blocked' : s.trail, crossing: s.crossing }); ui.runClaims(next); }); };
  next();
}

// ---------- The interface: conversations, walks, the fire, the district record ----------
export function installStory(UI) {
  const P = UI.prototype;

  P.converse = function (id, done, node = 'start') {
    const g = this.g, conv = C[id]; if (!conv) return done();
    const show = (key, first) => {
      const n = conv.nodes[key], lines = typeof n.lines === 'function' ? n.lines(g) : n.lines || [];
      (n.pay || []).forEach(([d, x, a]) => g.pay(d, x, a)); n.act && n.act(g);
      const chs = n.end ? [] : (n.choices || []).filter(c => !c.if || c.if(g));
      const body = lines.filter(([, t]) => t).map(([who, t]) => who ? `<p class="line"><b>${esc(CAST[who]?.name.split(' ')[0] || '')}</b> ${esc(t)}</p>` : `<p class="narr">${esc(t)}</p>`).join('');
      const v = conv.cast !== 'marg' ? standing(g.S, conv.cast) : 0, opener = first && CAST[conv.cast]?.open ? CAST[conv.cast].open[v >= 2 ? 0 : v <= -2 ? 2 : 1] : '';
      const dossier = `<div class="scene"><span>${esc(conv.place)}</span><span>${g.label()}</span></div><h1 id="encTitle">${esc(conv.title)}</h1>${opener ? `<p class="opener">${esc(opener)}</p>` : ''}<div class="body talk">${body}</div>${chs.length ? this.choicesHtml(chs) : `<div class="btns" style="margin-top:18px"><button class="btn primary" data-act="modalNext">Continue</button></div>`}`;
      if (first) {
        const html = `<div class="backdrop"><div class="art" data-art-keys="${[`env:${conv.env || CAST[conv.cast]?.env}`].join('|')}"></div></div><div class="veil"></div><div class="bars"></div><div class="stage">${this.whoCol(conv.cast, conv.expr)}<div class="dossier paper">${dossier}</div></div>`;
        this.encOpen(html, { cls: 'minor story' });
      } else this.encSwap(dossier);
      this.refresh();
      if (n.end) { this.onNext = () => { this.encClose(); this.hooks.changed(); done(); }; this.onChoice = null; return; }
      if (!chs.length) { const to = typeof n.to === 'function' ? n.to(g) : n.to; this.onChoice = null; this.onNext = () => (to && conv.nodes[to] ? show(to, false) : (this.encClose(), this.hooks.changed(), done())); return; }
      this.onNext = null;
      this.onChoice = i => {
        const c = chs[i]; if (!c) return;
        if (c.set) Object.assign(F(g.S), c.set); if (c.set?.promise) g.S.saga.promise = c.set.promise;
        (c.pay || []).forEach(([d, x, a]) => g.pay(d, x, a)); c.act && c.act(g);
        if (c.rel) adjust(g.S, c.rel); if (c.mem) remember(g.S, c.mem[0], c.mem[1]);
        this.hooks.changed();
        const to = typeof c.to === 'function' ? c.to(g) : c.to;
        if (to && to.startsWith('walk:')) { this.encClose(true); this.walkScene(to.slice(5), () => done()); return; }
        if (!to || to === 'end') { this.encClose(); done(); return; }
        show(to, false);
      };
    };
    show(node, true);
  };

  P.walkScene = function (id, done) {
    const W = WALKS[id], g = this.g, who = CAST[W.with];
    const card = document.createElement('div'); card.id = 'walkCard'; card.className = 'paper'; document.body.appendChild(card);
    const hint = document.createElement('div'); hint.id = 'walkHint'; hint.textContent = 'Walking. Drag to look around.'; document.body.appendChild(hint);
    this.closeDrawer();
    this.w.walkStart(W.path, W.stops, (i, last, resume) => {
      const st = W.stops[i];
      card.innerHTML = `<div class="from">${esc(id === 'trail' ? 'The fire trail' : 'The creek crossing')} · ${i + 1} of ${W.stops.length}</div><p class="narr">${esc(st.text)}</p>${st.say ? `<p class="line"><b>${esc(CAST[st.say[0]].name.split(' ')[0])}</b> ${esc(st.say[1])}</p>` : ''}<div class="btns"><button class="btn primary" id="walkOn">${last ? 'Head back' : 'Walk on'}</button></div>`;
      card.classList.add('show');
      const b = card.querySelector('#walkOn'); b.focus({ preventScroll: true });
      b.onclick = () => { card.classList.remove('show'); this.sound?.click?.(false); resume(); };
    }).then(() => {
      card.remove(); hint.remove();
      g.S.saga.flags['walked_' + id] = 1; remember(g.S, W.with, id === 'trail' ? 'Walked the fire trail together.' : 'Walked down to the crossing together.');
      adjust(g.S, [[W.with, 1]]); this.hooks.changed(); this.refresh();
      if (id === 'crossing') this.converse('crossingAfter', done); else done();
    });
  };

  // December: a hot northerly, and a fire in the saltbush. What the trail and the brigade are worth.
  P.fireTest = function (done) {
    const g = this.g, S = g.S, s = S.saga;
    let risk = 0.6; if (s.trail === 'repaired') risk -= 0.38; else if (s.trail === 'patched') risk -= 0.14;
    risk -= 0.18 * s.brigade; if (trust(S, 'col') >= 2) risk -= 0.08; if (s.flags.joinedBrigade) risk -= 0.05;
    risk = Math.max(0.04, Math.min(0.9, risk));
    const burnt = g.rand() < risk, colHelped = trust(S, 'col') >= 2;
    let text;
    if (!burnt) {
      text = s.trail === 'repaired'
        ? `A dry lightning storm on the sixteenth started a fire out past the Hendersons' place. It ran south through the saltbush on a hot northerly and hit the northern fire trail at four in the afternoon. Ros had two tankers on the trail${colHelped ? ', and Col was already there with his own unit, backburning off the new culvert,' : ''} and it stopped there. It did not cross.`
        : `A dry lightning storm on the sixteenth started a fire out past the Hendersons' place. The wind swung south-west before it reached the boundary, and it burnt out in the saltbush. ${s.trail === 'patched' ? "Ros says the patched trail might have held. Might." : "Ros drove the blocked trail the next morning and didn't say anything at all."}`;
      remember(S, 'ros', 'The trail held in December.'); adjust(S, [['ros', 1]]);
      if (colHelped) { adjust(S, [['col', 1]]); remember(S, 'col', 'Stood on the trail together in December.'); }
      record(S, { kind: 'milestone', h: 'The fire stopped at the trail', b: 'December, a hot northerly. The northern boundary held.' });
    } else {
      const k = s.trail === 'patched' ? 0.6 : 1, amt = (70000 + g.rand() * 90000) * k;
      g.addLoss('property', 'fire', 'Fire through the northern boundary', `The fire crossed the ${s.trail === 'patched' ? 'patched' : 'blocked'} trail and ran through Top Hill and Windmill paddocks before the brigade held it at the yards. Fences, the hay stack and a run of troughs are gone.`, amt, { cat: 0.04 });
      S.mods.burnt = Math.max(S.mods.burnt || 0, S.t + 4);
      text = `A dry lightning storm on the sixteenth started a fire out past the Hendersons' place. It ran south through the saltbush on a hot northerly and crossed the northern fire trail ${s.trail === 'patched' ? 'where the patch gave way' : 'at the fallen tree'}. Ros and the brigade held it at your yards. The hill paddocks are black again.`;
      remember(S, 'ros', 'The fire crossed the trail in December.');
      record(S, { kind: 'setback', h: 'The fire crossed the trail', b: 'December. The hill paddocks burnt again.' });
    }
    const html = `<div class="backdrop"><div class="art" data-art-keys="event:fire|env:fire-trail"></div></div><div class="veil"></div><div class="bars"></div><div class="stage">${this.whoCol('ros', burnt ? 'serious' : 'pleased')}<div class="dossier paper"><div class="scene"><span>The northern boundary</span><span>${g.label()}</span></div><h1 id="encTitle">A hot northerly</h1><div class="body">${paras(text)}</div><div class="btns" style="margin-top:18px"><button class="btn primary" data-act="modalNext">Continue</button></div></div></div>`;
    this.encOpen(html, { cls: 'major story', scene: 'fire', shot: [[-40, 46, -30], [-60, 0, -200]] });
    this.onNext = () => { this.encClose(); this.hooks.changed(); this.runClaims(() => this.storyEpilogue(burnt, done)); };
  };

  P.storyEpilogue = function (burnt, done) {
    const g = this.g, S = g.S, s = S.saga, name = id => CAST[id].name.split(' ')[0];
    const place = { repaired: 'rebuilt', patched: 'patched', blocked: 'still blocked', grant: 'waiting on the grant' }[s.trail];
    const rows = [
      ['The farm', `${full(S.cash)} in the bank. ${burnt ? 'Burnt again in December.' : 'Came through December.'} ${full(s.spent.district)} spent on shared things this year.`],
      ['Col Brennan', `${standingText('col', trust(S, 'col'))} ${(s.mem.col || []).slice(-2).map(m => m.text).join(' ')}`],
      ['Kath Dunn', `${standingText('kath', trust(S, 'kath'))} ${(s.mem.kath || []).slice(-1).map(m => m.text).join(' ')}`],
      ['The district', `Fire trail ${place}. Creek crossing ${s.crossing === 'repaired' ? 'repaired' : 'still undercut'}. The store ${s.storeOpen ? (s.store > 0.55 ? 'is holding on, just' : 'is struggling') : 'has closed'}. Brigade readiness ${Math.round(s.brigade * 100)}%.`],
    ];
    const gran = s.promise === 'stay' ? "You stayed. That's the whole of it, really. Next year I'm going to ask you to take the bushfire committee, and you're going to say yes." : s.promise === 'farm' ? "You said the farm first, and you meant it, and the farm's still here. The district noticed what you did anyway. It always does." : "So. What did you learn? Don't tell me. Tell Kath. She'll write it down.";
    const html = `<div class="backdrop"><div class="art" data-art-keys="env:verandah"></div></div><div class="veil"></div><div class="bars"></div><div class="stage">${this.whoCol('marg', 'smiling')}<div class="dossier paper"><div class="scene"><span>The verandah</span><span>${g.label()}</span></div><h1 id="encTitle">The end of the first year's story</h1><p class="line"><b>Marg</b> ${esc(gran)}</p><div class="facts">${rows.map(([l, v]) => `<div><span class="l">${esc(l)}</span><span class="v" style="font-weight:400">${esc(v)}</span></div>`).join('')}</div><p class="cap">The story slice ends here. The farm and the district carry on, and everything you did stays remembered in the District record.</p><div class="btns" style="margin-top:14px"><button class="btn primary" data-act="modalNext">Back to the farm</button></div></div></div>`;
    s.complete = 1; record(S, { kind: 'milestone', h: 'A year home', b: rows[3][1] });
    this.encOpen(html, { cls: 'minor story' });
    this.onNext = () => { this.encClose(); this.hooks.changed(); done(); };
  };

  // The District record: the shared places, and the people with what they remember.
  P.tab_district = function () {
    const g = this.g, S = g.S, s = S.saga;
    if (!s) return ['The district', '', '<p>The district record belongs to story mode.</p>'];
    const st = (l, v, c, note) => `<div class="item"><div><div class="t">${esc(l)}</div><div class="s">${esc(note)}</div></div><div class="x ${c}">${esc(v)}</div></div>`;
    const trailTxt = { blocked: ['Blocked', 'neg', 'A burnt tree across it and the culvert washed out. A tanker cannot get through.'], patched: ['Patched', '', 'Tree cleared and washout filled. It will hold a small fire.'], repaired: ['Rebuilt', 'pos', 'Graded, a new culvert, signed, and a tank for the brigade.'], grant: ['Grant pending', '', 'Waiting on the shire. Decided in October.'] }[s.trail];
    let h = `<h3>Shared places</h3><div class="list">${st('Northern fire trail', ...trailTxt)}${st('Creek crossing, Dunns\' track', s.crossing === 'repaired' ? 'Repaired' : 'Undercut', s.crossing === 'repaired' ? 'pos' : 'neg', s.crossing === 'repaired' ? 'The bus and the fuel truck are back on the short run.' : 'Closed to the bus and trucks. Freight and the school run go the long way ($650 a month to you).')}${st('Yarran store', s.storeOpen ? (s.store > 0.6 ? 'Holding on' : s.store > 0.35 ? 'Struggling' : 'Close to shutting') : 'Closed', s.storeOpen ? (s.store > 0.6 ? 'pos' : s.store > 0.35 ? '' : 'neg') : 'neg', s.storeOpen ? 'Fuel, post and bread. Depends on farm accounts and on the crossing.' : 'Fuel and post now come from Wirraway, ninety kilometres away.')}${st('Fire brigade', Math.round(s.brigade * 100) + '% ready', s.brigade > 0.6 ? 'pos' : s.brigade < 0.35 ? 'neg' : '', 'Volunteers, a tanker and the trails they can reach.')}</div>`;
    h += `<h3>People</h3><div class="list">`;
    for (const id of ['marg', 'col', 'kath', 'jenny', 'ros']) {
      const c = CAST[id], v = standing(S, id), mem = (s.mem[id] || []).slice(-3).reverse(), chatted = s.chats[id] === S.t;
      h += `<div class="item person" style="grid-template-columns:52px minmax(0,1fr)">${portraitHtml(id, { size: 52, cls: 'mini' })}<div><div class="t">${esc(c.name)} <span class="s">${esc(c.role)}</span></div>${id !== 'marg' ? `<div class="s">${standingText(id, v)} ${standingPips(v)}</div>` : ''}${mem.length ? `<ul class="mem">${mem.map(m => `<li>${esc(m.text)}</li>`).join('')}</ul>` : `<div class="s">${esc(c.blurb)}</div>`}<div class="btns" style="margin-top:6px"><button class="btn small" data-act="storyChat" data-id="${id}" ${chatted || this.busy ? 'disabled' : ''}>${chatted ? 'Seen this month' : id === 'marg' ? 'Sit with Gran' : 'Call in'}</button>${id === 'jenny' && s.storeOpen && !s.flags.storeAccount ? `<button class="btn small" data-act="storyStore">Move your account to the store</button>` : ''}${id === 'ros' && !s.flags.joinedBrigade ? `<button class="btn small" data-act="storyBrigade">Join the brigade</button>` : ''}</div></div></div>`;
    }
    h += `</div><p class="cap">People remember what you do, not only what you say. Standing here changes what they will agree to.</p>`;
    return ['The district', 'Yarran and the neighbours', h];
  };
  P.storyAct = function (a, d) {
    const g = this.g, s = g.S.saga; if (!s || this.busy) return;
    if (a === 'storyChat') {
      const id = d.id; s.chats[id] = g.S.t;
      const lines = CHAT[id](g).filter(([, t]) => t);
      C._chat = { cast: id, expr: 'neutral', place: id === 'marg' ? 'The kitchen, Kurrajong Downs' : id === 'jenny' ? 'Yarran store' : id === 'ros' ? 'The brigade shed' : id === 'kath' ? "Dunns' kitchen" : 'The boundary gate', title: id === 'marg' ? 'A cup of tea with Gran' : `Calling in on ${CAST[id].name.split(' ')[0]}`, nodes: { start: { lines: () => lines, end: true } } };
      this.converse('_chat', () => { if (this.tab === 'district') this.render(); else this.openTab('district'); });
      if (id !== 'marg' && trust(g.S, id) < 1 && !(s.mem[id] || []).some(m => m.text.startsWith('Called in'))) { adjust(g.S, [[id, 1]]); remember(g.S, id, 'Called in to see how they were going.'); }
      return;
    }
    if (a === 'storyStore') { s.flags.storeAccount = 1; adjust(g.S, [['jenny', 2]]); remember(g.S, 'jenny', 'Moved the farm account to the store.'); this.toast('Your fuel and stores account now goes through the Yarran store.'); this.hooks.changed(); this.render(); return; }
    if (a === 'storyBrigade') { s.flags.joinedBrigade = 1; adjust(g.S, [['ros', 2]]); remember(g.S, 'ros', 'Joined the brigade. Second Sundays.'); s.brigade = Math.min(1, s.brigade + 0.1); g.pay('Brigade training: a day a month of your time', 'xWages', 400); this.toast('You joined the Yarran brigade.'); this.hooks.changed(); this.render(); }
  };
}

C.crossingAfter = {
  cast: 'kath', expr: 'neutral', place: 'The creek crossing', title: "Kath's list",
  nodes: { start: { lines: g => [['kath', "It's going to the district meeting in August. Your Gran's chairing. I'd like to walk in knowing who's with me."]],
    choices: [
      { label: "Tell her you'll back a shared repair", set: { backedCrossing: 1 }, rel: [['kath', 1]], mem: ['kath', 'Said they would back a shared repair of the crossing.'], to: 'end' },
      { label: "Tell her you'll decide at the meeting", to: 'end' },
    ] } },
};
// Walk paths reach into the 3D world; keep them in sync with the scenery.
export { FIRE_TRAIL, CROSSING_TRACK, NORTH_TRACK };
