// Story mode: the community slice. The player comes home to Kurrajong Downs eight months after the January
// fire. Marg Kelly, their grandmother and the shire's mayor, is holding Yarran together. One year of farm
// work, neighbours and townsfolk who remember what you do (the cast is docs/CAST.md), two damaged shared
// places (the ridge fire trail along the northern boundary with the Pappas place, and the Carrow Road
// crossing over the creek), a short walk at each, a district meeting with real money on the table, and a hot
// day in December that shows what the choices were worth.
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

const full = n => (n < -0.5 ? '−' : '') + '$' + Math.round(Math.abs(n)).toLocaleString('en-AU');
const paras = t => String(t).split(/\n\n+/).map(p => `<p>${esc(p)}</p>`).join('');

// ---------- The people (docs/CAST.md) ----------
// Gus already lives in the classic game as the neighbour over the eastern boundary; story mode gives him the
// CAST.md version. The rest are story-mode people.
const PEOPLE = {
  gus: { name: 'Gus Pappas', role: 'Neighbour, north and east across the boundary', org: 'The Pappas place', c: ['#5D4B3E', '#352A22'], env: 'boundary-fence', exprs: ['neutral', 'angry', 'friendly', 'worried'],
    blurb: "Sheep and goats on the ridge, four rows of his father's shiraz by the house. The fire took his shearing shed, 400 sheep and nine kilometres of fence, and he was underinsured. Shouts first, gives his last tank of diesel later.",
    open: ['Gus is already out of the ute, talking.', 'Gus is at the boundary gate, arms folded.', "Gus doesn't get out of the ute."] },
  hannah: { name: 'Hannah Delaney', role: 'Young farmer, south down the creek', org: 'Leased block on the creek', c: ['#4f5848', '#2c3228'], env: 'creek-crossing', exprs: ['neutral', 'worried', 'pleased'],
    blurb: 'Ewes and a bit of cropping on a five-year lease. Two of the thirteen children at Yarran school are hers. Spreadsheets, soil tests, and says what everyone else is thinking.',
    open: ['Hannah has a folder of numbers ready.', 'Hannah rings, straight to the point.', 'Hannah is polite. She has written down what you said last time.'] },
  rhonda: { name: 'Rhonda Hall', role: 'School bus driver and hall secretary', org: 'Yarran', c: ['#5b4a42', '#352a25'], env: 'creek-crossing', exprs: ['neutral', 'laughing', 'stern'],
    blurb: "Drives the school bus on the Carrow Road run and keeps the hall committee going. Cooked for your grandfather's shearing teams. Knows every family and every story in the district.",
    open: ['Rhonda waves from the bus.', 'Rhonda catches you outside the hall.', 'Rhonda gives you a look before she says anything.'] },
  col: { name: 'Col Fraser', role: 'Captain, Yarran bushfire brigade', org: 'Volunteer', c: ['#5d4a40', '#352a24'], env: 'fire-trail', exprs: ['neutral', 'grim', 'approving'],
    blurb: 'Retired shearer, eleven years captain of a brigade with one tanker, eleven members on paper and five who turn up. Held the line at the creek in January with four people.',
    open: ['Col pulls up in the brigade ute.', 'Col rings from the shed.', 'Col leaves a message. It is short.'] },
  shaz: { name: 'Shaz Doherty', role: 'Publican, the Royal Hotel', org: 'Main Street, Yarran', c: ['#5b5046', '#352e27'], env: 'main-street', exprs: ['neutral', 'wry', 'concerned'],
    blurb: 'Runs the Royal, the last pub in Yarran, and the post office counter since the store shut. Knows the district’s mood before anyone does.',
    open: ['Shaz pours you one before you ask.', 'Shaz looks up from the post.', 'Shaz serves you and says nothing else.'] },
};
const STORY_IDS = Object.keys(PEOPLE);
const GRAN = { role: 'Your grandmother · Mayor of Yarran Shire', org: 'Kurrajong Downs', blurb: 'Your grandmother. On this place since 1971, mayor for a second term, chair of the fire recovery committee. Dry, quick, and carrying more of the district than one person can.' };

const CLASSIC = { marg: { ...CAST.marg }, gus: { ...CAST.gus } };
// Register the story cast (portraits, standing, almanac) and make Marg the grandmother. Safe to call twice.
export function castStory() {
  for (const [id, p] of Object.entries(PEOPLE)) CAST[id] = { ...(CLASSIC[id] || {}), ...p, story: true };
  Object.assign(CAST.marg, GRAN); globalThis.__kdStory = true; document.body.classList.add('story');
}
// Back to the classic cast, where Marg is the neighbour and the story people are not in the valley.
export function castClassic() {
  for (const id of STORY_IDS) { if (CLASSIC[id]) CAST[id] = { ...CLASSIC[id] }; else delete CAST[id]; }
  Object.assign(CAST.marg, CLASSIC.marg); globalThis.__kdStory = false; document.body.classList.remove('story');
}
export const isStory = g => !!(g && g.S && g.S.saga);

// ---------- Starting the story ----------
export function newStory(name) {
  castStory();
  const g = Game.create((Date.now() ^ (Math.random() * 1e9)) & 0x7fffffff, name || 'Kurrajong Downs');
  const S = g.S;
  S.saga = {
    v: 2, beat: 'home', done: {}, flags: {}, mem: Object.fromEntries(['marg', ...STORY_IDS].map(id => [id, []])),
    trail: 'blocked', crossing: 'undercut', pub: 0.5, pubOpen: true, brigade: 0.4, promise: null, chats: {}, spent: { district: 0 },
  };
  // The fire came through in January: burnt country for a while yet, and the clean-up already paid for.
  S.mods.burnt = 5;
  g.pay('Fire clean-up, fencing and hay lost in January', 'xRepairs', 42000);
  record(S, { kind: 'setback', h: 'Home after the fire', b: 'The January fire burnt the hill paddocks and the boundary fences. Gran asked you to come home.' });
  return g;
}

function remember(S, who, text) { const m = S.saga.mem[who] || (S.saga.mem[who] = []); m.push({ t: S.t, text }); if (m.length > 8) m.shift(); }
const trust = (S, who) => standing(S, who);
const F = S => S.saga.flags;
const sites = s => ({ trail: s.trail === 'grant' ? 'blocked' : s.trail, crossing: s.crossing });

// ---------- Conversations ----------
// Each node has lines ([speaker id or '', text]) and choices. A choice can need a condition, change flags,
// standing and memories, spend money, and lead to another node, a walk, or the end. A node with no choices
// and a `to` continues there; one with `end` closes the conversation.
const C = {};
C.home = {
  cast: 'marg', expr: 'neutral', place: 'The verandah, Kurrajong Downs', title: 'Coming home',
  nodes: {
    start: { lines: g => [['', 'The verandah still smells of smoke when the wind is from the north. Gran has two mugs of tea on the rail and a folder under her arm that she pretends is not for you.'],
      ['marg', "You made good time. Sit. The hill paddocks are black to the fence, but the house came through and Tom saved the woolshed. Your grandfather's fences didn't."],
      ['marg', `The bank is patient for now. ${full(g.S.cash)} in the account after the clean-up, and Diane wants a plan by winter.`]],
      choices: [{ label: 'Ask what she needs from you', to: 'needs' }, { label: 'Ask about the district', to: 'district' }] },
    needs: { lines: () => [['marg', 'From you? Run this place properly. Keep the sheep alive through autumn and get some feed back on the hill.'], ['marg', "From the district, more than I can give it. The ridge fire trail between us and the Pappas place hasn't been touched since January. The Carrow Road crossing is breaking up, and the bus goes the long way. The bank's talking about closing the branch, and then Shaz at the Royal is the last thing in town."]],
      choices: [{ label: 'Ask about the district', to: 'district' }, { label: 'Tell her what you mean to do', to: 'promise' }] },
    district: { lines: () => [['marg', "Gus Pappas lost his shearing shed and four hundred sheep, and he was underinsured. He'll shout at you. Let him. Then ask him what he needs, and listen to the second answer, not the first."],
      ['marg', "Hannah Delaney down the creek has two of the thirteen kids at the school. Rhonda drives the bus and knows everyone. Col Fraser has the brigade, what's left of it. And the Carrows walked off owing the district money and goodwill. Their place is still sitting empty over the crossing."],
      ['marg', "The Hendersons went before that. You'll see their windmill from the trail. Nobody wants to be next."]],
      choices: [{ label: 'Tell her what you mean to do', to: 'promise' }] },
    promise: { lines: () => [['', 'Gran waits. She has always been good at waiting.']],
      choices: [
        { label: "I'll stay the year and see it through with you", sub: 'A promise to her and to the district', set: { promise: 'stay' }, rel: [['marg', 2]], mem: ['marg', 'Promised to stay the year and see it through.'], to: 'stay' },
        { label: "I'll get the farm right first. The district can wait", sub: 'Honest, and she will hold you to it', set: { promise: 'farm' }, mem: ['marg', 'Said the farm comes first.'], to: 'farm' },
        { label: 'Teach me how you hold it all together', sub: 'Learn the district from the person who runs it', set: { promise: 'learn' }, rel: [['marg', 1]], mem: ['marg', 'Asked to learn how the district works.'], to: 'learn' },
      ] },
    stay: { lines: () => [['marg', "Then I'll hold you to it. A year. Long enough for people to see you keep turning up. That's all trust is out here. Turning up."]], end: true },
    farm: { lines: () => [['marg', "Fair. A farm that goes under helps nobody. But the fire trail is your boundary as much as Gus's, and the crossing is your road as much as Hannah's. The district will come to you whether you go to it or not."]], end: true },
    learn: { lines: () => [['marg', "Nobody holds it together. You notice what's about to break and get there first, and you keep your word, so that when you ask, people come. Start with Gus. Do what you say."]], end: true },
  },
};
C.strays = {
  cast: 'gus', expr: 'angry', place: 'The northern boundary', title: "Gus's sheep are through the fence",
  nodes: {
    start: { lines: () => [['', "Sixty of Gus Pappas's ewes are in Top Hill, eating the first green pick you have had since the fire. The boundary fence is down for two hundred metres where it burnt. Gus's ute is at the gate."],
      ['gus', "They're mine, Kelly, before you ask. And before you say it, the Kellys never paid their half of this fence in 2009. My father did it. So."]],
      choices: [
        { label: 'Help him muster them back and fix the fence together', sub: 'About $1,800 in wire and posts, and two days of your time', pay: [['Boundary fence repair with Gus Pappas', 'xRepairs', 1800]], set: { helpedStrays: 1 }, rel: [['gus', 2]], mem: ['gus', 'Came and fixed the boundary fence with him, and paid for the wire.'], to: 'helped' },
        { label: 'Muster them back, then send him half the bill', sub: 'Fair by the book: $900 each', pay: [['Boundary fence repair, your half', 'xRepairs', 900]], set: { billedGus: 1 }, rel: [['gus', -1]], mem: ['gus', 'Sent him half the fencing bill the week after the fire.'], to: 'billed' },
        { label: 'Tell him to come and get them', sub: 'Free. Your pasture takes the hit', set: { leftStrays: 1 }, rel: [['gus', -1]], mem: ['gus', 'Told him to come and get his own sheep.'], to: 'left' },
      ] },
    helped: { lines: () => [['', 'You work the dogs together. Gus talks the whole two days, mostly about his father. On the second afternoon he strains the last wire, looks at it, and goes quiet.'], ['gus', "Your grandfather would've sent me a bill. Nick said you'd turn up. I said you wouldn't. He's insufferable now."]], end: true },
    billed: { lines: () => [['', "Gus pays the invoice the same day, exact, in cash, in an envelope with KELLY written on it in capitals."], ['gus', "There you go. Now we're square. For the fence."]], end: true },
    left: { lines: () => [['gus', 'Right. Right. Good to know, Kelly.'], ['', 'He gets them out by dark. The fence stays down until you fix it yourself.']], pay: [['Boundary fence repair', 'xRepairs', 1800]], end: true },
  },
};
C.pub = {
  cast: 'shaz', expr: 'concerned', place: 'The Royal Hotel, Yarran', title: 'The last pub in Yarran',
  nodes: {
    start: { lines: g => [['', "Tuesday lunchtime. Two contractors in the dining room, the post in tubs on the bar, and nobody else."],
      ['shaz', "Straight answer, darl, because your Gran's always been straight with me. Winter's thin. The bank's talking about shutting the branch, and if the bank goes, nobody drives forty k for a schooner. I'm next."],
      ['shaz', "What keeps me open is the farms using me. Shearers in the rooms, the committee dinners, the post counter. Every crew that sleeps in Wirraway instead is a reason to shut."],
      ...(g.S.saga.crossing !== 'repaired' ? [['shaz', "And with the crossing out, the mail goes the long way round and so does half my trade."]] : [])],
      choices: [
        { label: 'Book your shearers and contractors into the Royal', sub: 'About $220 a month dearer than camping them at Wirraway. The pub gets a steady customer', set: { pubAccount: 1 }, rel: [['shaz', 2], ['marg', 1]], mem: ['shaz', 'Booked the shearing crew and contractors into the Royal.'], to: 'yes' },
        { label: 'Come in when you can, keep the crews where they are', sub: 'No ongoing cost. It helps a little', set: { pubSome: 1 }, mem: ['shaz', 'Said they would come in when they could.'], to: 'some' },
        { label: "Tell her you can't afford to this year", sub: 'Honest', rel: [['shaz', -1]], mem: ['shaz', "Couldn't afford to use the pub this year."], to: 'no' },
      ] },
    yes: { lines: () => [['shaz', "Ta, darl. I'll tell Hannah. She's been waiting for someone to go first. And I'll keep a room aside for the meeting."]], end: true },
    some: { lines: () => [['shaz', "Every bit helps. Bits just don't pay the rent."]], end: true },
    no: { lines: () => [['shaz', "No. I know. Nobody can, this year. One free pass, darl. Everyone gets one."]], end: true },
  },
};
C.trail = {
  cast: 'col', expr: 'grim', place: 'The ridge fire trail, northern boundary', title: 'The fire trail',
  nodes: {
    start: { lines: g => [['col', "Tanker can't get past the Pappas gate. Tree across the trail at the east end and the culvert's gone at the west. If it goes up on the ridge again, I'm not sending anyone down a track with no way out."],
      ['col', "I don't care whose fault the trail is. I care whose job it is. Gus is walking it with you. Good luck."],
      F(g.S).helpedStrays ? ['gus', "We fixed the fence. Might as well look at the trail, Kelly."] : F(g.S).billedGus ? ['gus', "You sending me a bill for the walk as well?"] : ['gus', "Let's get it over with."]],
      choices: [{ label: 'Walk the trail with Gus', to: 'walk:trail' }] },
  },
};
C.trailAfter = {
  cast: 'gus', expr: 'worried', place: 'The fire trail, eastern end', title: 'What Gus thinks',
  nodes: {
    start: { lines: g => [['gus', "Twenty-eight grand to do it properly, Col says. Grader, a new culvert, someone to cut that tree. Half of it's mine. Bloody half of it's mine."],
      trust(g.S, 'gus') >= 1 && !F(g.S).billedGus ? ['gus', "You want to split it? Good. Your half starts at the gate. Mine starts when I see yours done. I'll find it by the meeting."] : ['gus', "And I haven't got half. I haven't got a shearing shed. Your Gran'll have a committee for it, I expect."]],
      choices: [{ label: 'Tell him it will go to the district meeting in August', set: { sawTrail: 1 }, to: 'end' }] },
    end: { lines: () => [['', 'Gus drives off without waving. At the gate he stops, winds the window down, and shouts something about his father that you do not quite catch.']], end: true },
  },
};
C.crossing = {
  cast: 'hannah', expr: 'worried', place: 'Carrow Road crossing', title: 'The Carrow Road crossing',
  nodes: {
    start: { lines: g => [['hannah', "The flash flood after the fire undercut the causeway. The bus won't cross it, the fuel truck won't cross it, and my two are on that bus an extra forty minutes each way. I'm not being dramatic. I'm telling you what forty minutes on a bus does to a five-year-old."],
      ['rhonda', "Nineteen years I've driven that bus over that crossing. Never been this bad, and nobody's come to look at it."],
      ['hannah', g.S.saga.flags.pubAccount ? "Shaz says you've put your shearers in the Royal. Good. That's someone going first, then." : "I keep a note of who turns up. I'm not saying that to be unkind."]],
      choices: [{ label: 'Walk down and look at it with her', to: 'walk:crossing' }] },
  },
};
C.crossingAfter = {
  cast: 'hannah', expr: 'neutral', place: 'Carrow Road crossing', title: "Hannah's numbers",
  nodes: { start: { lines: () => [['hannah', "Thirty-three thousand to fix properly. Six properties use Carrow Road. If six of us put in, it's fifty-five hundred each. If three of us do, it's eleven. It's going to the district meeting in August. I'd like to walk in knowing who's with me."]],
    choices: [
      { label: "Tell her you'll back a shared repair", set: { backedCrossing: 1 }, rel: [['hannah', 1]], mem: ['hannah', 'Said they would back a shared repair of the crossing.'], to: 'end' },
      { label: "Tell her you'll decide at the meeting", to: 'end' },
    ] },
    end: { lines: () => [['hannah', 'Okay. Thanks for coming down. Most people just ring.']], end: true } },
};
// How many of the six Carrow Road properties put in: more when people have seen you keep your word.
const crossingTakers = g => 3 + (trust(g.S, 'gus') >= 2 ? 1 : 0) + (F(g.S).trailSplit ? 1 : 0) + (trust(g.S, 'rhonda') >= 1 || trust(g.S, 'shaz') >= 2 ? 1 : 0);
C.meeting = {
  cast: 'marg', expr: 'neutral', place: 'Yarran hall', title: 'The district meeting',
  nodes: {
    start: { lines: g => [['', "Thirty people in the hall, the urn going, the honour board from 1919 looking down. Rhonda has the minutes. Gran chairs it. Gus stands at the back by the door. Hannah sits in the front row with a folder."],
      ['marg', 'Two items. The ridge fire trail, and the Carrow Road crossing. The shire has no money until next financial year, and summer is not waiting for next financial year.']],
      choices: [{ label: 'The fire trail first', to: 'trail' }] },
    trail: { lines: () => [['col', 'Twenty-eight thousand to do it properly before November. Fourteen each if the two places on it share it.'], ['marg', 'Gus? It runs along your fence as much as ours.']],
      choices: [
        { label: 'Offer to split it with Gus, $14,000 each', sub: 'Whether he can is up to Gus, and to how things stand between you', to: g => (trust(g.S, 'gus') >= 1 && !F(g.S).billedGus ? 'splitYes' : 'splitNo') },
        { label: 'Pay for all of it, $28,000', sub: 'The trail is fixed. How Gus takes it is another matter', pay: [['Ridge fire trail repair', 'xRepairs', 28000]], act: g => { g.S.saga.trail = 'repaired'; g.S.saga.spent.district += 28000; if (F(g.S).helpedStrays) { adjust(g.S, [['gus', 1]]); remember(g.S, 'gus', 'Paid for the whole trail. Gus said he would pay it back in work at shearing.'); g.S.saga.flags.gusOwes = 1; } else { adjust(g.S, [['gus', -1]]); remember(g.S, 'gus', 'Paid for the whole trail in front of the district. "So I owe you. Great."'); } }, rel: [['col', 2]], mem: ['col', 'Paid to rebuild the ridge fire trail.'], to: 'crossing' },
        { label: 'Patch it: clear the tree and fill the washout, $6,000', sub: 'Cheap. It will hold a small fire, not a big one', pay: [['Ridge fire trail patched', 'xRepairs', 6000]], act: g => { g.S.saga.trail = 'patched'; g.S.saga.spent.district += 6000; }, mem: ['col', 'Patched the trail rather than rebuild it.'], to: 'crossing' },
        { label: 'Ask Gran to push the shire for a recovery grant', sub: '$3,000 for the engineering report. Might be done by summer, might not. Spends her influence', pay: [['Fire trail engineering report for the grant', 'xOther', 3000]], act: g => { g.S.saga.trail = 'grant'; g.S.saga.spent.district += 3000; }, rel: [['marg', -1]], mem: ['marg', 'Asked her to spend her influence on a grant for the trail.'], to: 'crossing' },
      ] },
    splitYes: { lines: () => [['gus', "I said I'd find my half. I found it. Don't look so surprised, Kelly."], ['', 'A murmur goes round the hall. Somebody at the back says "about time", and nobody is sure who they mean.']], pay: [['Ridge fire trail repair, your half', 'xRepairs', 14000]], act: g => { g.S.saga.trail = 'repaired'; g.S.saga.flags.trailSplit = 1; g.S.saga.spent.district += 14000; adjust(g.S, [['gus', 2], ['col', 2]]); remember(g.S, 'gus', 'Split the fire trail repair, half each.'); remember(g.S, 'col', 'Got the trail rebuilt with Gus.'); }, to: 'crossing' },
    splitNo: { lines: () => [['gus', "I haven't got fourteen thousand. I haven't got a shed. Tell Marg I said hello."], ['', 'Nobody looks at him. The silence in the hall is the kind that gets remembered.']],
      choices: [
        { label: 'Pay for all of it, $28,000', pay: [['Ridge fire trail repair', 'xRepairs', 28000]], act: g => { g.S.saga.trail = 'repaired'; g.S.saga.spent.district += 28000; adjust(g.S, [['gus', -1], ['col', 2]]); remember(g.S, 'gus', 'Paid for the whole trail after he said he could not.'); }, to: 'crossing' },
        { label: 'Patch it for $6,000', pay: [['Ridge fire trail patched', 'xRepairs', 6000]], act: g => { g.S.saga.trail = 'patched'; g.S.saga.spent.district += 6000; }, to: 'crossing' },
        { label: 'Offer to carry his half until after shearing', sub: 'You pay $28,000 now; Gus pays back $14,000 in September if he can', pay: [["Ridge fire trail repair, carrying Gus's half", 'xRepairs', 28000]], act: g => { g.S.saga.trail = 'repaired'; g.S.saga.flags.gusLoan = 1; g.S.saga.spent.district += 28000; adjust(g.S, [['gus', 2], ['col', 2]]); remember(g.S, 'gus', 'Carried his half of the trail until after shearing.'); }, to: 'crossing' },
      ] },
    crossing: { lines: () => [['hannah', "The crossing. Thirty-three thousand. Six properties use Carrow Road. I've done the numbers. Six of us, fifty-five hundred each. Three of us, eleven."], ['rhonda', "And before anyone says it, the shire's not coming. I asked. Twice."]],
      choices: [
        { label: 'Put your hand up for a share', sub: 'What it costs depends on how many others put theirs up', to: g => (crossingTakers(g) >= 5 ? 'crossMost' : 'crossFew') },
        { label: 'Offer your tractor, loader and a week of work instead of cash', sub: 'About $3,000 in fuel and wages. Hannah has to agree', to: g => (trust(g.S, 'hannah') >= 1 ? 'kindYes' : 'kindNo') },
        { label: 'Leave it for the shire next year', sub: 'Free now. The detour and the bus run stay as they are', act: g => { adjust(g.S, [['hannah', -2], ['rhonda', -1]]); remember(g.S, 'hannah', 'Left the crossing for the shire.'); }, to: 'close' },
      ] },
    crossMost: { lines: g => [['', `Hands go up around the hall: yours, Hannah's, Rhonda's for the hall committee${trust(g.S, 'gus') >= 2 ? ", and then, from the back, Gus's" : ''}. Five properties.`], ['hannah', 'Six thousand six hundred each, then. That I can do.']], pay: [['Carrow Road crossing repair, a fifth share', 'xRepairs', 6600]], act: g => { g.S.saga.crossing = 'repaired'; g.S.saga.spent.district += 6600; adjust(g.S, [['hannah', 2], ['rhonda', 1]]); remember(g.S, 'hannah', 'Put in a share for the crossing, and others followed.'); if (trust(g.S, 'gus') >= 2) remember(g.S, 'gus', 'Put his hand up for the crossing after you did.'); }, to: 'close' },
    crossFew: { lines: () => [['', 'Three hands. Yours, Hannah’s, and one of the Wirraway Road families. Gus looks at the floor. Others look at Gus.'], ['hannah', "Eleven each, then. I'll find it. I'm not sure how."]], pay: [['Carrow Road crossing repair, a third share', 'xRepairs', 11000]], act: g => { g.S.saga.crossing = 'repaired'; g.S.saga.spent.district += 11000; adjust(g.S, [['hannah', 2]]); remember(g.S, 'hannah', 'Paid a third of the crossing when others would not.'); remember(g.S, 'gus', 'Watched you pay for a crossing he uses.'); }, to: 'close' },
    kindYes: { lines: () => [['hannah', "Done. A loader's worth more than a cheque to me, if you actually turn up with it. I'll put it in writing."], ['rhonda', "I'll bring the sandwiches."]], pay: [['Carrow Road crossing: fuel and wages for a week of works', 'xWages', 3000]], act: g => { g.S.saga.crossing = 'repaired'; g.S.saga.spent.district += 3000; adjust(g.S, [['hannah', 2], ['rhonda', 1]]); remember(g.S, 'hannah', 'Brought the loader and did a week of work on the crossing.'); remember(g.S, 'rhonda', 'Turned up for the crossing working bee.'); }, to: 'close' },
    kindNo: { lines: () => [['hannah', "No offence, but I need money, not promises. I've had promises."]],
      choices: [
        { label: 'Put in a third share, $11,000', pay: [['Carrow Road crossing repair, a third share', 'xRepairs', 11000]], act: g => { g.S.saga.crossing = 'repaired'; g.S.saga.spent.district += 11000; adjust(g.S, [['hannah', 1]]); remember(g.S, 'hannah', 'Put in a third for the crossing.'); }, to: 'close' },
        { label: 'Leave it for the shire', act: g => { adjust(g.S, [['hannah', -2]]); remember(g.S, 'hannah', 'Left the crossing for the shire.'); }, to: 'close' },
      ] },
    close: { lines: g => [['marg', g.S.saga.trail === 'repaired' && g.S.saga.crossing === 'repaired' ? "Both items carried. I've chaired a lot of these meetings, and that is the first time it has happened before Christmas." : "That's what we can do. Rhonda has it in the minutes. Tea's in the urn."], ['shaz', "Dining room's open after, darls. It's got heating."]], end: true },
  },
};

// Quick visits from the District record: a few lines that reflect where things stand. Once a month each.
const CHAT = {
  marg: g => { const s = g.S.saga; return [['marg', s.promise === 'stay' ? "You're turning up. People notice. Rhonda noticed first, which means everyone knows." : s.promise === 'farm' ? "The farm's looking better. Col says the trail's the next worry. I'm only passing it on." : "Today's lesson: the meeting is decided before the meeting. Go and see people."], ['marg', g.S.cash < -300000 ? 'And watch that overdraft. Diane rings me when she gets nervous, which she should not do, and does.' : 'Have a cup of tea before you go.']]; },
  gus: g => [['gus', trust(g.S, 'gus') >= 2 ? "Kelly! Come and try the shiraz. It's terrible. My father's was worse." : trust(g.S, 'gus') <= -1 ? "Tell Marg I said hello." : "Hay's dear. Everything's dear. Nick wants to go to Sydney."]],
  hannah: g => [['hannah', g.S.saga.crossing === 'repaired' ? "The bus is back on the short run. Jack thinks it's a miracle. I think it's arithmetic." : "Still the long way round. I've worked out how many hours that is this term. You don't want to know."]],
  rhonda: g => [['rhonda', trust(g.S, 'rhonda') >= 2 ? "Your grandfather ate like a shearer and paid like a squatter. Your grandmother made up for both. You're shaping up more like her." : "Meeting's in August. I've told everyone you're coming, so you'd better."]],
  col: g => [['col', g.S.saga.trail === 'repaired' ? 'Trail is the best it has been since I took the brigade. Drove the tanker down it last week.' : g.S.saga.trail === 'patched' ? "Patch'll hold a grass fire. Don't ask it to hold a bad day." : 'Every week that trail stays blocked is a week closer to summer.'], ...(g.S.saga.flags.joinedBrigade ? [] : [['col', "Training's Tuesday, seven o'clock, brigade shed. Bring boots."]])],
  shaz: g => [['shaz', !g.S.saga.pubOpen ? '' : g.S.saga.pub > 0.65 ? "Two more farms are sending their crews to me. I've put the roast back on Sundays." : g.S.saga.pub < 0.35 ? "I've told Australia Post I might not renew the counter. Don't tell your Gran yet, darl." : "Holding on. Gus was in last night. Said a lot. Most of it about you."]],
};

// ---------- Walks ----------
const WALKS = {
  trail: { with: 'gus', name: 'The ridge fire trail', path: [[-215, -194], [-170, -196], [-128, -202], [-112, -203], [-70, -201], [-55, -201], [-20, -200], [28, -202], [52, -203], [100, -205], [124, -206]],
    stops: [
      { at: 1, look: [-200, -230], text: 'The boundary fence on the north side of the trail is charcoal posts and loose wire for as far as you can see. The Pappas side is the same.', say: ['gus', 'Came through here at about forty k an hour. You could hear it before you saw it. Like a train, Kelly.'] },
      { at: 2, look: [SITES.culvert[0], SITES.culvert[1], -1], text: 'The culvert is gone. The pipe lies in two pieces in a gully the flood cut straight across the trail. No tanker gets past this.', say: ['gus', "That's the shire's pipe. Shire's not coming."] },
      { at: 5, look: [RUINS.windmill[0], RUINS.windmill[1], 16], text: "Where the north track crosses the trail you can see up the red road to the Hendersons' old place: the windmill stopped, the verandah down at one end, a pepper tree still green by the back door.", say: ['gus', "Ron Henderson walked off in the drought before last. Good bloke. Nobody fixed anything for him either."] },
      { at: 8, look: [SITES.fallenTree[0], SITES.fallenTree[1]], text: 'A big box gum, burnt through at the base, lies right across the trail. It will take a contractor and a day to cut it and drag it clear.', say: ['gus', "My father used to say that tree was here before the Kellys. He said it to your grandfather, mostly."] },
      { at: 10, look: [SITES.gusShed[0], SITES.gusShed[1]], text: "From the eastern end you can see the Pappas place: the house standing, four rows of old vines beside it, and a square of ash and black posts where the shearing shed was.", say: ['gus', "Fifty years of shearing in that shed. Underinsured. Leanne told me. I didn't listen."] },
    ] },
  crossing: { with: 'hannah', name: 'Carrow Road crossing', path: [[-120, 79], [-150, 78], [-172, 77], [-180, 76.5], [-185, 76]],
    stops: [
      { at: 1, look: [-197, 76], text: 'The road down to the creek is scoured to bare clay, with gravel fanned out across the flat where the water came over the top.', say: ['hannah', 'It was a metre over the causeway at the peak. I have a photo. I have several photos.'] },
      { at: 3, look: [SITES.gauge[0], SITES.gauge[1]], text: 'The depth gauge leans downstream. Its red marks go up to two metres, and there is flood trash caught at the top of it.', say: ['hannah', "Rhonda won't take the bus over if the gauge shows anything at all. Which is fair."] },
      { at: 4, look: [-197, 74, -1], text: "The causeway slabs have tipped where the water undercut them. One has dropped half a metre. Branches and fence wire are jammed against the downstream side. Over the creek, the Carrows' empty house watches the road.", say: ['hannah', "Thirty-three thousand to fix properly, the contractor says. The shire says next financial year. My kids say they're sick of the bus."] },
    ] },
};

// ---------- Beats: what happens when ----------
// t is the game month the beat opens at (0 = March). Each runs once.
const BEATS = [
  { id: 'home', t: 0, run: (ui, done) => ui.converse('home', done) },
  { id: 'strays', t: 1, run: (ui, done) => ui.converse('strays', done) },
  { id: 'pub', t: 2, run: (ui, done) => ui.converse('pub', done) },
  { id: 'trail', t: 3, run: (ui, done) => ui.converse('trail', () => ui.converse('trailAfter', done)) },
  { id: 'crossing', t: 4, run: (ui, done) => ui.converse('crossing', done) },
  { id: 'meeting', t: 5, run: (ui, done) => ui.converse('meeting', done) },
  { id: 'firetest', t: 9, run: (ui, done) => ui.fireTest(done) },
];

// The district's month: money that follows from the state of shared things, and the slow drift of the pub.
function districtMonth(g) {
  const S = g.S, s = S.saga, m = g.moy(), news = [];
  if (s.crossing !== 'repaired' && S.t >= 1) g.pay('Freight and mail detour while the Carrow Road crossing is out', 'xFreight', 650);
  if (s.pubOpen) {
    s.pub = Math.max(0, Math.min(1, s.pub - 0.025 + (s.flags.pubAccount ? 0.05 : s.flags.pubSome ? 0.015 : 0) - (s.crossing !== 'repaired' ? 0.02 : 0) + (trust(S, 'shaz') >= 2 ? 0.01 : 0)));
    if (s.flags.pubAccount) g.pay('Shearers and contractors put up at the Royal (dearer than Wirraway)', 'xOther', 220);
    if (s.pub < 0.18 && S.t > 3) { s.pubOpen = false; news.push('Shaz Doherty has closed the Royal and handed back the post office counter. The nearest pub, meals and post are now in Wirraway, forty kilometres away.'); remember(S, 'shaz', 'The Royal closed.'); record(S, { kind: 'setback', h: 'The Royal closed', b: 'The last pub in Yarran, and the post office counter with it.' }); }
  } else g.pay('Post, parcels and meals for crews from Wirraway', 'xOther', 300);
  s.brigade = Math.max(0, Math.min(1, s.brigade + (s.trail === 'repaired' ? 0.06 : s.trail === 'patched' ? 0.02 : 0) + (s.flags.joinedBrigade ? 0.03 : 0) - 0.01));
  // The grant: decided in October.
  if (s.trail === 'grant' && S.t === 7) {
    if (g.rand() < 0.45 + 0.1 * Math.max(0, trust(S, 'marg'))) { s.trail = 'repaired'; news.push("The shire's recovery grant came through. Contractors rebuilt the ridge fire trail in a fortnight."); remember(S, 'marg', 'Her grant for the trail came through.'); }
    else { s.trail = 'blocked'; news.push('The recovery grant for the ridge fire trail was knocked back. The trail goes into summer as it is.'); remember(S, 'marg', 'Her grant for the trail was knocked back.'); }
  }
  // Shearing in September: reciprocity, in work.
  if (m === 8) {
    if (s.flags.gusLoan) { if (trust(S, 'gus') >= 2) { g.earn('Gus Pappas repaid his half of the fire trail', 'revOther', 14000); news.push('Gus Pappas left an envelope in the mailbox: fourteen thousand dollars, exact, KELLY on the front in capitals.'); remember(S, 'gus', 'Paid back his half of the trail after shearing.'); } else news.push('Gus says he cannot pay his half of the trail this year.'); s.flags.gusLoan = 0; }
    if (trust(S, 'gus') >= 2 || s.flags.gusOwes) { g.earn("Gus and Nick worked your shearing in exchange", 'revOther', 4200); news.push("Gus and his son Nick turned up for your shearing without being asked. Labour swap, Gus says, loudly. That's four thousand dollars you didn't spend on a contract crew."); s.flags.gusOwes = 0; }
  }
  for (const n of news) g.news(n, 'district');
  return news;
}

// Run the story after a month's events. done() continues the month's flow.
export function runStory(g, ui, done) {
  if (!isStory(g)) return done();
  const s = g.S.saga;
  if (g.S.t > 0 && s.lastMonth !== g.S.t) { s.lastMonth = g.S.t; districtMonth(g); ui.w.setSites?.(sites(s)); }
  const due = BEATS.filter(b => !s.done[b.id] && g.S.t >= b.t);
  const next = () => { const b = due.shift(); if (!b) { ui.hooks.changed(); ui.refresh(); return done(); } s.done[b.id] = 1; s.beat = b.id; b.run(ui, () => { ui.w.setSites?.(sites(s)); ui.runClaims(next); }); };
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
    const W = WALKS[id], g = this.g;
    const card = document.createElement('div'); card.id = 'walkCard'; card.className = 'paper'; document.body.appendChild(card);
    const hint = document.createElement('div'); hint.id = 'walkHint'; hint.textContent = 'Walking. Drag to look around.'; document.body.appendChild(hint);
    this.closeDrawer();
    this.w.walkStart(W.path, W.stops, (i, last, resume) => {
      const st = W.stops[i];
      card.innerHTML = `<div class="from">${esc(W.name)} · ${i + 1} of ${W.stops.length}</div><p class="narr">${esc(st.text)}</p>${st.say ? `<p class="line"><b>${esc(CAST[st.say[0]].name.split(' ')[0])}</b> ${esc(st.say[1])}</p>` : ''}<div class="btns"><button class="btn primary" id="walkOn">${last ? 'Head back' : 'Walk on'}</button></div>`;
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

  // December: a hot northerly, and a fire on the ridge. What the trail and the brigade are worth.
  P.fireTest = function (done) {
    const g = this.g, S = g.S, s = S.saga;
    let risk = 0.6; if (s.trail === 'repaired') risk -= 0.38; else if (s.trail === 'patched') risk -= 0.14;
    risk -= 0.18 * s.brigade; if (trust(S, 'gus') >= 2) risk -= 0.08; if (s.flags.joinedBrigade) risk -= 0.05;
    risk = Math.max(0.04, Math.min(0.9, risk));
    const burnt = g.rand() < risk, gusHelped = trust(S, 'gus') >= 2;
    let text;
    if (!burnt) {
      text = s.trail === 'repaired'
        ? `A dry lightning storm on the sixteenth started a fire out past the Hendersons' place. It ran south through the saltbush on a hot northerly and hit the ridge fire trail at four in the afternoon. Col had the tanker on the trail${s.flags.joinedBrigade ? ', with you on the hose,' : ''}${gusHelped ? ' and Gus was already there with his old dozer, widening the break off the new culvert,' : ''} and it stopped there. It did not cross.`
        : `A dry lightning storm on the sixteenth started a fire out past the Hendersons' place. The wind swung south-west before it reached the boundary, and it burnt out in the saltbush. ${s.trail === 'patched' ? 'Col says the patched trail might have held. Might.' : "Col drove the blocked trail the next morning and didn't say anything at all."}`;
      remember(S, 'col', 'The trail held in December.'); adjust(S, [['col', 1]]);
      if (gusHelped) { adjust(S, [['gus', 1]]); remember(S, 'gus', 'Stood on the trail together in December.'); }
      record(S, { kind: 'milestone', h: 'The fire stopped at the trail', b: 'December, a hot northerly. The northern boundary held.' });
    } else {
      const k = s.trail === 'patched' ? 0.6 : 1, amt = (70000 + g.rand() * 90000) * k;
      g.addLoss('property', 'fire', 'Fire through the northern boundary', `The fire crossed the ${s.trail === 'patched' ? 'patched' : 'blocked'} trail and ran through Top Hill and Windmill paddocks before the brigade held it at the yards. Fences, the hay stack and a run of troughs are gone.`, amt, { cat: 0.04 });
      S.mods.burnt = Math.max(S.mods.burnt || 0, S.t + 4);
      text = `A dry lightning storm on the sixteenth started a fire out past the Hendersons' place. It ran south through the saltbush on a hot northerly and crossed the ridge fire trail ${s.trail === 'patched' ? 'where the patch gave way' : 'at the fallen tree'}. Col and the brigade held it at your yards. The hill paddocks are black again.`;
      remember(S, 'col', 'The fire crossed the trail in December.');
      record(S, { kind: 'setback', h: 'The fire crossed the trail', b: 'December. The hill paddocks burnt again.' });
    }
    const html = `<div class="backdrop"><div class="art" data-art-keys="event:fire|env:fire-trail"></div></div><div class="veil"></div><div class="bars"></div><div class="stage">${this.whoCol('col', burnt ? 'grim' : 'approving')}<div class="dossier paper"><div class="scene"><span>The northern boundary</span><span>${g.label()}</span></div><h1 id="encTitle">A hot northerly</h1><div class="body">${paras(text)}</div><div class="btns" style="margin-top:18px"><button class="btn primary" data-act="modalNext">Continue</button></div></div></div>`;
    this.encOpen(html, { cls: 'major story', scene: 'fire', shot: [[-40, 46, -30], [-60, 0, -200]] });
    this.onNext = () => { this.encClose(); this.hooks.changed(); this.runClaims(() => this.storyEpilogue(burnt, done)); };
  };

  P.storyEpilogue = function (burnt, done) {
    const g = this.g, S = g.S, s = S.saga;
    const place = { repaired: 'rebuilt', patched: 'patched', blocked: 'still blocked', grant: 'waiting on the grant' }[s.trail];
    const rows = [
      ['The farm', `${full(S.cash)} in the bank. ${burnt ? 'Burnt again in December.' : 'Came through December.'} ${full(s.spent.district)} spent on shared things this year.`],
      ['Gus Pappas', `${standingText('gus', trust(S, 'gus'))} ${(s.mem.gus || []).slice(-2).map(m => m.text).join(' ')}`],
      ['Hannah Delaney', `${standingText('hannah', trust(S, 'hannah'))} ${(s.mem.hannah || []).slice(-1).map(m => m.text).join(' ')}`],
      ['The district', `Fire trail ${place}. Carrow Road crossing ${s.crossing === 'repaired' ? 'repaired' : 'still undercut'}. The Royal ${s.pubOpen ? (s.pub > 0.55 ? 'is holding on, just' : 'is struggling') : 'has closed'}. Brigade readiness ${Math.round(s.brigade * 100)}%.`],
    ];
    const gran = s.promise === 'stay' ? "You stayed. That's the whole of it, really. Next year I'm going to ask you to take the fire recovery committee, and you're going to say yes." : s.promise === 'farm' ? "You said the farm first, and you meant it, and the farm's still here. The district noticed what you did anyway. It always does." : "So. What did you learn? Don't tell me. Tell Rhonda. She'll put it in the minutes.";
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
    const trailTxt = { blocked: ['Blocked', 'neg', 'A burnt tree across it and the culvert washed out. The tanker cannot get through.'], patched: ['Patched', '', 'Tree cleared and washout filled. It will hold a small fire.'], repaired: ['Rebuilt', 'pos', 'Graded, a new culvert, signed, and a tank for the brigade.'], grant: ['Grant pending', '', 'Waiting on the shire. Decided in October.'] }[s.trail];
    let h = `<h3>Shared places</h3><div class="list">${st('Ridge fire trail', ...trailTxt)}${st('Carrow Road crossing', s.crossing === 'repaired' ? 'Repaired' : 'Undercut', s.crossing === 'repaired' ? 'pos' : 'neg', s.crossing === 'repaired' ? 'The bus, the mail and the fuel truck are back on the short run.' : 'Closed to the bus and trucks. Freight, mail and the school run go the long way ($650 a month to you).')}${st('The Royal Hotel', s.pubOpen ? (s.pub > 0.6 ? 'Holding on' : s.pub > 0.35 ? 'Struggling' : 'Close to shutting') : 'Closed', s.pubOpen ? (s.pub > 0.6 ? 'pos' : s.pub > 0.35 ? '' : 'neg') : 'neg', s.pubOpen ? 'The last pub, meals, rooms for crews and the post office counter. Depends on the farms using it, and on the crossing.' : 'Meals, rooms and post now come from Wirraway, forty kilometres away.')}${st('Yarran brigade', Math.round(s.brigade * 100) + '% ready', s.brigade > 0.6 ? 'pos' : s.brigade < 0.35 ? 'neg' : '', 'One tanker, five volunteers who turn up, and the trails they can reach.')}</div>`;
    h += `<h3>People</h3><div class="list">`;
    for (const id of ['marg', 'gus', 'hannah', 'rhonda', 'col', 'shaz']) {
      const c = CAST[id], v = standing(S, id), mem = (s.mem[id] || []).slice(-3).reverse(), chatted = s.chats[id] === S.t;
      h += `<div class="item person" style="grid-template-columns:52px minmax(0,1fr)">${portraitHtml(id, { size: 52, cls: 'mini' })}<div><div class="t">${esc(c.name)} <span class="s">${esc(c.role)}</span></div>${id !== 'marg' ? `<div class="s">${standingText(id, v)} ${standingPips(v)}</div>` : ''}${mem.length ? `<ul class="mem">${mem.map(m => `<li>${esc(m.text)}</li>`).join('')}</ul>` : `<div class="s">${esc(c.blurb)}</div>`}<div class="btns" style="margin-top:6px"><button class="btn small" data-act="storyChat" data-id="${id}" ${chatted || this.busy ? 'disabled' : ''}>${chatted ? 'Seen this month' : id === 'marg' ? 'Sit with Gran' : 'Call in'}</button>${id === 'shaz' && s.pubOpen && !s.flags.pubAccount ? `<button class="btn small" data-act="storyPub">Book your crews into the Royal</button>` : ''}${id === 'col' && !s.flags.joinedBrigade ? `<button class="btn small" data-act="storyBrigade">Join the brigade</button>` : ''}</div></div></div>`;
    }
    h += `</div><p class="cap">People remember what you do, not only what you say. Standing here changes what they will agree to.</p>`;
    return ['The district', 'Shared places, and the people who remember', h];
  };
  const PLACES = { marg: ['The kitchen, Kurrajong Downs', 'A cup of tea with Gran'], gus: ['The Pappas place', 'Calling in on Gus'], hannah: ["Hannah's kitchen", 'Calling in on Hannah'], rhonda: ['Yarran hall', 'Catching Rhonda at the hall'], col: ['The brigade shed', 'Calling in on Col'], shaz: ['The Royal Hotel', 'A drink at the Royal'] };
  P.storyAct = function (a, d) {
    const g = this.g, s = g.S.saga; if (!s || this.busy) return;
    if (a === 'storyChat') {
      const id = d.id; if (!CHAT[id]) return; s.chats[id] = g.S.t;
      const lines = CHAT[id](g).filter(([, t]) => t);
      C._chat = { cast: id, expr: 'neutral', place: PLACES[id][0], title: PLACES[id][1], nodes: { start: { lines: () => lines, end: true } } };
      this.converse('_chat', () => { if (this.tab === 'district') this.render(); else this.openTab('district'); });
      if (id !== 'marg' && trust(g.S, id) < 1 && !(s.mem[id] || []).some(m => m.text.startsWith('Called in'))) { adjust(g.S, [[id, 1]]); remember(g.S, id, 'Called in to see how they were going.'); }
      return;
    }
    if (a === 'storyPub') { s.flags.pubAccount = 1; adjust(g.S, [['shaz', 2]]); remember(g.S, 'shaz', 'Booked the shearing crew and contractors into the Royal.'); this.toast('Your shearers and contractors will stay at the Royal.'); this.hooks.changed(); this.render(); return; }
    if (a === 'storyBrigade') { s.flags.joinedBrigade = 1; adjust(g.S, [['col', 2]]); remember(g.S, 'col', "Joined the brigade. Tuesdays, seven o'clock."); s.brigade = Math.min(1, s.brigade + 0.1); g.pay('Brigade training: an evening a week of your time', 'xWages', 400); this.toast('You joined the Yarran brigade.'); this.hooks.changed(); this.render(); }
  };
}

// Walk paths reach into the 3D world; keep them in sync with the scenery.
export { FIRE_TRAIL, CROSSING_TRACK, NORTH_TRACK };
