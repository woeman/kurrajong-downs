// Cattle country wording for a linked farm. The standalone game is written about sheep in the Yarran Valley,
// and its text is spread over a dozen files. Rather than fork every sentence, a linked farm passes what it
// shows through cattleWords(), which rewrites the sheep and southern-season wording for a cattle and cropping
// farm near Dalby. The text the linked rules write themselves (js/linked/region.js) is already right.

// Whole phrases first (exact, case-sensitive), then single words (case follows the original).
const PHRASES = [
  // DSE is the grazing unit used for cattle as well as sheep, so it keeps its name and says what a cow counts for.
  ['dry sheep equivalents (DSE)', 'DSE, the standard grazing unit (a cow counts as about ten)'], ['dry sheep equivalents', 'DSE'],
  // The district: Queensland bodies, Darling Downs country and seasons in place of the Riverina's.
  ['Seasonal climate outlook, Riverina district', 'Seasonal climate outlook, Darling Downs district'],
  ['Riverina region, pest animal programme', 'Darling Downs, pest animal programme'], ['Local Land Services', 'Biosecurity Queensland'],
  ['Every New South Wales employer', 'Every Queensland employer'], ['every employer in New South Wales', 'every employer in Queensland'],
  ['SALTBUSH COUNTRY', 'BRIGALOW COUNTRY'], ['open plain, bluebush and red sandhills to the north', 'black-soil plain and brigalow scrub to the north'],
  ['cover bought at April sowing is cheaper', 'cover bought at May sowing is cheaper'],
  ['and sorghum from October to December.', 'sorghum from October to December, and cotton in October and November.'],
  ['Runs three headers from Griffith to the Victorian border. Sleeps in the cab in November.', 'Runs three headers from the Downs to the border rivers. Sleeps in the cab in November.'],
  ['Parts are coming from Melbourne.', 'Parts are coming from Toowoomba.'],
  ['Wool broker', 'Livestock agent'], ['Yarran Wool Brokers', 'Dalby Livestock Agents'],
  ['Has classed wool on every board in the valley. Knows the buyers in Melbourne by first name.', 'Has sold cattle through every saleyard on the Downs. Knows the meatworks buyers by first name.'],
  ['The sheep year: rams join the ewes in March, lambs arrive in August, shearing is in September, older ewes are culled each February, and unsold lambs go to market in April.',
    'The cattle year: the bulls go in with the cows in November, calves arrive in August and are branded in October, older cows are culled each February, and the weaners go to market in April.'],
  ['Each April, ewe lambs are kept as replacements up to this target and the rest are sold. Keeping lambs means less cash now and more ewes, wool and lambs later.',
    'Each April, heifers are kept as replacements up to this target and the rest of the weaners are sold. Keeping heifers means less cash now and more cows and calves later.'],
  ['Keep enough ewe lambs to hold the flock at', 'Keep enough heifers to hold the herd at'],
  ['Lambs are too young to sell until November.', 'Calves are too young to sell until November.'],
  ['Winter sowing opens. Unsold lambs sold as hoggets', 'Cotton picking. Weaners sold, heifers kept'],
  ['Bureau update. Last month for rainfall cover', 'Bureau update. Winter sowing opens. Last month to buy rainfall cover'],
  ['Last winter sowing month. Financial year ends 30 June', 'Financial year ends 30 June'],
  ['Insurance renews. Award wages rise', 'Insurance renews. Last winter sowing month. Award wages go up'],
  ['Shearing and the wool sale', 'Frost watch on flowering crops'],
  ['Barley and canola harvest. Sorghum sowing opens', 'Barley and chickpea harvest. Branding. Sorghum and cotton sowing opens'],
  ['Last sorghum sowing month. Bushfire season starts', 'Last sorghum sowing month. Storm season'],
  ['Older ewes culled. Bushfire season', 'Older cows culled. Sorghum filling'],
  ['Bushfire season', 'Storm season'],
  ['go in from April to June', 'go in from May to July'],
  ['April to June for sowing, August for lambing, September for shearing', 'May to July for sowing, August for calving, October for branding'],
  ['Harvest and lamb sales bring the cash back', 'Harvest and the weaner sale bring the cash back'],
  ['Lambing starts in August', 'Calving starts in August'],
  ['Lambs add value as they are born and grow', 'Calves add value as they are born and grow'],
  ['Last month to sell lambs before the April hogget sale', 'Last month to sell early before the April weaner sale'],
  ['There are 1,600 Merino ewes on Top Hill and Stony Rise', 'There are 70 Droughtmaster cows on Stony Rise'],
  ['1,600 Merino ewes', '70 Droughtmaster cows'],
  ['Merino flock, non-mulesed', 'Droughtmaster herd'], ['Merino flock, mulesed', 'Droughtmaster herd'],
  ['Wool, greasy', 'Cattle, liveweight'], ['Greasy wool is', 'Heavy steers are making'], ['Sold at shearing', 'Sold over the scales'],
  ['trade lambs made', 'weaner steers made'], ['Lamb, at the saleyards', 'Weaner, at the saleyards'],
  ['Wool sales', 'Other stock income'], ['Shearing and animal health', 'Animal health and branding'], ['Animal health, shearing', 'Animal health, branding'],
  ['Shearers booked for the end of the month', 'The vet is booked for the end of the month'],
  ['Swallows are back in the woolshed', 'Swallows are back in the machinery shed'],
  ['A contract shearer was badly hurt when a rotten woolshed floorboard gave way', 'A contract musterer was badly hurt when a rotten rail in the cattle yards gave way'],
  ['the loading ramp at the woolshed', 'the loading ramp at the cattle yards'],
  ['[Sheep bleating', '[Cattle lowing'],
  ['Sheep lost in the fire', 'Cattle lost in the fire'],
  ['Parts are coming from Melbourne', 'Parts are coming from Brisbane'],
  ['The Yarran Valley Advocate', 'The Northern Downs Advocate'], ['Fourteen hundred hectares of the Yarran Valley', 'Fourteen hundred hectares of the Darling Downs'],
  ['the Yarran Valley', 'the Dalby district'], ['Yarran Valley', 'Dalby district'], ['Yarran branch', 'Dalby branch'], ['Yarran', 'Dalby'],
  ['across the valley', 'across the Downs'], ['in the valley', 'on the Downs'], ['over the valley', 'over the Downs'], ['the valley', 'the district'],
  ['High oil', 'Large seed'], ['Low oil', 'Small seed'], ['CAN1', 'CHKP1'],
  ['spring lambs', 'spring calves'], ['lamb prices', 'cattle prices'], ['lamb sales', 'cattle sales'], ['lamb survival', 'calf survival'], ['Lamb survival', 'Calf survival'],
  ['Lambs come in August, and shearing and the wool sale are in September. Sell the lambs in', 'Calves come in August and are branded in October. Sell weaners early in'],
  ['stock lamb and', 'cows calve and'], ['Winter sowing opens in April.', 'Winter sowing opens in May.'], ['Last sowing in June.', 'Last sowing in July.'],
  ['Fire season. Hot, dry and long.', 'Storm season. Hot and humid, and the sorghum fills.'],
  ['kept for wool and lambs', 'kept for beef: calves each spring, weaners sold each autumn'],
  ['60 to 180 ewes', '6 to 20 cows'], ['10 to 40 sheep', '2 to 6 cattle'], ['up to a quarter of the flock', 'some of the herd'],
  ['ewe lambs', 'heifers'], ['Ewe lambs', 'Heifers'], ['grain, wool and lamb prices', 'grain and cattle prices'], ['grain and wool prices', 'grain and cattle prices'],
  ['Sheep, several crops', 'Cattle, several crops'], ['feeds sheep', 'feeds cattle'], ['to sheep', 'to cattle'],
];
PHRASES.sort((x, y) => y[0].length - x[0].length);
const WORDS = {
  sheep: 'cattle', ewes: 'cows', ewe: 'cow', lambs: 'calves', lamb: 'calf', lambing: 'calving', flock: 'herd', flocks: 'herds',
  hoggets: 'weaners', hogget: 'weaner', merino: 'Droughtmaster', merinos: 'Droughtmasters', wool: 'beef', woolshed: 'cattle yards', fleece: 'coat',
  shearing: 'branding', shearers: 'ringers', shearer: 'ringer', canola: 'chickpeas', bleating: 'lowing', bleat: 'low',
};
const WORD_RE = new RegExp('\\b(' + Object.keys(WORDS).sort((a, b) => b.length - a.length).join('|') + ')\\b', 'gi');
const QUICK = /sheep|fire season|ewe|lamb|flock|hogget|merino|wool|fleece|shear|canola|bleat|yarran|valley|oil\b|CAN1|bushfire|sowing|rainfall cover|award wages|melbourne|riverina|local land|new south wales|saltbush|bluebush|griffith/i;

const cased = (from, to) => (from === from.toUpperCase() && from.length > 1 ? to.toUpperCase() : from[0] === from[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to);

/** Rewrite one piece of text for a cattle and cropping farm on the Darling Downs. */
export function cattleWords(text) {
  if (typeof text !== 'string' || !QUICK.test(text)) return text;
  let s = text;
  for (const [a, b] of PHRASES) if (s.includes(a)) s = s.split(a).join(b);
  return s.replace(WORD_RE, w => cased(w, WORDS[w.toLowerCase()]));
}

const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, NOSCRIPT: 1 };
const ATTRS = ['title', 'aria-label', 'placeholder', 'data-tip'];
function walk(node) {
  if (node.nodeType === 3) { const t = cattleWords(node.nodeValue); if (t !== node.nodeValue) node.nodeValue = t; return; }
  if (node.nodeType !== 1 || SKIP[node.tagName]) return;
  for (const a of ATTRS) if (node.hasAttribute(a)) { const v = node.getAttribute(a), t = cattleWords(v); if (t !== v) node.setAttribute(a, t); }
  for (let c = node.firstChild; c; c = c.nextSibling) walk(c);
}
/** Keep everything on the page in cattle wording, as the game draws and redraws it. */
export function watchPage(doc = document) {
  const start = () => {
    walk(doc.body);
    new MutationObserver(list => {
      for (const m of list) {
        if (m.type === 'characterData') walk(m.target);
        else if (m.type === 'attributes') { const v = m.target.getAttribute(m.attributeName), t = cattleWords(v); if (v != null && t !== v) m.target.setAttribute(m.attributeName, t); }
        else for (const n of m.addedNodes) walk(n);
      }
    }).observe(doc.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  };
  if (doc.body) start(); else doc.addEventListener('DOMContentLoaded', start);
}
