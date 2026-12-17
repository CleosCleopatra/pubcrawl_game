const LEVELS = {
  1: {name: 'Today\'s pub crawl', year: 'Now', intro: 'The pubs are open, the queues are forming, and somewhere CrawlBot is calculating.'},
  2: {name: 'The Covid crawl', year: '2023 LP1', intro: 'Half the people, half the room. Every queue feels twice as long.', encounter: 0.6},
  3: {name: 'The last crawl before Covid', year: '2020', intro: 'Nobody here knows what\'s coming. Party like it\'s February 2020.', boost: {alliance: 2, candy: 2}, rivalAlways: true},
  4: {name: 'The Nollan crawl', year: '2025 LP1', intro: 'The biggest crawl of the year. Good luck getting into anything.', boost: {phadder: 3, parcrew: 2}, phadderAllNight: true}
};
const N_LEVELS = 4;
// pubs that only exist in the old crawls: where they are on the map and their short labels
const EXTRA_PUBS = {
  'Café C': {short: 'Café C', where: 'Lindholmen, next to 12:an', pos: [476, 140, 'r'], staying: 0.3},
  'J.A. Pripps Ölhall': {short: 'Ölhall', where: 'Next to J.A. Pripps', pos: [70, 343, 'l'], staying: 0.3}
};
let BASE_MIN = 17*60;   // the clock time that minute 0 means (17:00 today, 15:00 in the old crawls)
const L1 = {pubs: JSON.parse(JSON.stringify(CONFIG.PUBS)), pos: JSON.parse(JSON.stringify(POS)), walk: JSON.parse(JSON.stringify(CONFIG.WALK)),
  q: JSON.parse(JSON.stringify({wait15: MODEL_QUEUES.wait15, queue15: MODEL_QUEUES.queue15, wait60: MODEL_QUEUES.wait60})), finish: CONFIG.FINISH_TIME};
let LEVEL_NOW = 1;
const fill = (arr, items) => { arr.splice(0, arr.length, ...items); return arr; };
function applyLevel(n){
  LEVEL_NOW = n;
  let pubs, pos, walk, q, finish, base;
  if (n === 1){ pubs = L1.pubs; pos = L1.pos; walk = L1.walk; q = L1.q; finish = L1.finish; base = 17*60; }
  else {
    const L = LEVEL_QUEUES[n];
    pubs = L.pubs.map((name, i) => {
      const old = L1.pubs.find(p => p.name === name), x = EXTRA_PUBS[name] || {};
      return Object.assign({}, old || {name, short: x.short, where: x.where, program: null, staying: x.staying}, {open: L.hours[i][0], close: L.hours[i][1], capacity: L.capacity[i], popularity: L.popularity[i]});
    });
    pos = L.pubs.map(name => { const i = L1.pubs.findIndex(p => p.name === name); return i >= 0 ? L1.pos[i] : EXTRA_PUBS[name].pos; });
    walk = L.walk; q = L; finish = 12*60; base = L.start;
  }
  fill(P, JSON.parse(JSON.stringify(pubs))); fill(POS, JSON.parse(JSON.stringify(pos))); fill(W, JSON.parse(JSON.stringify(walk)));
  fill(MODEL_QUEUES.wait15, q.wait15); fill(MODEL_QUEUES.queue15, q.queue15); fill(MODEL_QUEUES.wait60, q.wait60);
  fill(QTAB, q.wait15.map(r => r.map(v => v || 0))); fill(QLEN, q.queue15.map(r => r.map(v => v || 0)));
  NP = P.length; CONFIG.FINISH_TIME = finish; BASE_MIN = base;
}
const ALL_PUB_NAMES = [...new Set(L1.pubs.map(p => p.name).concat(...[2, 3, 4].map(n => LEVEL_QUEUES[n].pubs)))];
const shortOf = name => (L1.pubs.find(p => p.name === name) || EXTRA_PUBS[name] || {short: name}).short;
const realT = t => t + BASE_MIN - 17*60;   // minutes after 17:00, whatever the level's start time

/* ---------------- drawings: your pixel art, as files in pubemon/art/ ---------------- */
const ART_DIR = 'pubemon/art/';
const pxImg = (id, cls = 'pxa') => `<img class="${cls}" src="${ART_DIR}${id}.png" alt="" draggable="false">`;
['loyalisk', 'hopplix', 'smitlo', 'slappoth', 'hypeacock', 'alliance', 'phadder', 'dare', 'lindholmen', 'candy', 'tofsen', 'xp', 'elektro', 'kristna', 'prof', 'rival', 'lillanton', 'balloon', 'ghost', 'parcrew', 'cubsec', 'cat', 'barstopp', 'ta', 'voi', 'delivery']
  .forEach(id => { ART[id] = () => pxImg(id); });
ART.helgon = (col, prog) => pxImg('helgon_' + prog);
ART.lab = () => `<div class="labwrap">${pxImg('lab', 'labbg')}${pxImg('prof', 'labprof')}</div>`;
['lattol', 'cider', 'starkol', 'shot', 'coffee', 'water', 'kebab', 'candy', 'hat', 'kr'].forEach(k => { DRINK_ART[k] = pxImg('item_' + k, 'pxi'); });
