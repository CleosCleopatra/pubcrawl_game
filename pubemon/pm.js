/* =====================================================================
   PUBÉMON: built on top of the Pub Crawl Night engine (map, pubs, queues).
   Works like the old Pokémon games: a team of up to 6, levels and XP,
   battles where both sides can faint, a type chart, money (kr) and a shop,
   a rival, and gym leaders (the section spirits) who give badges.
   First night: a normal pub crawl decides which starter picks you.
   ===================================================================== */
window.PM = true;
let HUNT = false, PM_STARTER_NIGHT = false, H = null;
const pmStore = {get: (k, d) => store.get('pm_' + k, d), set: (k, v) => store.set('pm_' + k, v)};
const PROF = '80-Y/O PROF.', PROF_LONG = 'MY 80-YEAR-OLD GAME THEORY PROFESSOR', RIVAL = 'CRAWLBOT';

/* ---------------- prices and rewards: tune the economy here ---------------- */
const ECON = {
  answer: 50,              // kr per answered question at the Pub Mart
  bonusEvery: 10, bonus: 200,   // extra kr for every 10th answer
  start: {lattol: 3, water: 1},    // what a new trainer gets
  price: {lattol: 100, cider: 150, starkol: 250, shot: 400, water: 80, kebab: 250},
  rivalPerLevel: 8, gymPerLevel: 12,   // prize money for beating trainers (kr per level of their strongest); kept low so answering questions is the main way to get kr
  outOfDrinks: {questions: 2, gives: 'lattol'}   // emergency: answer 2 questions in a battle, get a Lättöl
};

/* ---------------- types: attacker type -> the types it is super effective against ----------------
   Six types. Each one beats two and loses to two, except Loyal (one of each: the steady one).
   A Pubémon can have two types (Cubsec, Tofsen): the multipliers multiply.                      */
const STRONG = {
  Adult: ['Party', 'Loud'], Party: ['Chill', 'Loyal'], Strategist: ['Adult', 'Party'],
  Chill: ['Strategist', 'Adult'], Loud: ['Chill', 'Strategist'], Loyal: ['Loud'], Normal: []
};
const typesOf = s => s.types || (s.type ? [s.type] : []);
const typeName = s => typesOf(s).join('/') || 'none';
const typeMult1 = (atk, def) => atk === 'Normal' ? 1 : (STRONG[atk] || []).includes(def) ? 2 : (STRONG[def] || []).includes(atk) ? 0.5 : 1;
const typeMult = (atk, s) => typesOf(s).reduce((m, t) => m*typeMult1(atk, t), 1);
const strongText = s => [...new Set(typesOf(s).flatMap(t => STRONG[t] || []))].join(', ') || 'nothing in particular';

/* ---------------- moves. pow 0 = a move with only an effect ----------------
   fx: flinch = the target loses its next turn (never twice in a row) · lower / lowerdef / lowerspd / loweracc = the target's stat drops
       raise / guard / fast / evade = the user's attack / defence / speed / evasion rises · heal = the user gets HP back (amt, default 1/4)
       share = both sides heal · refill = the user's whole team heals a little · lock = the target can't run for 3 turns
       hug = the target can't switch next turn · reset = the target's boosts are gone · tram = a wild user takes the wrong tram and is gone
       popquiz = rate a pub to dodge · tot = answer a this-or-that to dodge
   hits: hits several times · prio: always goes first · crit: crit chance · once: once per battle · recoil: chance to hurt itself · chance: chance of the fx */
const MOVES = {
  shove:       {n: 'Shove', type: 'Normal', pow: 40},
  // starters
  sectionsong: {n: 'Section song', type: 'Loyal', pow: 50},
  sewpatch:    {n: 'Sew a patch', type: 'Loyal', pow: 0, fx: 'guard', txt: '{u} sews a new patch on its overall. Its defence rose!'},
  overallslam: {n: 'Overall slam', type: 'Loyal', pow: 80},
  pubhop:      {n: 'Pub hop', type: 'Party', pow: 50},
  hitandrun:   {n: 'Hit and run', type: 'Party', pow: 45, prio: true},
  barrush:     {n: 'Bar rush', type: 'Party', pow: 80},
  sneakpast:   {n: 'Sneak past', type: 'Strategist', pow: 50},
  backentrance:{n: 'Back entrance', type: 'Strategist', pow: 0, fx: 'evade', txt: '{u} found the back entrance. It\'s harder to hit now!'},
  queuejump:   {n: 'Queue jump', type: 'Strategist', pow: 80},
  couchlounge: {n: 'Couch lounge', type: 'Chill', pow: 50},
  anotherround:{n: 'Another round', type: 'Chill', pow: 0, fx: 'heal', amt: 0.5, txt: '{u} orders another round and settles in. HP restored!'},
  beanbagdrop: {n: 'Beanbag drop', type: 'Chill', pow: 80},
  hypeup:      {n: 'Hype up', type: 'Loud', pow: 50},
  storypost:   {n: 'Story post', type: 'Loud', pow: 0, fx: 'raise', txt: '{u} posts a story. 300 views! Its attack rose!'},
  spotlight:   {n: 'Spotlight', type: 'Loud', pow: 80},
  // Alliancare
  drumsolo:    {n: 'Drum solo', type: 'Loud', pow: 45, fx: 'lower', txt: 'The rhythm is all wrong. {t}\'s attack fell!'},
  cymbalcrash: {n: 'Cymbal crash', type: 'Loud', pow: 65},
  wheresmyhat: {n: 'Where\'s my hat?', type: 'Loud', pow: 0, fx: 'fast', txt: '{u} runs around looking for its hat. Its speed rose!'},
  marchingband:{n: 'Marching band', type: 'Loud', pow: 75},
  // Phadder & Nollan
  nollanchant: {n: 'Nollan chant', type: 'Party', pow: 45, fx: 'lower', txt: 'Everyone joins the Nollan chant. {t}\'s attack fell!'},
  headcount:   {n: 'Head count', type: 'Normal', pow: 0, fx: 'flinch', txt: 'They stop to count all the Nollan. Twice. {t} has to wait!'},
  nollk:       {n: 'NollK passes by', type: 'Party', pow: 75},
  // D:are
  wellactually:{n: 'Well, actually', type: 'Strategist', pow: 55},
  segfault:    {n: 'Segfault', type: 'Strategist', pow: 0, fx: 'flinch', txt: 'Everything freezes. {t} has to wait!'},
  sudorm:      {n: 'sudo rm -rf', type: 'Strategist', pow: 0, fx: 'reset', txt: 'sudo rm -rf. All of {t}\'s boosts are gone!'},
  mergeconflict:{n: 'Merge conflict', type: 'Strategist', pow: 75},
  // Lost Lindholmen student
  seashanty:   {n: 'Sea shanty', type: 'Loyal', pow: 55},
  nautical:    {n: 'Nautical chart', type: 'Loyal', pow: 0, fx: 'flinch', txt: '"The pub is that way!" {t} looks the wrong way and has to wait!'},
  wrongtram:   {n: 'Wrong tram', type: 'Loyal', pow: 0, fx: 'tram', txt: '{t} follows {u} onto the wrong tram and has to wait!'},
  tidalwave:   {n: 'Tidal wave', type: 'Loyal', pow: 75},
  // Lill-Anton
  print3d:     {n: '3D print', type: 'Party', pow: 55},
  souvenir:    {n: 'Souvenir', type: 'Party', pow: 0, fx: 'lower', txt: '{u} leaves a 3D-printed dick on the ground. {t} can\'t stop staring: its attack fell!'},
  infill:      {n: 'Infill 100%', type: 'Party', pow: 0, fx: 'guard', txt: '{u} switches to 100% infill. Its defence rose!'},
  printfarm:   {n: 'Print farm', type: 'Party', pow: 75},
  // Candy giver
  sugarrush:   {n: 'Sugar rush', type: 'Chill', pow: 45},
  kindword:    {n: 'Kind word', type: 'Chill', pow: 40},
  sharebag:    {n: 'Share the bag', type: 'Chill', pow: 0, fx: 'share', txt: '"Pick one!" Both sides have a candy and feel better.'},
  sugarcrash:  {n: 'Sugar crash', type: 'Chill', pow: 70},
  // Tofsen
  interview:   {n: 'Interview', type: 'Loud', pow: 45, fx: 'tot'},
  cameraflash: {n: 'Camera flash', type: 'Loud', pow: 60, fx: 'lower', txt: '{t} is dazzled. Its attack fell!'},
  clickbait:   {n: 'Clickbait', type: 'Strategist', pow: 0, fx: 'flinch', txt: '{t} clicks the link. Ten minutes gone!'},
  exclusive:   {n: 'Exclusive', type: 'Strategist', pow: 75},
  // XP:are
  spark:       {n: 'Spark', type: 'Party', pow: 60},
  smokepuff:   {n: 'Smoke puff', type: 'Party', pow: 0, fx: 'lower', txt: 'Soot everywhere. {t}\'s attack fell!'},
  labsafety:   {n: 'Lab safety? Never heard of it', type: 'Party', pow: 0, fx: 'raise', txt: '{u} takes off its goggles. Its attack rose!'},
  thermite:    {n: 'Thermite', type: 'Party', pow: 80},
  // E-student
  staticshock: {n: 'Static shock', type: 'Party', pow: 55},
  territorial: {n: 'Territorial claim', type: 'Party', pow: 0, fx: 'flinch', txt: '{u} is busy behind a bush. {t} politely looks away!'},
  ohmslaw:     {n: 'Ohm\'s law', type: 'Party', pow: 0, fx: 'guard', txt: 'Resistance is measured in ohms. {u}\'s defence rose!'},
  highvoltage: {n: 'High voltage', type: 'Party', pow: 75},
  // Kristna förening
  coffeebreak: {n: 'Coffee break', type: 'Chill', pow: 0, fx: 'heal', txt: '{u} has a sip of coffee and gets some HP back!'},
  freerefill:  {n: 'Free refill', type: 'Chill', pow: 0, fx: 'refill', txt: 'Free refills for everyone! {u}\'s team feels better.'},
  hallelujah:  {n: 'Hallelujah', type: 'Chill', pow: 70},
  // the professor
  payoff:      {n: 'Payoff matrix', type: 'Adult', pow: 65},
  nash:        {n: 'Nash equilibrium', type: 'Adult', pow: 0, fx: 'flinch', txt: 'Neither side gains by moving. {t} stands still!'},
  dilemma:     {n: 'Prisoner\'s dilemma', type: 'Adult', pow: 0, fx: 'heal', txt: 'While you think it over, {u} gets some HP back!'},
  backward:    {n: 'Backward induction', type: 'Adult', pow: 70},
  titfortat:   {n: 'Tit for tat', type: 'Adult', pow: 1, tit: true},
  // Ghost of Lindholmen Makerspace
  unfinished:  {n: 'Unfinished project', type: 'Loyal', pow: 40, fx: 'lower', chance: 0.3, txt: '{t} feels bad about its own unfinished projects. Its attack fell!'},
  lasercut:    {n: 'Laser cut', type: 'Loyal', pow: 55, crit: 0.25},
  shutdown:    {n: 'Shutdown notice', type: 'Loyal', pow: 0, fx: 'flinch', txt: 'The makerspace is closed. {t}\'s next move fails!'},
  spaghetti:   {n: 'Spaghetti print', type: 'Loyal', pow: 70},
  // Par Crew: five people on a rope, five small hits
  ropetug:     {n: 'Rope tug', type: 'Strategist', pow: 10, hits: 5, fx: 'lowerspd', chance: 0.5, txt: 'Tangled in the rope! {t}\'s speed fell!'},
  closingsprint:{n: 'Closing-time sprint', type: 'Strategist', pow: 15, hits: 5},
  // Cubsec
  flashlight:  {n: 'Flashlight', type: 'Adult', pow: 40, fx: 'loweracc', chance: 0.3, txt: 'Right in the eyes! {t}\'s accuracy fell!'},
  dooralarm:   {n: 'Door alarm', type: 'Adult', pow: 0, fx: 'lock', txt: 'WEEOO WEEOO! The doors lock. {t} can\'t run for 3 turns!'},
  showcard:    {n: 'Show your card', type: 'Adult', pow: 55},
  escort:      {n: 'Escort off campus', type: 'Chill', pow: 70},
  // Barstopp
  wobble:      {n: 'Wobble', type: 'Party', pow: 40, fx: 'loweracc', txt: 'Hard to aim at a moving target. {t}\'s accuracy fell!'},
  bearhug:     {n: 'Bear hug', type: 'Party', pow: 55, fx: 'hug', txt: '"You\'re my best friend!" {t} can\'t get away next turn!'},
  sadstory:    {n: 'Sad story', type: 'Party', pow: 0, fx: 'lower', txt: '"They won\'t let me in..." {t} feels so sorry for him. Its attack fell!'},
  singalong:   {n: 'Sing along', type: 'Party', pow: 70, recoil: 0.5},
  // your TA
  popquiz:     {n: 'Pop quiz', type: 'Adult', pow: 55, fx: 'popquiz'},
  redpen:      {n: 'Red pen', type: 'Adult', pow: 40, fx: 'lowerdef', txt: 'Minus points everywhere. {t}\'s defence fell!'},
  officehours: {n: 'Office hours', type: 'Adult', pow: 0, fx: 'heal', txt: '{u} holds office hours. Nobody comes. It rests and gets HP back!'},
  komplettering:{n: 'Komplettering', type: 'Adult', pow: 70},
  // Voiager
  ringring:    {n: 'Ring ring', type: 'Party', pow: 40, prio: true},
  parked:      {n: 'Parked on the pavement', type: 'Party', pow: 0, fx: 'lowerspd', txt: 'The Voi is parked right in the way. {t}\'s speed fell!'},
  falcon:      {n: 'Falcon break', type: 'Party', pow: 0, fx: 'heal', amt: 0.5, once: true, txt: '{u} cracks open a Falcon from the six-pack. HP restored!'},
  fullthrottle:{n: 'Full throttle', type: 'Party', pow: 70},
  // the delivery person
  bagswing:    {n: 'Bag swing', type: 'Adult', pow: 40},
  coldfries:   {n: 'Cold fries', type: 'Adult', pow: 0, fx: 'lower', txt: 'The fries are cold. {t} loses the will to fight: its attack fell!'},
  wrongaddress:{n: 'Which house is it?', type: 'Adult', pow: 0, fx: 'flinch', txt: '"Is this building M2?" {t} stops to help and has to wait!'},
  fifthfloor:  {n: 'Fifth floor, no lift', type: 'Adult', pow: 70},
  struggle:    {n: 'Struggle', type: 'Normal', pow: 35, pp: 99}
};
// PP: how many times a move can be used before the next pub. Strong moves only once, since you reach pubs often.
// Accuracy: strong moves sometimes miss.
Object.values(MOVES).forEach(m => {
  const p = m.pow*(m.hits || 1);
  if (m.pp === undefined) m.pp = p >= 65 ? 1 : (p > 40 || !m.pow || m.tit) ? 3 : 8;
  m.acc = p >= 65 ? 85 : !m.pow ? 90 : 100;
});
const powText = mv => mv.hits ? `${mv.pow}×${mv.hits}` : mv.pow;

/* ---------------- species ----------------
   base: hp, atk, def, spd (like the games) · catch: 3-255, higher = easier · xp: experience it gives
   learn: [level, move] · spawn(pos, t, ctx): weight for appearing there and then (0 = never); ctx.lind = a walk on Lindholmen
   appear: a line before "A wild ... appeared!" · short: the name in battle, when the real name is long            */
const OLGAS = [170, 337];
const GRASS = [[112, 362, 24], [62, 322, 26], [395, 420, 60], [118, 285, 22]];   // the tall grass on the map
const near = (pos, pt, r) => Math.hypot(pos[0] - pt[0], pos[1] - pt[1]) <= r;
const inGrass = pos => GRASS.some(([x, y, r]) => near(pos, [x, y], r));
const pubAt = name => { const j = P.findIndex(p => p.name === name); return j >= 0 ? POS[j] : null; };
const nearPub = (pos, names, r) => names.some(n => { const q = pubAt(n); return q && near(pos, q, r); });
const oneLindPub = () => P.some(p => p.name === '12:an') && !P.some(p => p.name === 'Café C');
const ON_CAMPUS = (ctx, w) => ctx && ctx.lind ? 0 : w;   // main-campus Pubémon don't walk around Lindholmen
const STARTERS = [
  {id: 'loyalisk',  name: 'Loyalisk',  type: 'Loyal',      trait: 'Section loyalist', base: [50, 52, 58, 40], learn: [[1, 'shove'], [1, 'sectionsong'], [8, 'sewpatch'], [12, 'overallslam']],
   why: 'Your overall has more patches than pubs you\'ve been to. Respect.'},
  {id: 'hopplix',   name: 'Hopplix',   type: 'Party',      trait: 'Pub-hopper',       base: [44, 55, 42, 65], learn: [[1, 'shove'], [1, 'pubhop'], [8, 'hitandrun'], [12, 'barrush']],
   why: 'One drink, next pub. One drink, next pub.'},
  {id: 'smitlo',    name: 'Smitlo',    type: 'Strategist', trait: 'Queue avoider',    base: [45, 52, 45, 60], learn: [[1, 'shove'], [1, 'sneakpast'], [8, 'backentrance'], [12, 'queuejump']],
   why: 'You\'ve never stood in a queue longer than a song.'},
  {id: 'slappoth',  name: 'Slappoth',  type: 'Chill',      trait: 'Relaxer',          base: [60, 50, 56, 30], learn: [[1, 'shove'], [1, 'couchlounge'], [8, 'anotherround'], [12, 'beanbagdrop']],
   why: 'You found a sofa at pub one and never left. Legend.'},
  {id: 'hypeacock', name: 'Hypeacock', type: 'Loud',       trait: 'Hype chaser',      base: [46, 58, 44, 54], learn: [[1, 'shove'], [1, 'hypeup'], [8, 'storypost'], [12, 'spotlight']],
   why: 'If there\'s a crowd, you\'re in it.'}
].map(s => Object.assign(s, {starter: true, catch: 45, xp: 64, spawn: () => 0,
  dex: `${s.trait}. One of the five Pubémon in the professor's lab. It picks a trainer who crawls the way it does.`}));
// starter abilities: the first at level 5, a second one on top at level 15
const ABIL = {
  loyalisk:  [[5, 'pride', 'Overall Pride', 'its attack can\'t be lowered'], [15, 'turf', 'Home Turf', '+30% damage at your own section\'s pub']],
  hopplix:   [[5, 'quick', 'Quick Visit', 'always moves first in the first turn'], [15, 'hopper', 'Bar Hopper', 'faster for every pub you\'ve been to tonight']],
  smitlo:    [[5, 'slip', 'Slip Away', 'RUN always works, even through a door alarm or a bear hug'], [15, 'side', 'Side Door', '25% chance to dodge strong moves']],
  slappoth:  [[5, 'stay', 'Long Stay', 'heals a little every turn'], [15, 'beanbag', 'Beanbag', 'takes less damage from strong moves']],
  hypeacock: [[5, 'main', 'Main Character', 'lands critical hits more often'], [15, 'crowd', 'Crowd Fuel', 'hits Party Pubémon 30% harder']]
};
const has = (m, key) => (ABIL[m.sp] || []).some(([l, k]) => k === key && m.lv >= l);
const abilText = m => (ABIL[m.sp] || []).map(([l, k, n, d]) => m.lv >= l ? `<b>${n}</b>: ${d}` : `${n} at Lv${l}`).join(' · ');
const WILD = [
  {id: 'alliance', name: 'Hatless Alliancare', short: 'Alliancare', type: 'Loud', base: [50, 55, 40, 45], catch: 150, xp: 55, hatHunt: true,
   learn: [[1, 'drumsolo'], [1, 'cymbalcrash'], [8, 'wheresmyhat'], [14, 'marchingband']],
   spawn: (pos, t0, ctx) => ON_CAMPUS(ctx, realT(t0) >= 240 ? 6 : 3),
   dex: 'A member of Alliansen who lost the hat somewhere between two pubs. Picks a new key for every song, and sticks to it.'},
  {id: 'phadder', name: 'Phadder & Nollan', type: 'Party', base: [55, 50, 45, 50], catch: 140, xp: 60, twin: true,
   learn: [[1, 'nollanchant'], [1, 'headcount'], [14, 'nollk']],
   spawn: (pos, t0, ctx) => ON_CAMPUS(ctx, realT(t0) < 180 ? 5 : 0),
   dex: 'The Phadder knows everything. The Nollan knows nothing. Together they know some things.'},
  {id: 'dare', name: 'D:are touching grass', short: 'D:are', type: 'Strategist', base: [40, 48, 40, 70], catch: 160, xp: 62,
   learn: [[1, 'wellactually'], [1, 'segfault'], [8, 'sudorm'], [14, 'mergeconflict']],
   spawn: (pos, t, ctx) => ON_CAMPUS(ctx, inGrass(pos) ? 9 : 0),
   dex: 'Only found in the tall grass, which it touches very carefully. Went outside once. Still traumatised.'},
  {id: 'lindholmen', name: 'Lost Lindholmen student', short: 'Lindholmen student', type: 'Loyal', base: [55, 48, 55, 40], catch: 150, xp: 58, directions: true,
   learn: [[1, 'seashanty'], [1, 'nautical'], [8, 'wrongtram'], [14, 'tidalwave']],
   spawn: (pos, t, ctx) => ON_CAMPUS(ctx, oneLindPub() ? 6 : 3),
   dex: 'Took the tram the wrong way and has been on main campus ever since. Ett förenat campus. Förutom Sjö.'},
  {id: 'lillanton', name: 'Lill-Anton', type: 'Party', base: [55, 65, 50, 60], catch: 60, xp: 110,
   learn: [[1, 'print3d'], [1, 'souvenir'], [8, 'infill'], [14, 'printfarm']],
   spawn: (pos, t, ctx) => ON_CAMPUS(ctx, 0.6),
   dex: 'Very rare. Wanders the pub crawl leaving 3D-printed dicks everywhere he goes. Leaves a trail. You\'ll know it when you see it.'},
  {id: 'candy', name: 'Candy giver', type: 'Chill', base: [45, 38, 45, 80], catch: 120, xp: 70, gift: 'candy',
   learn: [[1, 'sugarrush'], [1, 'kindword'], [8, 'sharebag'], [14, 'sugarcrash']],
   spawn: (pos, t, ctx) => ON_CAMPUS(ctx, 2),
   dex: 'Walks the pub crawl handing out candy. Never attacks first: leave it alone and it gives you candy and skips off.'},
  {id: 'tofsen', name: 'Tofsen reporter', short: 'Tofsen', types: ['Strategist', 'Loud'], base: [50, 55, 45, 55], catch: 120, xp: 70,
   learn: [[1, 'interview'], [1, 'cameraflash'], [8, 'clickbait'], [14, 'exclusive']],
   spawn: (pos, t0, ctx) => ON_CAMPUS(ctx, realT(t0) >= 300 ? 4 : 0),
   dex: 'From Chalmers\' student magazine. Only comes out late, and asks everyone the same thing: this pub, or that one?'},
  {id: 'xp', name: 'XP:are with a bomb', short: 'XP:are', type: 'Party', base: [45, 72, 38, 50], catch: 90, xp: 90, bomb: 3,
   learn: [[1, 'spark'], [1, 'smokepuff'], [8, 'labsafety'], [14, 'thermite']],
   spawn: (pos, t, ctx) => ON_CAMPUS(ctx, 0.7),
   dex: 'Very rare. White lab coat, covered in soot. Carries a round black bomb with a lit fuse: three turns before it goes off (in confetti, luckily).'},
  {id: 'elektro', name: 'E-student', type: 'Party', intro: 'An E-STUDENT is marking its territory on the E emblem!', base: [50, 60, 45, 55], catch: 120, xp: 75,
   learn: [[1, 'staticshock'], [1, 'territorial'], [8, 'ohmslaw'], [14, 'highvoltage']],
   spawn: (pos, t, ctx) => ON_CAMPUS(ctx, near(pos, OLGAS, 55) ? 12 : 0),
   dex: 'Only ever found around Olgas trappor, behind a bush, peeing on Kalle Anka, the E emblem. E-students just look like that.'},
  {id: 'kristna', name: 'Kristna förening with coffee', short: 'Kristna förening', type: 'Chill', base: [62, 40, 55, 35], catch: 150, xp: 55, gift: 'coffee',
   learn: [[1, 'kindword'], [1, 'coffeebreak'], [8, 'freerefill'], [14, 'hallelujah']],
   spawn: (pos, t0, ctx) => ON_CAMPUS(ctx, realT(t0) < 120 ? 6 : 0),
   dex: 'Chalmers Kristna förening hands out free coffee early in the evening. Take the coffee and it joins you. The coffee works as a (weak) drink to throw.'},
  {id: 'ghost', name: 'Ghost of Lindholmen Makerspace', short: 'Makerspace ghost', type: 'Loyal', ghost: true, base: [50, 62, 50, 65], catch: 60, xp: 100,
   appear: 'You hear a 3D printer running in an empty building...',
   learn: [[1, 'unfinished'], [1, 'lasercut'], [1, 'shutdown'], [12, 'spaghetti']],
   spawn: (pos, t, ctx) => ctx && ctx.lind ? 4 : 0,
   dex: 'Lindholmen Makerspace closed years ago. Its ghost never got the message. Only found on Lindholmen, and normal moves go straight through it.'},
  {id: 'parcrew', name: 'Par Crew', type: 'Strategist', base: [45, 35, 40, 90], catch: 30, xp: 85, hurry: 2,
   appear: 'A rope of students rushes past! They\'re going par!',
   learn: [[1, 'ropetug'], [6, 'closingsprint']],
   spawn: (pos, t, ctx) => ON_CAMPUS(ctx, 4),
   dex: 'Five people tied together with a rope so nobody gets lost. Has a spreadsheet. Ignores the spreadsheet after the third pub.'},
  {id: 'cubsec', name: 'Cubsec', types: ['Chill', 'Adult'], base: [62, 55, 60, 40], catch: 120, xp: 65,
   appear: 'WEEOO WEEOO! Someone didn\'t close the door properly!',
   learn: [[1, 'flashlight'], [1, 'dooralarm'], [8, 'showcard'], [14, 'escort']],
   spawn: (pos, t0, ctx) => ON_CAMPUS(ctx, realT(t0) < 180 ? 6 : 1),
   dex: 'Keeps campus safe from opened doors.'},
  {id: 'cat', name: 'Kissekatt', type: null, base: [40, 1, 40, 60], catch: 0, xp: 0, cat: true, learn: [],
   spawn: (pos, t, ctx) => ON_CAMPUS(ctx, pmStore.get('mascot', false) ? 0 : 1.2),
   dex: 'Belongs to nobody. Pet him on three different nights out and he follows you instead.'},
  {id: 'barstopp', name: 'Barstopp', type: 'Party', base: [72, 60, 40, 30], catch: 130, xp: 60, stumble: 0.25,
   appear: '"They barstopped me! I\'ve only had 18 shots... and a Jägermeister."',
   learn: [[1, 'wobble'], [1, 'sadstory'], [8, 'bearhug'], [14, 'singalong']],
   spawn: (pos, t0, ctx) => { const t = realT(t0); return ON_CAMPUS(ctx, t >= 300 ? 7 : t >= 180 ? 2 : 0.4); },
   dex: 'Barstopped at every pub. Remains optimistic.'},
  {id: 'ta', name: 'Your TA', type: 'Adult', base: [58, 60, 55, 55], catch: 110, xp: 75,
   appear: 'Oh no. It\'s your TA. And the deadline is tomorrow.',
   learn: [[1, 'popquiz'], [1, 'redpen'], [8, 'officehours'], [14, 'komplettering']],
   spawn: (pos, t, ctx) => ON_CAMPUS(ctx, nearPub(pos, ['Café Bulten', 'Zaloonen'], 75) ? 5 : 1),
   dex: 'Found near the lecture halls. Knows you\'re hungover. Says nothing.'},
  {id: 'voi', name: 'Voiager', type: 'Party', base: [50, 60, 40, 95], catch: 100, xp: 70,
   appear: 'Something in a tuxedo zooms toward you. In a hurry, at 25 km/h!',
   learn: [[1, 'ringring'], [1, 'parked'], [8, 'falcon'], [14, 'fullthrottle']],
   spawn: (pos, t, ctx) => ON_CAMPUS(ctx, inGrass(pos) ? 0 : 2.5),
   dex: 'Dressed for a sittning, riding like it\'s a race. Never walks. Has never walked.'},
  {id: 'delivery', name: 'Matbudet', type: 'Adult', base: [62, 55, 50, 45], catch: 110, xp: 70, kebab: 200,
   appear: 'A tired delivery person trudges up to you.',
   learn: [[1, 'bagswing'], [1, 'coldfries'], [8, 'wrongaddress'], [14, 'fifthfloor']],
   spawn: (pos, t0, ctx) => ON_CAMPUS(ctx, realT(t0) >= 240 ? 3 : 0.3),
   dex: 'Your food is two minutes away. It has been two minutes away for an hour.'},
  {id: 'prof', name: '80-Y/O PROF.', type: 'Adult', base: [78, 80, 78, 70], catch: 15, xp: 200, legend: true, learn: [[1, 'backward'], [1, 'titfortat'], [1, 'nash'], [1, 'dilemma']],
   spawn: () => 0,
   dex: 'My 80-year-old game theory professor. Has studied the pub crawl since before the pubs existed. Only appears to trainers who go par, and is hard to beat until your team has seen a few crawls. Use the same move twice in a row and his Tit for tat hits back twice as hard.'}
];
const SPECIES = STARTERS.concat(WILD);
const sp = id => SPECIES.find(s => s.id === id);
const nm = id => sp(id).short || sp(id).name;   // the name in battle
const starter = sp, creature = sp;
const artOf = id => ART[id]();

/* ---------------- one Pubémon (an "instance"): {uid, sp, lv, xp, hp, v} ---------------- */
const statOf = (b, lv) => Math.floor(2*b*lv/100) + 5;
const maxHp = m => Math.floor(2*sp(m.sp).base[0]*m.lv/100) + m.lv + 10;
const atkOf = m => statOf(sp(m.sp).base[1], m.lv), defOf = m => statOf(sp(m.sp).base[2], m.lv), spdOf = m => statOf(sp(m.sp).base[3], m.lv);
const xpFor = lv => lv*lv*lv;   // total XP needed to be at this level
const movesOf = m => sp(m.sp).learn.filter(([l]) => l <= m.lv).map(([, id]) => id).slice(-4);
const nameOf = m => sp(m.sp).name;
function makeMon(id, lv, v){
  const m = {uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), sp: id, lv, xp: xpFor(lv)};
  if (sp(id).variants) m.v = v ?? Math.floor(Math.random()*sp(id).variants.length);
  m.hp = maxHp(m); m.pp = fullPP(m); return m;
}
const fullPP = m => Object.fromEntries(movesOf(m).map(id => [id, MOVES[id].pp]));
const ppOf = (m, id) => { m.pp = m.pp || fullPP(m); return m.pp[id] ?? MOVES[id].pp; };

/* ---------------- the save: team, box, bag, money, badges, Pubédex ---------------- */
const team = () => pmStore.get('team', []);
const setTeam = t => pmStore.set('team', t);
const box = () => pmStore.get('box', []);
const setBox = b => pmStore.set('box', b);
const lead = () => team().find(m => m.hp > 0) || team()[0];
const healAll = () => setTeam(team().map(m => Object.assign(m, {hp: maxHp(m), pp: fullPP(m)})));   // a pub: full HP and PP
const money = () => pmStore.get('money', 0);
const addMoney = n => { pmStore.set('money', Math.max(0, money() + n)); renderBagLine(); };
const DRINKS = {
  coffee: {n: 'Coffee',  ball: 0.75, about: 'weak'},
  lattol: {n: 'Lättöl',  ball: 1,    about: 'basic'},
  cider:  {n: 'Cider',   ball: 1.5,  about: '2× vs Chill and Party', strong: ['Chill', 'Party']},
  starkol:{n: 'Starköl', ball: 2,    about: 'good'},
  shot:   {n: 'Shot',    ball: 3,    about: 'very strong'}
};
const ITEMS = {water: {n: 'Water', heal: 20, about: 'heals 20 HP'}, kebab: {n: 'Kebab', heal: 999, about: 'heals all HP'},
  candy: {n: 'Candy', about: 'next throw is easier'}, hat: {n: 'Lost hat', about: 'belongs to an Alliancare'},
  marsh: {n: 'Golden marshmallow', heal: 999, about: 'heals all HP'}, benchy: {n: 'Half-printed Benchy', about: 'half a boat. It will never float'},
  stains: {n: 'Grass stains', about: 'proof that a D:are touched grass'}};
DRINK_ART.marsh = `<svg viewBox="0 0 40 40"><path d="M8 30 L32 10" stroke="#8a5a2a" stroke-width="2.5"/><rect x="12" y="12" width="14" height="14" rx="4" transform="rotate(-40 19 19)" fill="#e8a83a" stroke="#202030" stroke-width="2"/><rect x="14" y="15" width="6" height="3" rx="1.5" transform="rotate(-40 19 19)" fill="#ffe9a8"/></svg>`;
DRINK_ART.benchy = `<svg viewBox="0 0 40 40"><path d="M6 24 h28 l-5 8 h-18z" fill="#3aa0d8" stroke="#202030" stroke-width="2"/><path d="M14 24 v-8 h8 v8" fill="#3aa0d8" stroke="#202030" stroke-width="2"/><path d="M22 16 v-4" stroke="#202030" stroke-width="2"/><path d="M6 24 h28" stroke="#ffffff" stroke-width="1" stroke-dasharray="2 2"/><path d="M26 18 l4 -3 m-2 6 l5 -2" stroke="#e04848" stroke-width="1.5"/></svg>`;
DRINK_ART.stains = `<svg viewBox="0 0 40 40"><path d="M10 8 h20 l2 24 h-24z" fill="#3a6ad8" stroke="#202030" stroke-width="2"/><circle cx="16" cy="26" r="3.5" fill="#4a9a3a"/><circle cx="24" cy="20" r="2.5" fill="#5fb85f"/><circle cx="20" cy="29" r="2" fill="#3a8a2a"/></svg>`;
const BAGNAME = Object.fromEntries(Object.entries(DRINKS).concat(Object.entries(ITEMS)).map(([k, v]) => [k, v.n]));
const bag = () => Object.assign({coffee: 0, lattol: 0, cider: 0, starkol: 0, shot: 0, water: 0, kebab: 0, candy: 0, hat: 0, marsh: 0, benchy: 0, stains: 0}, pmStore.get('bag', {}));
const addBag = (k, n) => { const b = bag(); b[k] = Math.max(0, (b[k] || 0) + n); pmStore.set('bag', b); renderBagLine(); return b; };
const bagThrowables = b => Object.keys(DRINKS).reduce((a, k) => a + (b[k] || 0), 0);
const badges = () => pmStore.get('badges', []);
const level = () => pmStore.get('level', 1);
const dex = () => pmStore.get('dex', {});
function dexMark(id, what, variant){
  const d = dex(), e = d[id] || {seen: 0, caught: 0, variants: []};
  e.seen++; if (what === 'caught') e.caught++;
  if (variant !== undefined && what === 'caught' && !e.variants.includes(variant)) e.variants.push(variant);
  const isNew = what === 'caught' ? e.caught === 1 : e.seen === 1;
  d[id] = e; pmStore.set('dex', d); return isNew;
}
const dexCount = () => Object.values(dex()).filter(e => e.caught).length;
const DEX_TOTAL = SPECIES.length;
// a caught Pubémon joins the team, or goes to the box when the team is full
function addToTeam(m){
  const t = team();
  if (t.length < 6){ t.push(m); setTeam(t); return 'team'; }
  setBox(box().concat([m])); return 'box';
}
// older saves (before teams): turn the partner into a level 5 team member
(function migrate(){
  setTeam(team().filter(m => sp(m.sp))); setBox(box().filter(m => sp(m.sp)));   // drop Pubémon that no longer exist
  const p = pmStore.get('partner', null);
  if (p && !team().length){ setTeam([makeMon(p, 5)]); const b = bag(); if (!b.water) addBag('water', 2); }
})();

/* ---------------- the gyms: section pubs, led by the section's spirit ---------------- */
const GYM_COL = ['#e04848', '#2a6ad8', '#e8902a', '#1f8a8a', '#7a3fd1', '#3a8a3a', '#d8b02a', '#c84a8a', '#4a5ac8', '#8a5a2a', '#2a9a5a', '#a83a3a', '#5a7a9a', '#9a4ac8'];
const GYM_TEAM = {A: ['candy', 'alliance'], V: ['cubsec', 'lindholmen'], F: ['dare', 'xp'], H: ['lindholmen', 'ghost'], I: ['tofsen', 'parcrew'],
  KfKb: ['xp', 'kristna'], E: ['elektro', 'voi'], IT: ['dare', 'ta'], K: ['xp', 'barstopp'], M: ['elektro', 'phadder'], D: ['dare', 'ta'],
  Z: ['voi', 'tofsen'], TD: ['phadder', 'alliance'], GS: ['kristna', 'delivery']};
const SEC = prog => prog === 'H' ? 'Sjö' : prog;   // 12:an is Sjö's pub (the model calls the section H)
const GYM_LINE = {
  A: "It's not unfinished. It's a concept.", V: 'We build bridges. Just not between sections.', F: 'Assume a spherical Pubémon in a vacuum.',
  H: "Ahoy! We're at Lindholmen. Nobody visits. Thanks for coming.", I: "Let's take this offline and circle back.",
  KfKb: "Don't worry, most of our experiments only explode a little.", E: 'Yes, that was us behind the bush.',
  IT: 'Have you tried turning your team off and on again?', K: "We mixed something new tonight. Let's see if it's legal.",
  M: "If it moves and shouldn't: duct tape.", D: "I'll fight you right after I fix this one bug. Give me six hours.",
  Z: 'Why fight you myself when I can build a robot to lose for me?', TD: "It doesn't have to work. It has to look good.",
  GS: 'Can you find Globala Punkten?'};
const isGym = j => !!P[j] && !!P[j].program && !!GYM_TEAM[P[j].program];
// badges come from every level, and some of those pubs are not on tonight's crawl: look the section up by name
const progOfPub = name => { const p = P.find(q => q.name === name) || L1.pubs.find(q => q.name === name) || EXTRA_PUBS[name]; return p && p.program; };
const gymBadges = () => badges().filter(b => !!GYM_TEAM[progOfPub(b)]).length;
const gymCol = j => GYM_COL[Object.keys(GYM_TEAM).indexOf(P[j].program) % GYM_COL.length];
const gymName = j => `the ${SEC(P[j].program)} spirit`;

/* ---------------- the pub crawl's own flavour texts, Pubémon edition ---------------- */
FLAVOUR.splice(0, FLAVOUR.length,
  'The speakers at {p} are doing their best. Your team dances anyway.',
  'Your crew grabs the last table at {p}. It\'s super effective!',
  'The bartender at {p} gives your team an approving nod.',
  "It's warm inside {p} after the November cold. Your team curls up by the radiator.",
  'A sittning song breaks out at {p}. Your team joins in, half the words right.',
  'Someone at {p} asks if your partner is a real Pubémon. It is.',
  '{p} is buzzing. Your team looks happy!');

{ const base = ART.trainer; ART.trainer = () => base() + (pmStore.get('mascot', false) ? `<image href="${ART_DIR}cat.png" x="5" y="-7" width="12" height="12"/>` : ''); }
/* =================== small UI helpers =================== */
function renderLineup(boxId, chosen){
  $(boxId).innerHTML = STARTERS.map(s => `<div class="pmst ${chosen ? (s.id === chosen ? 'chosen' : 'dim') : ''}" data-id="${s.id}">
    <div class="spr">${ART[s.id]()}</div><b>${esc(s.name)}</b></div>`).join('');
}
function renderBagLine(){
  const b = bag(), keys = Object.keys(DRINKS).concat(['water', 'kebab', 'marsh', 'candy', 'hat', 'benchy', 'stains']).filter(k => k in DRINKS || b[k]);
  const html = `<span class="bagi money"><i>${DRINK_ART.kr}</i>${money()}<em>kr</em></span>` +
    keys.map(k => `<span class="bagi ${b[k] ? '' : 'zero'}" title="${esc(BAGNAME[k])}"><i>${DRINK_ART[k]}</i>${b[k] || 0}<em>${esc(BAGNAME[k])}</em></span>`).join('');
  document.querySelectorAll('.bagline').forEach(e => e.innerHTML = html);
}
const hpBar = m => { const f = m.hp/maxHp(m); return `<span class="hpb"><i class="${f > .5 ? '' : f > .2 ? 'mid' : 'low'}" style="width:${Math.max(0, f*100)}%"></i></span>`; };
const monRow = (m, i, extra = '') => `<button class="monrow ${m.hp <= 0 ? 'fainted' : ''}" data-i="${i}"><span class="spr">${artOf(m.sp, m.v)}</span>
  <span class="mi"><b>${esc(sp(m.sp).name)}</b> <em>Lv${m.lv}</em><span class="tline">${esc(typeName(sp(m.sp)))} · ${m.hp}/${maxHp(m)} HP</span>${hpBar(m)}</span>${extra}</button>`;
// a Pokémon-style text box: types the text, then waits for a tap
let TALK_SKIP = false;   // the Skip button skips the professor's talking (the questions are still asked)
function talk(box, lines, who = PROF_LONG){
  const el = typeof box === 'string' ? $(box) : box;
  if (TALK_SKIP) return Promise.resolve();
  return lines.reduce((pr, line) => pr.then(() => new Promise(res => {
    el.innerHTML = `${who ? `<span class="who">${esc(who)}</span>` : ''}<span class="tx"></span><span class="more" hidden>▼</span>`;
    const tx = el.querySelector('.tx'), more = el.querySelector('.more');
    let i = 0;
    const full = () => { clearInterval(iv); i = line.length; tx.textContent = line; more.hidden = false; el.onclick = () => { el.onclick = null; res(); }; };
    const iv = setInterval(() => { i += 2; tx.textContent = line.slice(0, i); if (i >= line.length) full(); }, 22);
    el.onclick = () => { if (i < line.length) full(); };
    el._skip = () => { clearInterval(iv); el.onclick = null; res(); };
  })), Promise.resolve());
}
const say = (box, txt, who = PROF_LONG) => { const el = $(box); el.onclick = null; el.innerHTML = `${who ? `<span class="who">${esc(who)}</span>` : ''}${txt}`; };

/* =================== title screen =================== */
function pmIntro(){
  renderLineup('pmLineup');
  const has = team().length > 0;
  $('bStart').textContent = has ? 'CONTINUE' : 'NEW GAME';
  $('bNewGame').hidden = !has && !pmStore.get('profile', null);
  $('pmIntroSub').textContent = pmStore.get('gameOver', false) ? 'You finished all four crawls! Start a new game to try for better par times.' : has ? `${(pmStore.get('profile', {}) || {}).nickname || 'Trainer'}: ${team().length} Pubémon, ${badges().length} badges, ${dexCount()}/${DEX_TOTAL} in the Pubédex.` : 'Five Pubémon are waiting. Which one picks you depends on how you crawl.';
}
$('bStart').onclick = () => {
  const prof = pmStore.get('profile', null);
  if (team().length && prof){ S.profile = prof; return pmStore.get('gameOver', false) ? showFinal() : showHub(); }
  if (prof){ S.profile = prof; return openLab(); }
  profIntro();
};
$('bNewGame').onclick = async () => {
  const ok = await ask('Start a new game?', '<p>Your team, box, badges, money, bag and Pubédex on this device will be <b>deleted</b>. This can\'t be undone.</p>', [{v: true, l: 'Delete and start over'}, {v: false, l: 'Cancel'}]);
  if (!ok) return;
  ['partner', 'team', 'box', 'bag', 'money', 'badges', 'dex', 'answers', 'rated', 'qdone', 'best', 'profile', 'tut', 'rivalWins', 'rivalStarter', 'level', 'gameOver', 'results', 'flown', 'catPets', 'mascot', 'champion', 'finalDone'].forEach(k => { try { localStorage.removeItem('pcn_pm_' + k); } catch(e){} });
  S.profile = {nickname: '', programme: '', year: '', crawls: ''}; applyLevel(1); show('s-intro');
  pmIntro(); toast('New game', 'Your old save is gone.');
};
$('bPmDex').onclick = () => openDex('s-intro');

/* =================== the professor asks who you are =================== */
const pq = id => { document.querySelectorAll('#s-profile .pq').forEach(e => e.classList.toggle('on', e.dataset.q === id)); };
const waitChip = boxId => new Promise(res => { const box = $(boxId), h = e => { if (!e.target.closest('.chip')) return; box.removeEventListener('click', h); setTimeout(res, 300); }; box.addEventListener('click', h); });
async function profIntro(){
  show('s-profile'); if ($('stepbar')) $('stepbar').hidden = true; pq(null); $('profArt').innerHTML = ART.prof(); $('bSkipTalk').hidden = false;
  TALK_SKIP = false;
  await talk('profDlg', ['Hello there! Welcome to the world of PUBÉMON!',
    'I am your 80-year-old game theory professor. I have studied the Chalmers pub crawl since before the pubs existed.',
    'This campus is full of creatures called PUBÉMON. They wander between the pubs on crawl night.',
    'The student union has built a machine called CRAWLBOT to find the perfect par route. Every pub, before it closes.',
    'Hmph. The pub crawl is a game, not a simulation! I need someone to prove that a human can beat the model.',
    'But first, tell me a little about yourself.']);
  say('profDlg', 'What is your name?'); pq('nick'); $('nick').focus({preventScroll: true});
  await new Promise(res => { const ok = () => { if (!$('nick').value.trim()){ toast('Type a name first'); return; } res(); };
    $('bNickOk').onclick = ok; $('nick').onkeydown = e => { if (e.key === 'Enter') ok(); }; });
  S.profile.nickname = $('nick').value.trim().slice(0, 20); store.set('nick', S.profile.nickname);
  say('profDlg', `Right! So your name is ${esc(S.profile.nickname).toUpperCase()}! Which section are you from?`); pq('prog'); await waitChip('cProg');
  say('profDlg', 'And which year are you in?'); pq('year'); await waitChip('cYear');
  say('profDlg', 'How many Chalmers pub crawls have you been on?'); pq('crawls'); await waitChip('cCrawls');
  pq(null);
  if (profileMissing().length){ say('profDlg', 'Hmm, I missed something. Let\'s try again.'); return setTimeout(profIntro, 1500); }
  pmStore.set('profile', S.profile);
  $('bSkipTalk').hidden = true;
  await talk('profDlg', [`${S.profile.nickname.toUpperCase()}! Your very own PUBÉMON legend is about to unfold!`, 'Come with me to my lab.']);
  openLab();
}
$('bProfile').onclick = () => profIntro();

/* =================== the lab: five Pubéballs, one picks you =================== */
async function openLab(){
  show('s-crew'); if ($('stepbar')) $('stepbar').hidden = true; applyLevel(1);
  $('crewArt').innerHTML = ART.lab(); $('bCrew').hidden = true;
  await talk('labDlg', ['In these five PUBÉBALLS are five PUBÉMON.',
    'Normally a trainer picks their first PUBÉMON. But here, the PUBÉMON pick YOU!',
    'Go out on a normal pub crawl, just like you usually would. Not par! Your future partner is watching how you crawl.']);
  say('labDlg', 'Ready? Tap the button when you are!'); $('bCrew').hidden = false;
}
$('bCrew').onclick = () => { PM_STARTER_NIGHT = true; HUNT = false; startStory(); };

/* =================== the Pub Mart: answer questions for kr, buy drinks and items =================== */
const QCELLS = () => MODEL_QUEUES.wait60.flat().filter(v => v !== null).length;
let martBackTo = 's-hub';
function answered(){
  const n = pmStore.get('answers', 0) + 1; pmStore.set('answers', n);
  let got = ECON.answer;
  if (n % ECON.bonusEvery === 0){ got += ECON.bonus; confetti(60); }
  addMoney(got);
  toast(`+${got} kr`, n % ECON.bonusEvery === 0 ? `Bonus for ${n} answers!` : `${ECON.bonusEvery - n % ECON.bonusEvery} more answers to a ${ECON.bonus} kr bonus`, 1500);
}
function martHTML(){
  const ratedLeft = NP - pmStore.get('rated', []).length, qLeft = QCELLS() - pmStore.get('qdone', []).length, n = pmStore.get('answers', 0);
  const earn = (title, sub, id, label, off) => `<div class="row"><div><b>${title}</b><span>${sub}</span></div><button class="btn" id="${id}" ${off ? 'disabled' : ''}>${label}</button></div>`;
  const buy = k => `<div class="row"><i>${DRINK_ART[k]}</i><div><b>${esc(BAGNAME[k])} · ${ECON.price[k]} kr</b><span>${esc((DRINKS[k] || ITEMS[k]).about)} · you have ${bag()[k] || 0}</span></div><button class="btn ghost" data-buy="${k}" ${money() < ECON.price[k] ? 'disabled' : ''}>Buy</button></div>`;
  return `<div class="mart"><h3>PUB MART</h3><div class="wallet">${DRINK_ART.kr}<b>${money()} kr</b></div>
    <h4>Earn kr: answer questions (${ECON.answer} kr each)</h4>
    ${earn('Rate a pub', ratedLeft > 0 ? `${ratedLeft} pubs left to rate` : 'All pubs rated. Nice!', 'bMartRate', 'Rate', ratedLeft <= 0)}
    ${earn('This or that', 'Pick the pub you\'d rather go to', 'bMartTot', 'Play', false)}
    ${earn('Queue check', qLeft > 0 ? 'Is our queue time right? Tap to answer' : 'All checked. Wow!', 'bMartQ', 'Check', qLeft <= 0)}
    <div class="meter"><i style="width:${(n % ECON.bonusEvery)/ECON.bonusEvery*100}%"></i></div><p class="mute" style="margin:0 0 6px;font-size:15px">${ECON.bonus} kr bonus every ${ECON.bonusEvery} answers: ${n % ECON.bonusEvery}/${ECON.bonusEvery}</p>
    <h4>Buy</h4>${['lattol', 'cider', 'starkol', 'shot', 'water', 'kebab'].map(buy).join('')}</div>`;
}
function bindMart(root){
  root.querySelectorAll('[data-buy]').forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.buy;
    if (money() < ECON.price[k]) return; addMoney(-ECON.price[k]); addBag(k, 1); toast(`Bought 1 ${BAGNAME[k]}`, `${money()} kr left`, 1200); refreshMart(); });
  const go = (id, f) => { const b = root.querySelector('#' + id); if (b) b.onclick = e => { e.stopPropagation(); closeSheet(null); f(); }; };
  go('bMartRate', () => { startSwipe(); show('s-swipe'); });
  go('bMartTot', () => playTot());
  go('bMartQ', () => { $('qRuns').textContent = MODEL_QUEUES.runs; renderQTable(); $('qStatus').textContent = ''; show('s-qcheck'); });
}
function refreshMart(){
  const hub = $('hubMart'); if (hub && $('s-hub').classList.contains('on')){ hub.innerHTML = martHTML(); bindMart(hub); }
  const sh = document.querySelector('.sheet .mart'); if (sh){ sh.outerHTML = martHTML(); bindMart(document.querySelector('.sheet')); }
}
async function openMartSheet(){ martBackTo = 's-map'; const pr = sheet(martHTML() + '<div class="opts"><button class="btn ghost" data-v="null">Close</button></div>'); bindMart(document.querySelector('.sheet')); return pr; }
function martBack(){ if (martBackTo === 's-map' && HUNT){ show('s-map'); renderBagLine(); } else showHub(); }
/* rating: each pub earns kr once (per device). Unrated pubs come first. */
function pmOrder(){
  const done = new Set(pmStore.get('rated', []));
  const fresh = shuffle([...Array(NP).keys()].filter(j => !done.has(P[j].name))), old = shuffle([...Array(NP).keys()].filter(j => done.has(P[j].name)));
  return fresh.concat(old).slice(0, N_RATE);
}
function pmRated(j){
  const done = pmStore.get('rated', []);
  if (done.includes(P[j].name)) return;
  done.push(P[j].name); pmStore.set('rated', done); answered();
}
function pmAfterRating(){
  const p = S.profile, row = {id: S.id, version: CONFIG.VERSION, source: 'pubemon-ratings', nickname: p.nickname, programme: p.programme, year: p.year, crawls: p.crawls};
  P.forEach((pub, j) => { if (!swOrder.includes(j)) return; row['pop_' + pub.name] = S.rating[j] === DK ? '' : S.rating[j]; row['stay_' + pub.name] = S.stay[j] === DK ? '' : S.stay[j]; row['been_' + pub.name] = S.been[j]; });
  row.rated_pubs = JSON.stringify(swOrder); row.n_rated = swOrder.length;
  API.save('survey', row).catch(() => {});
  martBack(); return true;
}
function saveTot(before){
  const p = S.profile;
  API.save('survey', {id: S.id, version: CONFIG.VERSION, source: 'pubemon-tot', nickname: p.nickname, programme: p.programme, year: p.year, crawls: p.crawls,
    this_or_that_json: JSON.stringify(S.tot.slice(before))}).catch(() => {});
}
async function playTot(){
  const before = S.tot.length;
  for (let k = 0; k < 5; k++){ await thisOrThat(); answered(); }
  const more = await ask('Nice picks!', `<p>Five more? That's another ${5*ECON.answer} kr.</p>`, [{v: true, l: 'Five more'}, {v: false, l: 'Back'}]);
  saveTot(before);
  if (more) return playTot();
  martBack();
}
function pmQReward(key){
  const done = pmStore.get('qdone', []);
  if (done.includes(key)) return;
  done.push(key); pmStore.set('qdone', done); answered();
}

/* =================== the hub (between hunts) =================== */
function showHub(){
  HUNT = false; PM_STARTER_NIGHT = false; martBackTo = 's-hub';
  if ($('stepbar')) $('stepbar').hidden = true;
  const lv = level(), flown = lv === 1 || pmStore.get('flown', {})[lv];
  $('hubLevel').innerHTML = `<p class="mute" style="margin:0">Level ${lv} of ${N_LEVELS} · ${esc(LEVELS[lv].year)}</p><h2 style="margin:2px 0 4px">${esc(LEVELS[lv].name)}</h2><p style="margin:0">${esc(LEVELS[lv].intro)}</p>`;
  $('bHubHunt').textContent = flown ? `Start level ${lv}` : `Fly to level ${lv} with CBC`;
  $('hubTip').innerHTML = `<b>Need drinks to catch Pubémon?</b> Answer questions in the <b>Pub Mart</b> below. Every answer = ${ECON.answer} kr. You have ${bagThrowables(bag())} drink${bagThrowables(bag()) === 1 ? '' : 's'}.`;
  $('hubTeam').innerHTML = `<h3>Your team</h3><p class="mute" style="margin:0 0 6px;font-size:15px">The first one leads in battle. Tap a Pubémon to move it, heal it or put it in the box.</p>
    <div class="monlist">${team().map((m, i) => monRow(m, i, i === 0 ? '<span class="leadtag">LEAD</span>' : '')).join('')}</div>
    ${box().length ? `<h4 style="margin:12px 0 4px">Box (${box().length})</h4><div class="monlist" id="boxList">${box().map((m, i) => monRow(m, 'b' + i)).join('')}</div>` : ''}`;
  $('hubTeam').onclick = e => { const b = e.target.closest('.monrow'); if (b) manageMon(b.dataset.i); };
  $('hubMart').innerHTML = martHTML(); bindMart($('hubMart'));
  const got = new Set(badges());
  $('hubBadgeHead').textContent = `Badges · ${got.size} of ${ALL_PUB_NAMES.length}`;
  $('hubBadges').innerHTML = ALL_PUB_NAMES.map(n => { const pub = L1.pubs.find(p => p.name === n), gym = pub && pub.program && GYM_TEAM[pub.program];
    return `<div class="badge ${got.has(n) ? 'on' : ''} ${gym ? 'gym' : ''}" title="${esc(n)}${gym ? ' (gym)' : ''}">${esc(shortOf(n).slice(0, 4))}</div>`; }).join('');
  $('bHubDex').textContent = `Pubédex (${dexCount()} of ${DEX_TOTAL})`;
  $('hubBest').textContent = pmStore.get('best', 0) ? `Best hunt: ${pmStore.get('best', 0)} points` : '';
  renderBagLine(); show('s-hub');
}
async function manageMon(key){
  const inBox = String(key)[0] === 'b', i = +String(key).replace('b', ''), list = inBox ? box() : team(), m = list[i]; if (!m) return;
  const b = bag(), s = sp(m.sp), hurt = m.hp < maxHp(m);
  const opts = inBox ? [{v: 'take', l: team().length < 6 ? 'Move to team' : 'Swap with the last team member'}] :
    [...(i > 0 ? [{v: 'lead', l: 'Make it the lead'}] : []), ...(hurt && b.water ? [{v: 'water', l: `Give Water (${b.water})`}] : []), ...(hurt && b.kebab ? [{v: 'kebab', l: `Give Kebab (${b.kebab})`}] : []), ...(hurt && b.marsh ? [{v: 'marsh', l: `Give Golden marshmallow (${b.marsh})`}] : []),
     ...(team().length > 1 ? [{v: 'box', l: 'Put in the box'}] : [])];
  const v = await ask(`${s.name} · Lv${m.lv}`, `<div class="dexspr">${artOf(m.sp, m.v)}</div><p>${esc(typeName(s))} type · ${m.hp}/${maxHp(m)} HP · next level in ${xpFor(m.lv + 1) - m.xp} XP</p>${ABIL[m.sp] ? `<p class="mute">Abilities: ${abilText(m)}</p>` : ''}
    <p class="mute">Moves: ${movesOf(m).map(id => `${esc(MOVES[id].n)} (${esc(MOVES[id].type)})`).join(', ')}</p>`, opts.concat([{v: null, l: 'Close'}]));
  const t = team(), bx = box();
  if (v === 'lead'){ t.unshift(t.splice(i, 1)[0]); setTeam(t); }
  else if (v === 'water' || v === 'kebab' || v === 'marsh'){ addBag(v, -1); t[i].hp = Math.min(maxHp(t[i]), t[i].hp + ITEMS[v].heal); setTeam(t); }
  else if (v === 'box'){ bx.push(t.splice(i, 1)[0]); setTeam(t); setBox(bx); }
  else if (v === 'take'){ const x = bx.splice(i, 1)[0]; if (t.length >= 6) bx.push(t.pop()); t.push(x); setTeam(t); setBox(bx); }
  if (v) showHub();
}
$('bHubHunt').onclick = () => goToLevel();
$('bHubDex').onclick = () => openDex('s-hub');
$('bHubNew').onclick = async () => {
  const ok = await ask('Find another starter?', '<p>Play another normal pub crawl. The Pubémon that picks you joins your team (or your box). Everything else stays.</p>',
    [{v: true, l: 'Back to the lab'}, {v: false, l: 'Cancel'}]);
  if (ok) openLab();
};
$('bStHunt').onclick = () => goToLevel();
$('bStHub').onclick = () => showHub();
$('bEndHunt').onclick = () => pmStore.get('gameOver', false) && !pmStore.get('finalDone', false) ? finalShowdown() : goToLevel();
$('bEndHub').onclick = () => showHub();
$('bEndDex').onclick = () => openDex('s-huntend');
$('bQSkip').onclick = () => martBack();
let dexBack = 's-intro';
$('bDexBack').onclick = () => dexBack === 's-hub' ? showHub() : show(dexBack);

/* MENU on the map: team, bag, Pub Mart and Pubédex at any time */
document.querySelector('#s-map .hud').insertBefore($('pmMenu'), $('nextClose'));
$('pmMenu').onclick = async () => {
  const pr = sheet(`<h3>MENU</h3><div class="monlist">${team().map((m, i) => monRow(m, i, i === 0 ? '<span class="leadtag">LEAD</span>' : '')).join('') || '<p class="mute">No Pubémon yet. One of the five will pick you tonight!</p>'}</div>
    <p style="margin:12px 0 6px"><b>Bag</b></p><div class="bagline"></div>
    <div class="opts list">${team().length ? `<button class="btn" data-v='"mart"'>Pub Mart: earn kr, buy drinks</button>` : ''}<button class="btn ghost" data-v='"dex"'>Pubédex</button><button class="btn ghost" data-v="null">Close</button></div>`);
  renderBagLine();
  const sh = document.querySelector('.sheet');
  sh.querySelector('.monlist').onclick = e => { const b = e.target.closest('.monrow'); if (!b || b.dataset.i === '0') return;   // tap = make it the lead
    const t = team(); t.unshift(t.splice(+b.dataset.i, 1)[0]); setTeam(t); closeSheet(null); toast(`${sp(t[0].sp).name} leads now`); };
  const v = await pr;
  if (v === 'dex') openDex('s-map');
  if (v === 'mart') openMartSheet();
};

/* =================== night 1: which starter picks you =================== */
function starterScores(){
  const stays = ST.stays, n = stays.length, own = ownPubOf(S.profile.programme);
  const normal = stays.filter(s => !s.until_close).map(s => s.min), mean = a => a.reduce((x, y) => x + y, 0)/a.length;
  const avgStay = normal.length ? mean(normal) : n ? mean(stays.map(s => s.min)) : 60;
  const ownShare = n ? stays.filter(s => s.pub === own).length/n : 0;
  const qs = ST.queues.filter(q => q.est > 0 || q.wait_open > 0), skip = qs.length ? qs.filter(q => !q.joined).length/qs.length : 0;
  const joined = qs.filter(q => q.joined).map(q => q.est + (q.wait_open || 0)), maxJoined = joined.length ? Math.max(...joined) : 0;
  const pop = n ? mean(stays.map(s => P[s.pub].popularity)) : 0.5;
  return {
    loyalisk: ownShare*3 + (stays.filter(s => s.pub === own).length >= 2 ? 0.5 : 0),
    hopplix: (n - 3)*0.6 + (40 - avgStay)/40,
    smitlo: skip*2 + (qs.length && maxJoined <= 10 ? 0.6 : 0),
    slappoth: (avgStay - 50)/40 + (3 - n)*0.4,
    hypeacock: (pop - 0.55)*5 + (maxJoined >= 20 ? 0.8 : 0),
    _features: {pubs: n, avg_stay: Math.round(avgStay), own_share: +ownShare.toFixed(2), skip_rate: +skip.toFixed(2), longest_queue: maxJoined, avg_popularity: +pop.toFixed(2)}
  };
}
const rivalStarter = mine => (STARTERS.find(s => typeMult(s.type, sp(mine)) > 1) || STARTERS.find(s => s.id !== mine)).id;   // the one that beats yours
async function starterEnd(){
  ST.group = classify();
  const sc = starterScores(), pick = STARTERS.map(s => s.id).reduce((a, b) => sc[a] >= sc[b] ? a : b), s = sp(pick);
  const first = !team().length;
  const where = addToTeam(makeMon(pick, 5)); dexMark(pick, 'caught');
  if (first){ Object.entries(ECON.start).forEach(([k, n]) => addBag(k, n)); pmStore.set('rivalStarter', rivalStarter(pick)); }
  const f = sc._features;
  $('stText').innerHTML = `<h2>${esc(s.name.toUpperCase())} chose you!</h2><p>You're a <b>${esc(s.trait)}</b>. ${esc(s.why)}</p>
    <p class="mute" style="font-size:16px">How did it decide? ${info(`Tonight: ${f.pubs} pubs, about ${f.avg_stay} min per pub, ${Math.round(f.own_share*100)}% at your own section's pub, walked away from ${Math.round(f.skip_rate*100)}% of queues, longest queue ${f.longest_queue} min.`)}</p>
    <p>${esc(s.type)} type · strong against <b>${esc(strongText(s))}</b>.${where === 'box' ? ' Your team is full, so it went to your box.' : ''}</p>
    ${first ? `<div class="dlg" style="cursor:default"><span class="who">${PROF_LONG}</span>Here's a starter pack: ${ECON.start.lattol} Lättöl and ${ECON.start.water} Water. Throw drinks at wild PUBÉMON to catch them. Need more? Answer questions at the PUB MART to earn kr!</div>` : ''}`;
  renderLineup('stLineup');
  show('s-starter'); if ($('stepbar')) $('stepbar').hidden = true; $('stText').hidden = true; $('bStHunt').hidden = $('bStHub').hidden = true;
  setTimeout(async () => {
    renderLineup('stLineup', pick); $('stText').hidden = false; confetti();
    if (first){   // like the games: your rival takes the starter that beats yours and wants a battle right away
      $('bStNext').hidden = false;
      await new Promise(r => $('bStNext').onclick = r);   // read the reveal first
      $('bStNext').hidden = true;
      H = newHunt(); await trainerBattle(rivalTrainer(), {first: true});
    }
    $('bStHunt').hidden = $('bStHub').hidden = false;
  }, 1400);
  renderBagLine();
  const row = surveyRow(); row.source = 'pubemon-starter'; row.starter = pick;
  row.starter_scores = JSON.stringify(Object.fromEntries(Object.entries(sc).filter(([k]) => k[0] !== '_').map(([k, v]) => [k, +v.toFixed(2)]))); row.starter_features = JSON.stringify(f);
  try { await API.save('survey', row); } catch(e){ const box = store.get('failed', []); box.push({kind: 'survey', row}); store.set('failed', box); }
}

/* =================== trainers: the rival and the section spirits =================== */
const RIVAL_LINES = {
  1: {hello: ['Hello again, human. Your route is still suboptimal.'], lose: ['Unexpected result. Logging as outlier.']},
  2: {hello: ['Model version 2.0. Now with Covid restrictions.'], lose: ['Two outliers. That is... statistically uncomfortable.']},
  3: {hello: ['I have run this night 200 times. You lose in 194 of them.'], lose: ['Recalculating. Recalculating. Recalculating.']},
  4: {hello: ['I have done the maths. Statistically, you will lose. Battle!'], lose: ['Model updated. Humans are... unpredictable.']},
  final: {hello: ['Final simulation. 400 groups. One winner. It is me.', 'Whoever wins this battle is the true PAR CHAMPION. Battle!'], lose: ['Model updated. Humans are... unpredictable.']}};
const RIVAL_TEAM = {1: ['parcrew'], 2: ['parcrew', 'cubsec'], 3: ['cubsec', 'voi'], 4: ['parcrew', 'cubsec', 'voi'], final: ['parcrew', 'cubsec', 'voi', 'barstopp', 'ta']};
function rivalTrainer(final = false){
  const top = Math.max(5, ...team().map(m => m.lv)), st = pmStore.get('rivalStarter', 'hopplix');
  const first = !final && pmStore.get('rivalWins', 0) === 0 && !(H && H.rivalMet) && !HUNT;
  const key = final ? 'final' : level(), lv = first ? 4 : top + 1;
  const extra = first ? [] : RIVAL_TEAM[key];
  return {name: RIVAL, art: ART.rival(), kind: final ? 'final' : 'rival', team: [...extra.map((id, k) => makeMon(id, Math.max(3, lv - 3 + k%2))), makeMon(st, lv)],
    reward: ECON.rivalPerLevel*lv,
    hello: first ? ['I am the CrawlBot. I have simulated thousands of pub crawls and gone par on them all.', 'I have done the maths. Statistically, you will lose. Battle!'] : RIVAL_LINES[key].hello,
    win: first ? ['Unexpected result. Logging as outlier.'] : RIVAL_LINES[key].lose, lose: ['As predicted. Better luck next simulation.']};
}
function gymTrainer(j){
  const nb = gymBadges(), lv = 7 + 2*nb, ids = GYM_TEAM[P[j].program];
  return {name: gymName(j).toUpperCase(), art: ART.helgon(gymCol(j), P[j].program), kind: 'gym', pub: j, team: ids.map((id, k) => makeMon(id, lv - 1 + k)),
    reward: ECON.gymPerLevel*lv,
    hello: [`Welcome to the ${P[j].name} gym! I am the spirit of section ${SEC(P[j].program)}.`, GYM_LINE[P[j].program] || 'Show me what you\'ve got!', `Beat me and the ${P[j].name} badge is yours!`],
    win: [`Well fought! The ${P[j].name} badge is yours.`], lose: ['Come back when your team is stronger!']};
}

/* =================== the hunt =================== */
const newHunt = () => ({started: Date.now(), caught: [], encounters: [], trainers: [], noSpawnUntil: -1, bagStart: bag(), moneyStart: money(), score: 0, newDex: 0,
  got: new Set(), newBadges: [], prof: false, dry: 0, rivalMet: false});
function startHunt(){
  if (!team().length) return show('s-intro');
  if (pmStore.get('gameOver', false)) return showFinal();
  HUNT = true; PM_STARTER_NIGHT = false; martBackTo = 's-map';
  applyLevel(level());
  H = newHunt(); H.level = level();
  if ($('stepbar')) $('stepbar').hidden = true;
  startStory();
}
function pmModebar(){
  if (HUNT){ const n = H ? H.got.size : 0;
    const low = bagThrowables(bag()) <= 2;
    return `<b>LEVEL ${level()}: ${esc(LEVELS[level()].year)}</b> · Pubs tonight: ${n}/${NP}${n >= NP - 3 && n < NP ? ' · almost par!' : ''} <span class="bagline"></span>
      <span class="drinktip ${low ? 'low' : ''}">${low ? '⚠ Almost out of drinks!' : 'Need drinks?'} Tap <b>MENU → Pub Mart</b>: every answer = ${ECON.answer} kr</span>`; }
  return '<b>FIND YOUR PARTNER</b> · A normal night out, not par. Your future partner is watching how you crawl.';
}
function huntMenuLine(j){
  const badge = badges().includes(P[j].name);
  return `<p class="mute" style="font-size:16px">Getting in heals your team.${badge ? ' You have this badge.' : isGym(j) ? ` <b>Gym:</b> beat ${esc(gymName(j))} for the badge.` : ' First time here: you get its <b>badge</b>.'}</p>`;
}
async function pickStartPub(){
  const v = await ask(`${clockOf(0)} · ${esc(LEVELS[level()].name)}`, `<p><b>Level ${level()} (${esc(LEVELS[level()].year)}):</b> ${esc(LEVELS[level()].intro)}</p><p>Wild PUBÉMON hide along the paths between the pubs, and getting into a pub heals your team. Go par (every pub) or last until the end of the night to finish the level.</p><p>Pick the pub where your night starts.</p>`,
    P.map((p, j) => ({v: j, l: p.name, sub: p.open > 0 ? `opens ${clockOf(p.open)}` : ''})));
  ST.here = v ?? ST.here; ST.route = [ST.here]; drawStory(); focusOn('map', ST.here);
}
async function huntStock(j){   // you just got into pub j
  H.got.add(j);
  healAll(); toast('Your team is fully healed', P[j].name, 1600);
  if (!badges().includes(P[j].name)){
    if (isGym(j)){
      const go = await ask(`${P[j].name} gym`, `<p><b>${esc(gymName(j))}</b> guards this pub. Beat their team (Lv${7 + 2*gymBadges()}ish) to win the <b>${esc(P[j].name)} badge</b>.</p>`, [{v: true, l: 'Challenge!'}, {v: false, l: 'Not now'}]);
      if (go){ const won = await trainerBattle(gymTrainer(j)); if (won) giveBadge(j); healAll(); }
    } else giveBadge(j);
  }
  drawStory();
  if (H.got.size === NP && !H.prof){ H.prof = true; H.parT = ST.t; await sleep(700); await profBattle(); }
}
function giveBadge(j){
  pmStore.set('badges', badges().concat([P[j].name])); H.newBadges.push(P[j].name);
  setTimeout(() => { toast(`${P[j].name} badge!`, `${badges().length} of ${NP}`, 2400); confetti(60); }, 400);
}
function huntStayBonus(){}
async function profBattle(){
  confetti(200);
  await ask('PAR!', `<p>You got into <b>every pub</b> on the crawl! Someone very old walks up to you...</p>`, [{v: 1, l: '...?'}]);
  // the same professor every level: too strong for a fresh team, beatable once your team has seen a few crawls
  await battle(makeMon('prof', 16), POS[ST.here], [`You went PAR at ${clockOf(ST.t)}! In 80 years, I have only seen a few trainers do that.`, 'Every pub crawl is a game. Let\'s find the equilibrium.']);
}
function pickCreature(pos, t, ctx = {}){
  const L = LEVELS[level()];
  const w = WILD.map(c => (c.id === 'phadder' && L.phadderAllNight && !ctx.lind ? 5 : c.spawn(pos, t, ctx))*((L.boost || {})[c.id] || 1)), tot = w.reduce((a, b) => a + b, 0);
  if (!tot) return null;
  let r = Math.random()*tot;
  for (let i = 0; i < w.length; i++){ r -= w[i]; if (r <= 0) return WILD[i]; }
  return WILD[0];
}
const wildLevel = t => Math.max(2, Math.min(40, 3 + 2*(level() - 1) + Math.floor(Math.max(0, realT(t))/60) + Math.floor(Math.random()*3) - 1));   // later levels and later hours: stronger
const isLind = k => !!P[k] && (P[k].name === '12:an' || P[k].name === 'Café C');
async function huntWalk(from, j, w){
  const alive = team().some(m => m.hp > 0);
  if (isLind(from) !== isLind(j)){   // the tram to or from Lindholmen: no wild Pubémon on the way...
    await animateWalk('map', from, j, w, null); ST.t += w;
    // ...but the makerspace ghost sometimes waits at the stop
    if (isLind(j) && alive && Math.random() < 0.35) await battle(makeMon('ghost', wildLevel(ST.t)), POS[j]);
    return;
  }
  const lind = isLind(from) && isLind(j);   // the short walk between 12:an and Café C
  const steps = Math.max(1, w), at = pt => [POS[from][0] + (POS[j][0] - POS[from][0])*pt, POS[from][1] + (POS[j][1] - POS[from][1])*pt];
  const grass = [...Array(9).keys()].some(k => inGrass(at(k/8)));
  // most walks have an encounter; longer walks, tall grass and a dry spell make one more likely
  const p = lind ? 0.5 : (w <= 0 ? 0 : Math.min(0.95, 0.45 + 0.1*w + (grass ? 0.2 : 0) + 0.2*H.dry))*(LEVELS[level()].encounter || 1);
  const when = Math.random() < p && ST.t + w > H.noSpawnUntil ? 1 + Math.floor(Math.random()*steps) : -1;
  const rival = !lind && alive && !H.rivalMet && realT(ST.t) >= 90 && Math.random() < (LEVELS[level()].rivalAlways ? 0.6 : 0.25);   // the rival turns up once per level, sometimes (level 3: more often)
  const speed = Math.min(22, 420/steps);
  for (let k = 1; k <= steps; k++){
    await sleep(speed); if (w) ST.t += 1; setClock(ST.t); moveToken('map', from, j, k/steps);
    if (k !== when || ST.t < H.noSpawnUntil) continue;
    if (rival){ H.rivalMet = true; await trainerBattle(rivalTrainer()); continue; }
    const pos = at(k/steps), c = pickCreature(pos, ST.t, {lind});
    if (c){ H.dry = 0; await battle(makeMon(c.id, wildLevel(ST.t)), pos); }
  }
  if (when < 0) H.dry++;
}

/* =================== battle =================== */
const bEl = id => document.getElementById(id);
let TT = 0;   // the newest line wins: an older line that is still typing stops
// type a line into the battle text box; hold = wait for a tap before going on (like pressing A)
function typeText(txt, hold = true){
  const el = bEl('bText'), me = ++TT;
  return new Promise(res => {
    el.innerHTML = '<span class="tx"></span><span class="more" hidden>▼</span>';
    const tx = el.querySelector('.tx'), more = el.querySelector('.more');
    let i = 0;
    const full = () => { clearInterval(iv); i = txt.length; tx.textContent = txt; if (!hold) return res(); more.hidden = false; el.onclick = () => { el.onclick = null; res(); }; };
    const iv = setInterval(() => { if (me !== TT){ clearInterval(iv); return res(); } i += 2; tx.textContent = txt.slice(0, i); if (i >= txt.length) full(); }, 20);
    el.onclick = () => { if (i < txt.length) full(); };
  });
}
function menu(items, cols = 2){   // -> chosen value
  return new Promise(res => {
    const m = bEl('bMenu'); m.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`;
    m.innerHTML = items.map((it, i) => `<button class="bbtn ${it.cls || ''}" data-i="${i}" ${it.off ? 'disabled' : ''}>${it.l}${it.sub ? `<small>${it.sub}</small>` : ''}</button>`).join('');
    m.onclick = e => { const b = e.target.closest('[data-i]'); if (!b || b.disabled) return; m.innerHTML = ''; res(items[+b.dataset.i].v); };
  });
}
const barCls = f => f > .5 ? '' : f > .2 ? 'mid' : 'low';
function plateFoe(m){
  bEl('bFoeName').textContent = nm(m.sp); bEl('bFoeLv').textContent = 'Lv' + m.lv; bEl('bFoeType').textContent = typeName(sp(m.sp));
  const f = Math.max(0, m.hp)/maxHp(m); bEl('bHp').style.width = f*100 + '%'; bEl('bHp').className = barCls(f);
}
function plateMe(m){
  bEl('bMeName').textContent = nm(m.sp); bEl('bMeLv').textContent = 'Lv' + m.lv;
  const f = Math.max(0, m.hp)/maxHp(m); bEl('bMeHp').style.width = f*100 + '%'; bEl('bMeHp').className = barCls(f);
  bEl('bMeHpTxt').textContent = `${Math.max(0, m.hp)}/${maxHp(m)}`;
  bEl('bMeXp').style.width = Math.min(100, (m.xp - xpFor(m.lv))/(xpFor(m.lv + 1) - xpFor(m.lv))*100) + '%';
}
bEl('bHelp').onclick = e => { e.stopPropagation(); battleHelp(); };
function battleHelp(){
  sheet(`<h3>How battles work</h3>
    <p><b>FIGHT</b>: pick one of your Pubémon's moves. Some types are super effective against others (2× damage). The same type as the Pubémon gets a bonus.</p>
    <p><b>Types</b>: Adult beats Party and Loud · Party beats Chill and Loyal · Strategist beats Adult and Party · Chill beats Strategist and Adult · Loud beats Chill and Strategist · Loyal beats Loud.</p>
    <p><b>How drunk you are</b>: one drink per pub you've been to tonight. Adults (Cubsec, your TA, the professor...) are easier while you're sober (0-2 drinks) and harder once you've had 5. Barstopp is the other way round.</p>
    <p><b>BAG</b>: throw a drink to catch a wild Pubémon. <b>The lower its HP, the easier the catch</b>, so weaken it first, but don't knock it out! Better drinks catch more easily: Coffee &lt; Lättöl &lt; Cider &lt; Starköl &lt; Shot. Water and Kebab heal your Pubémon.</p>
    <p><b>PUBÉMON</b>: switch to another team member. It costs your turn.</p>
    <p><b>RUN</b>: get away from a wild Pubémon. You can't run from a trainer.</p>
    <p class="mute">Your Pubémon get XP and level up when they win. If your whole team faints, you can only run until the next pub, where everyone is healed. Getting into a pub heals everyone. Out of drinks? Earn kr at the Pub Mart (MENU on the map).</p>
    <div class="opts"><button class="btn" data-v="1">Got it</button></div>`);
}
async function throwAnim(drink, shakes, caught){
  const t = bEl('bBall'), foe = bEl('bFoeSpr');
  t.innerHTML = DRINK_ART[drink]; t.className = 'bball fly'; await sleep(650);
  foe.classList.add('gone'); t.className = 'bball sit';
  for (let k = 0; k < shakes; k++){ t.classList.add('shake'); await sleep(520); t.classList.remove('shake'); await sleep(220); }
  if (caught){ t.classList.add('caught'); await sleep(500); }
  else { t.className = 'bball'; foe.classList.remove('gone'); }
}
// emergency drinks in the middle of a battle: answer a couple of quick questions
async function earnInBattle(){
  const before = S.tot.length;
  for (let k = 0; k < ECON.outOfDrinks.questions; k++){ await thisOrThat(); pmStore.set('answers', pmStore.get('answers', 0) + 1); }
  saveTot(before); addBag(ECON.outOfDrinks.gives, 1);
  await typeText(`Thanks! You got 1 ${BAGNAME[ECON.outOfDrinks.gives]}.`);
}

/* you just ran out of drinks: say so clearly and offer the ways to get more */
async function outOfDrinksPopup(inBattle){
  const v = await sheet(`<div class="oodpop"><i>${DRINK_ART.lattol}</i><h3>You're out of drinks!</h3>
    <p>Answer questions to get more. <b>Every answer = ${ECON.answer} kr</b> at the Pub Mart, and a Lättöl costs ${ECON.price.lattol} kr.</p></div>
    <div class="opts list">${inBattle ? `<button class="btn" data-v='"quick"'>Answer ${ECON.outOfDrinks.questions} quick questions now: +1 Lättöl</button>` : `<button class="btn" data-v='"mart"'>Open the Pub Mart</button>`}
    <button class="btn ghost" data-v="null">Not now</button></div>`);
  if (v === 'quick') await earnInBattle();
  if (v === 'mart') openMartSheet();
}

/* how drunk you are: one drink per pub you've been to tonight. Adults are easier while you're sober, Barstopp once you're not */
const drinksTonight = () => HUNT && H ? H.got.size : 0;
function drunkMult(foe){
  if (!HUNT) return 1;
  const n = drinksTonight(), s = sp(foe.sp);
  if (typesOf(s).includes('Adult')) return n <= 2 ? 1.25 : n >= 5 ? 0.75 : 1;
  if (s.id === 'barstopp') return n <= 2 ? 0.75 : n >= 5 ? 1.25 : 1;
  return 1;
}
function drunkLine(foe){
  const n = drinksTonight(), m = drunkMult(foe), d = `${n} drink${n === 1 ? '' : 's'}`, adult = typesOf(sp(foe.sp)).includes('Adult');
  if (m === 1) return null;
  if (adult) return m > 1 ? `You've only had ${d}. You can look an adult in the eye: your attacks are stronger!`
                          : `You've had ${d}. You are way too drunk to argue with ${nm(foe.sp).toUpperCase()}. Your attacks are weaker!`;
  return m > 1 ? `You've had ${d}. Finally, someone on his level! Your attacks are stronger!`
               : `You've only had ${d}. You can't understand a word he says. Your attacks are weaker!`;
}

/* a pop quiz from your TA: rate a pub (a real answer for the model) to dodge */
async function popQuiz(){
  const j = Math.floor(Math.random()*NP);
  await typeText(`"Pop quiz! How good is ${P[j].name}?"`, false);
  const v = await menu(RATE.map((r, i) => ({v: i, l: `${r.e} ${r.l}`})).concat([{v: 'dk', l: 'Don\'t know'}, {v: 'skip', l: 'Skip the quiz', sub: 'take the hit'}]), 2);
  if (v === 'skip') return false;
  const p = S.profile, row = {id: S.id, version: CONFIG.VERSION, source: 'pubemon-popquiz', nickname: p.nickname, programme: p.programme, year: p.year, crawls: p.crawls, level: level()};
  row['pop_' + P[j].name] = v === 'dk' ? '' : RATE[v].v;
  API.save('survey', row).catch(() => {});
  const done = pmStore.get('rated', []); if (!done.includes(P[j].name)){ done.push(P[j].name); pmStore.set('rated', done); }
  answered();
  return true;
}
/* Tofsen's interview: a this-or-that question to dodge */
async function totInterview(){
  await typeText('"Quick, on camera: this pub or that one?"', false);
  const before = S.tot.length;
  await thisOrThat();
  const last = S.tot[S.tot.length - 1], ok = last && last.pick;
  saveTot(before);
  if (ok) answered();
  return !!ok;
}

/* one battle. foes: list of Pubémon; tr: the trainer (null = a wild Pubémon) -> 'won' | 'lost' | 'caught' | 'ran' | 'fled' | 'boom' | 'defeated' | 'deal' */
async function runBattle(foes, tr, pos, opening){
  const T = team(), save = () => setTeam(T);
  let mi = T.findIndex(m => m.hp > 0);
  const setStage = () => {
    const ov = bEl('battle'); ov.hidden = false; ov.classList.remove('out'); void ov.offsetWidth; ov.classList.add('in');
  };
  if (mi < 0){
    if (tr) return 'skipped';
    bEl('bFoeSpr').innerHTML = artOf(foes[0].sp); bEl('bFoeSpr').className = 'bspr foe'; bEl('bMeSpr').innerHTML = ''; plateFoe(foes[0]);
    bEl('bFoePlate').style.visibility = 'visible'; bEl('bBall').className = 'bball'; bEl('bText').innerHTML = '';
    setStage(); await sleep(400);
    await typeText(`A wild ${nm(foes[0].sp).toUpperCase()} appeared!`, false);
    dexMark(foes[0].sp, 'seen');
    bEl('bMenu').style.gridTemplateColumns = '1fr';
    await menu([{v: 'run', l: 'RUN', sub: 'your team has fainted: heal at the next pub'}], 1);
    await typeText('Got away safely!');
    if (H) H.encounters.push({id: foes[0].sp, lv: foes[0].lv, t: ST ? ST.t : 0, x: Math.round(pos[0]), y: Math.round(pos[1]), result: 'fainted-ran'});
    return 'ran';
  }
  const side = () => ({atk: 0, def: 0, spd: 0, acc: 0, eva: 0, flinch: false, last: false, lock: 0, hug: 0, once: new Set()});
  const me = side(), foe = side();
  let lastHit = 10, myLast = null, myPrev = null;   // Tit for tat hits back as hard as you hit last (twice as hard if you repeat a move)
  let fi = 0, F = foes[0], candy = false, turns = 0, foeTurns = 0, bomb = sp(F.sp).bomb || 0, result = '', attacked = false, twinDone = false, askedWay = false;
  const wild = !tr, myName = () => nm(T[mi].sp).toUpperCase(), foeName = () => (wild ? (sp(F.sp).legend ? '' : 'Wild ') : 'Foe ') + nm(F.sp).toUpperCase();
  const log = {id: F.sp, lv: F.lv, trainer: tr ? tr.kind : '', t: ST ? ST.t : 0, x: Math.round(pos[0]), y: Math.round(pos[1]), turns: 0, drinks: {}, result: ''};
  // set the stage
  bEl('bFoeSpr').innerHTML = tr ? tr.art : artOf(F.sp, F.v); bEl('bFoeSpr').className = 'bspr foe';
  bEl('bMeSpr').innerHTML = artOf(T[mi].sp, T[mi].v); bEl('bClock').textContent = HUNT && ST ? clockOf(ST.t) : '';
  bEl('bBall').className = 'bball'; bEl('bMenu').innerHTML = ''; bEl('bText').innerHTML = '';
  bEl('bFoePlate').style.visibility = tr ? 'hidden' : 'visible'; plateMe(T[mi]); if (!tr) plateFoe(F);
  setStage();
  await sleep(400);
  if (opening) for (const l of opening) await typeText(`${PROF}: ${l}`);
  if (tr){
    await typeText(`${tr.name} wants to battle!`);
    for (const l of tr.hello) await typeText(`${tr.name}: ${l}`);
    await typeText(`${tr.name} sent out ${nm(F.sp).toUpperCase()}!`, false);
    bEl('bFoeSpr').innerHTML = artOf(F.sp, F.v); bEl('bFoePlate').style.visibility = 'visible'; plateFoe(F); await sleep(500);
  } else {
    const s = sp(F.sp);
    if (s.appear) await typeText(s.appear);
    await typeText(s.legend ? `${PROF} wants to battle!` : `A wild ${nm(F.sp).toUpperCase()} appeared! (Lv${F.lv})${s.intro ? ' ' + s.intro : ''}`);
    if (dexMark(F.sp, 'seen') && !s.legend) await typeText('It was added to your Pubédex!');
    if (s.kebab){   // the delivery person: did you order a kebab?
      await typeText('"Did you order a kebab?"', false);
      const v = await menu([{v: 'buy', l: 'YES!', sub: `buy it: ${s.kebab} kr`, off: money() < s.kebab, cls: 'gold'}, {v: 'fight', l: 'NO', sub: 'battle', cls: 'red'}]);
      if (v === 'buy'){
        addMoney(-s.kebab); addBag('kebab', 1);
        await typeText(`You got a KEBAB for ${s.kebab} kr! He trudges off to look for building M2.`);
        log.result = 'deal'; if (H) H.encounters.push(log); return 'deal';
      }
      await typeText('"...Then who ordered this?" He looks very tired. And very angry.');
    }
  }
  await typeText(`Go! ${myName()}!`, false); await sleep(400);
  if (!pmStore.get('tut', false) && wild){
    pmStore.set('tut', true);
    await typeText(`${PROF}: Tip! Weaken it with FIGHT first, but don't knock it out. Then open your BAG and throw a drink!`);
    await typeText(`${PROF}: The lower its HP, the easier the catch. Tap ? any time to read how battles work.`);
  }
  let drunkShown = null;
  const showDrunk = async () => { if (drunkShown === F) return; drunkShown = F; const l = drunkLine(F); if (l) await typeText(l); };
  await showDrunk();

  const accMult = s => s >= 0 ? 1 : s === -1 ? 0.8 : 0.65;
  const stageMult = s => s >= 0 ? 1 + 0.5*s : s === -1 ? 2/3 : 0.5;
  const ownPub = () => ownPubOf(S.profile.programme);
  // one move by atkMon (on side atkSide) against defMon
  const useMove = async (atkMon, atkSide, defMon, defSide, id, mine) => {
    const mv = MOVES[id], an = mine ? myName() : foeName(), dn = mine ? foeName() : myName(), fill = t => t.replace(/\{t\}/g, dn).replace(/\{u\}/g, an);
    if (mine && id !== 'struggle'){ atkMon.pp = atkMon.pp || fullPP(atkMon); atkMon.pp[id] = Math.max(0, ppOf(atkMon, id) - 1); save(); }
    if (mine){ myPrev = myLast; myLast = id; attacked = true; }
    await typeText(`${an} used ${mv.n.toUpperCase()}!`, false); await sleep(350);
    if (mine){ bEl('bMeSpr').classList.add('lunge'); setTimeout(() => bEl('bMeSpr').classList.remove('lunge'), 400); }
    if (mv.once && atkSide.once.has(id)){ await typeText('But the six-pack is empty!'); return; }
    if (mv.once) atkSide.once.add(id);
    // the quiz moves: answer to dodge
    if (!mine && mv.fx === 'popquiz'){ if (await popQuiz()){ await typeText('Every answer is correct in a pop quiz! You dodge it. (+50 kr)'); return; } }
    if (!mine && mv.fx === 'tot'){ if (await totInterview()){ await typeText('Great quote! Tofsen lowers the camera. (+50 kr)'); return; } else await typeText('"No comment?" Tofsen gets the awkward silence on camera.'); }
    const strong = mv.pow*(mv.hits || 1) >= 65;
    const hitChance = mv.acc*accMult(atkSide.acc) - 15*Math.max(0, defSide.eva);
    if (Math.random()*100 >= hitChance){ await typeText(`${an}'s attack missed!`); return; }
    if (!mine && strong && has(defMon, 'side') && Math.random() < 0.25){ await typeText(`${dn} slips out the SIDE DOOR and dodges it!`); return; }
    if (mv.pow){
      if (mv.type === 'Normal' && sp(defMon.sp).ghost){ await typeText(`It doesn't affect the ${nm(defMon.sp).toUpperCase()}... it goes straight through!`); return; }
      let total = 0, eff = 1, crit = false;
      const hits = mv.hits || 1;
      for (let h = 0; h < hits && defMon.hp > 0; h++){
        let r;
        if (mv.tit){ const twice = myLast && myLast === myPrev; r = {dmg: Math.max(5, lastHit)*(twice ? 2 : 1), eff: 1, crit: false}; if (twice) await typeText('"You\'re predictable. In game theory, predictable means beatable."'); }
        else {
          const critP = mv.crit || (has(atkMon, 'main') ? 1/8 : 1/16);
          let d = Math.floor(Math.floor(Math.floor(2*atkMon.lv/5 + 2)*mv.pow*atkOf(atkMon)*stageMult(atkSide.atk)/(defOf(defMon)*stageMult(defSide.def)))/50) + 2;
          const stab = typesOf(sp(atkMon.sp)).includes(mv.type) ? 1.5 : 1, e = typeMult(mv.type, sp(defMon.sp)), c = Math.random() < critP;
          let extra = 1;
          if (mine) extra *= drunkMult(defMon);
          if (has(atkMon, 'turf') && ((tr && tr.pub === ownPub()) || (ST && ST.here === ownPub()))) extra *= 1.3;
          if (has(atkMon, 'crowd') && typesOf(sp(defMon.sp)).includes('Party')) extra *= 1.3;
          if (strong && has(defMon, 'beanbag')) extra *= 0.75;
          r = {dmg: Math.max(1, Math.floor(d*stab*e*(c ? 1.5 : 1)*extra*(0.85 + Math.random()*0.15))), eff: e, crit: c};
        }
        if (mine) lastHit = r.dmg;
        defMon.hp = Math.max(0, defMon.hp - r.dmg); total += r.dmg; eff = r.eff; crit = crit || r.crit;
        const spr = bEl(mine ? 'bFoeSpr' : 'bMeSpr'); spr.classList.add('hit'); setTimeout(() => spr.classList.remove('hit'), 300);
        mine ? plateFoe(defMon) : plateMe(defMon); save(); await sleep(hits > 1 ? 260 : 500);
      }
      if (hits > 1) await typeText(`Hit ${hits} times! One for each person on the rope.`);
      if (mv.tit) await typeText(`It hit back exactly as hard as ${dn} hit last time!`);
      if (crit) await typeText('A critical hit!');
      if (eff > 1) await typeText("It's super effective!"); else if (eff < 1) await typeText("It's not very effective...");
      if (mv.recoil && Math.random() < mv.recoil && atkMon.hp > 0){ atkMon.hp = Math.max(0, atkMon.hp - Math.ceil(maxHp(atkMon)/8)); mine ? plateMe(atkMon) : plateFoe(atkMon); save(); await typeText(`${an} sang so loudly it hurt itself!`); }
    }
    if (mv.chance && Math.random() >= mv.chance) return;
    const alive = defMon.hp > 0;
    switch (mv.fx){
      case 'flinch': if (!defSide.last && alive){ defSide.flinch = true; await typeText(fill(mv.txt)); } else await typeText('But it didn\'t work!'); break;
      case 'lower':
        if (!alive) break;
        if (has(defMon, 'pride')){ await typeText(`${dn}'s OVERALL PRIDE stops its attack from dropping!`); break; }
        if (defSide.atk > -2){ defSide.atk--; await typeText(fill(mv.txt)); } else if (!mv.pow) await typeText('Nothing happened!'); break;
      case 'lowerdef': if (alive && defSide.def > -2){ defSide.def--; await typeText(fill(mv.txt)); } break;
      case 'lowerspd': if (alive && defSide.spd > -2){ defSide.spd--; await typeText(fill(mv.txt)); } break;
      case 'loweracc': if (alive && defSide.acc > -2){ defSide.acc--; await typeText(fill(mv.txt)); } break;
      case 'raise': if (atkSide.atk < 2){ atkSide.atk++; await typeText(fill(mv.txt)); } else await typeText('It can\'t go any higher!'); break;
      case 'guard': if (atkSide.def < 2){ atkSide.def++; await typeText(fill(mv.txt)); } else await typeText('It can\'t go any higher!'); break;
      case 'fast': if (atkSide.spd < 2){ atkSide.spd++; await typeText(fill(mv.txt)); } else await typeText('It can\'t go any faster!'); break;
      case 'evade': if (atkSide.eva < 2){ atkSide.eva++; await typeText(fill(mv.txt)); } else await typeText('It can\'t hide any better!'); break;
      case 'heal': atkMon.hp = Math.min(maxHp(atkMon), atkMon.hp + Math.ceil(maxHp(atkMon)*(mv.amt || 0.25))); mine ? plateMe(atkMon) : plateFoe(atkMon); save(); await typeText(fill(mv.txt)); break;
      case 'share':
        [atkMon, defMon].forEach(m => { if (m.hp > 0) m.hp = Math.min(maxHp(m), m.hp + Math.ceil(maxHp(m)/5)); });
        plateMe(T[mi]); plateFoe(F); save(); await typeText(mv.txt); break;
      case 'refill':
        atkMon.hp = Math.min(maxHp(atkMon), atkMon.hp + Math.ceil(maxHp(atkMon)/4));
        if (mine) T.forEach(m => { if (m.hp > 0) m.hp = Math.min(maxHp(m), m.hp + Math.ceil(maxHp(m)/8)); });
        mine ? plateMe(atkMon) : plateFoe(atkMon); save(); await typeText(fill(mv.txt)); break;
      case 'lock': if (alive){ defSide.lock = 3; await typeText(fill(mv.txt)); } break;
      case 'hug': if (alive){ defSide.hug = 2; await typeText(fill(mv.txt)); } break;
      case 'reset': defSide.atk = Math.min(0, defSide.atk); defSide.def = Math.min(0, defSide.def); defSide.spd = Math.min(0, defSide.spd); defSide.eva = Math.min(0, defSide.eva); await typeText(fill(mv.txt)); break;
      case 'tram':
        if (!mine && wild){ await typeText(`${an} took the wrong tram! It's gone, off to Lindholmen.`); result = 'fled'; break; }
        if (!defSide.last && alive){ defSide.flinch = true; await typeText(fill(mv.txt)); } else await typeText('But it didn\'t work!'); break;
    }
  };
  // the foe's turn: wild specials first, then a move
  const foeTurn = async () => {
    if (F.hp <= 0 || result) return;
    const s = sp(F.sp);
    foeTurns++;
    if (foe.flinch){ foe.flinch = false; foe.last = true; await typeText(`${foeName()} has to wait!`); return; }
    foe.last = false;
    if (wild && s.gift === 'candy' && !attacked){ addBag('candy', 2); await typeText(`${foeName()} hands you 2 candy and skips off!`); result = 'fled'; return; }
    if (wild && s.hurry && foeTurns > s.hurry){
      const open = P.filter(p => p.close > ST.t), pub = open.length ? open[Math.floor(Math.random()*open.length)].name : 'Rotary';
      await typeText(`"Gotta go, ${pub} closes in 4 minutes!" The ${nm(F.sp).toUpperCase()} ran off.`); result = 'fled'; return;
    }
    if (wild && bomb){ bomb--; if (!bomb){ await typeText('The fuse runs out... BOOM! Confetti everywhere. Every Pubémon nearby runs away.'); confetti(160); if (H) H.noSpawnUntil = ST.t + 30; result = 'boom'; return; }
      await typeText([`The fuse is getting short... ${bomb} turn${bomb === 1 ? '' : 's'} left!`, 'Sssssss...', 'The XP:are looks proud. That\'s not good.'][2 - bomb] || `${bomb} turns left!`); }
    if (wild && s.id === 'dare' && turns >= 4 && Math.random() < 0.35){ await typeText(`${foeName()} got scared and ran back to its laptop!`); result = 'fled'; return; }
    if (s.hatHunt && Math.random() < 0.2){ await typeText(`${foeName()} looks around for its hat.`); return; }
    if (s.stumble && Math.random() < s.stumble){
      F.hp = Math.max(1, F.hp - Math.ceil(maxHp(F)/8)); plateFoe(F); await typeText(`${foeName()} tripped over his own feet! He hurt himself.`); return;
    }
    if (wild && s.directions && !askedWay && turns >= 2 && Math.random() < 0.3 && ST){
      askedWay = true;
      const ks = shuffle([...Array(NP).keys()]).slice(0, 2), d = k => Math.hypot(POS[k][0] - pos[0], POS[k][1] - pos[1]), right = d(ks[0]) <= d(ks[1]) ? ks[0] : ks[1];
      await typeText('"Excuse me... which pub is closest to here?"', false);
      const v = await menu(ks.map(k => ({v: k, l: P[k].name})));
      if (v === right){ const where = addToTeam(F); dexMark(F.sp, 'caught'); result = 'caught'; await typeText(`"Thanks! I'll stick with you, you know the way." ${nm(F.sp).toUpperCase()} joined your ${where}!`); return; }
      await typeText('"...Are you sure? That doesn\'t sound right." It doesn\'t trust you any more.'); return;
    }
    if (wild && !s.legend && Math.random() < 0.08){ await typeText(`${foeName()} ${['is checking its phone.', 'looks around for its friends.', 'is humming a sittning song.', 'watches you carefully.'][Math.floor(Math.random()*4)]}`); return; }
    let ms = movesOf(F).filter(id => !(MOVES[id].fx === 'heal' && F.hp > maxHp(F)*0.6) && !(MOVES[id].fx === 'flinch' && me.last) && !(MOVES[id].once && foe.once.has(id)));
    if (!ms.length) ms = movesOf(F).filter(id => MOVES[id].pow);
    if (!ms.length){ await typeText(`${foeName()} is watching you.`); return; }
    await useMove(F, foe, T[mi], me, ms[Math.floor(Math.random()*ms.length)], false);
  };
  // after any action: did someone faint?
  const afterFaints = async () => {
    if (F.hp <= 0 && !result){
      if (sp(F.sp).twin && !twinDone && wild){   // the Phadder faints, the Nollan fights on
        twinDone = true; F.hp = Math.ceil(maxHp(F)/2); plateFoe(F);
        await typeText('The Phadder fainted! But the Nollan is lost without its phadder... it fights on!'); return;
      }
      bEl('bFoeSpr').classList.add('gone');
      await typeText(`${foeName()} fainted!`);
      const s = sp(F.sp), gain = Math.max(1, Math.floor(s.xp*F.lv/7*(tr ? 1.5 : 1)));
      if (T[mi].hp > 0) await giveXp(T[mi], gain, save);
      if (tr && fi < foes.length - 1){
        fi++; F = foes[fi]; Object.assign(foe, side());
        await typeText(`${tr.name} sent out ${s === sp(F.sp) ? 'another ' : ''}${nm(F.sp).toUpperCase()}!`, false);
        bEl('bFoeSpr').innerHTML = artOf(F.sp, F.v); bEl('bFoeSpr').className = 'bspr foe'; plateFoe(F); await sleep(500);
        await showDrunk();
      } else result = tr ? 'won' : 'defeated';
    }
    if (T[mi].hp <= 0 && !result){
      const alive = T.map((m, i) => i).filter(i => T[i].hp > 0);
      if (!alive.length){ result = 'lost'; await typeText(`${myName()} fainted! You can heal your team at the next pub.`); return; }
      await typeText(`${myName()} fainted!`);
      await typeText('Choose your next Pubémon!', false);
      mi = await menu(alive.map(i => ({v: i, l: `${nm(T[i].sp)} Lv${T[i].lv}`, sub: `${T[i].hp}/${maxHp(T[i])} HP`})));
      Object.assign(me, side(), {lock: me.lock});
      bEl('bMeSpr').innerHTML = artOf(T[mi].sp, T[mi].v); plateMe(T[mi]); await typeText(`Go! ${myName()}!`, false); await sleep(400);
    }
  };
  // end of a round: Long Stay heals, counters tick down
  const endRound = async () => {
    if (me.lock) me.lock--; if (me.hug) me.hug--;
    if (!result && T[mi].hp > 0 && T[mi].hp < maxHp(T[mi]) && has(T[mi], 'stay')){
      T[mi].hp = Math.min(maxHp(T[mi]), T[mi].hp + Math.max(1, Math.floor(maxHp(T[mi])/16))); plateMe(T[mi]); save();
      await typeText(`${myName()} is having a LONG STAY. It gets some HP back.`);
    }
  };
  const mySpeed = () => spdOf(T[mi])*stageMult(me.spd)*(has(T[mi], 'hopper') ? 1 + 0.05*drinksTonight() : 1);
  const foeSpeed = () => spdOf(F)*stageMult(foe.spd);

  while (!result){
    turns++; log.turns = turns;
    if (me.flinch){ me.flinch = false; me.last = true; await typeText(`${myName()} has to wait!`); await foeTurn(); await afterFaints(); await endRound(); continue; }
    me.last = false;
    typeText(`What will ${myName()} do?`, false);
    const b = bag(), nThrow = bagThrowables(b), slip = has(T[mi], 'slip');
    const canRun = wild && (slip || !me.lock), canSwitch = slip || !me.hug;
    const act = await menu([
      {v: 'fight', l: 'FIGHT', sub: 'use a move', cls: 'red'},
      {v: 'bag', l: 'BAG', sub: wild ? `${nThrow} drink${nThrow === 1 ? '' : 's'} to throw` : 'heal with Water or Kebab', cls: 'gold'},
      {v: 'mon', l: 'PUBÉMON', sub: canSwitch ? 'switch' : 'stuck in a bear hug!', cls: 'blue', off: !canSwitch},
      ...(wild && sp(F.sp).gift === 'coffee' ? [{v: 'coffee', l: 'ACCEPT COFFEE', sub: 'befriend it', cls: 'blue'}] : []),
      {v: 'run', l: 'RUN', sub: !wild ? 'not from a trainer!' : me.lock && !slip ? `the doors are locked (${me.lock})` : me.lock ? 'SLIP AWAY!' : 'get away', off: !canRun}
    ]);
    if (act === 'run'){ result = 'ran'; await typeText(me.lock ? `${myName()} used SLIP AWAY! Got away through a side door!` : 'Got away safely!'); break; }
    if (act === 'coffee'){
      addBag('coffee', 2); const where = addToTeam(F); dexMark(F.sp, 'caught'); result = 'caught';
      await typeText(`You chat for a bit and get two coffees to go. ${nm(F.sp).toUpperCase()} joined your ${where}!`); break;
    }
    if (act === 'fight'){
      const ms = movesOf(T[mi]), anyPP = ms.some(id => ppOf(T[mi], id) > 0);
      typeText(anyPP ? 'Which move? (PP = uses left until the next pub)' : 'No PP left! It can only Struggle.', false);
      const id = await menu((anyPP ? ms.map(id => ({v: id, l: MOVES[id].n, off: ppOf(T[mi], id) <= 0,
          sub: `${MOVES[id].type}${MOVES[id].tit ? ' · hits back' : MOVES[id].pow ? ' · power ' + powText(MOVES[id]) : ' · ' + MOVES[id].fx}${MOVES[id].prio ? ' · first' : ''} · PP ${ppOf(T[mi], id)}/${MOVES[id].pp}`}))
        : [{v: 'struggle', l: 'Struggle', sub: 'Normal · power 35'}]).concat([{v: null, l: 'Back'}]));
      if (!id){ turns--; continue; }
      // who goes first: priority moves, Quick Visit on the first turn, then speed
      const fm = movesOf(F), foePrio = fm.some(m => MOVES[m].prio) && Math.random() < 0.5;
      const meFirst = MOVES[id].prio && !foePrio ? true : foePrio && !MOVES[id].prio ? false : (has(T[mi], 'quick') && turns === 1) || mySpeed() >= foeSpeed() || Math.random() < 0.1;
      if (meFirst){ await useMove(T[mi], me, F, foe, id, true); await afterFaints(); if (!result && F.hp > 0 && T[mi].hp > 0){ await foeTurn(); await afterFaints(); } }
      else { await foeTurn(); await afterFaints(); if (!result && T[mi].hp > 0 && F.hp > 0){ await useMove(T[mi], me, F, foe, id, true); await afterFaints(); } }
      await endRound(); continue;
    }
    if (act === 'mon'){
      const others = T.map((m, i) => i).filter(i => i !== mi && T[i].hp > 0);
      if (!others.length){ await typeText('You have no other Pubémon that can fight!'); turns--; continue; }
      typeText('Switch to which Pubémon?', false);
      const k = await menu(others.map(i => ({v: i, l: `${nm(T[i].sp)} Lv${T[i].lv}`, sub: `${T[i].hp}/${maxHp(T[i])} HP`})).concat([{v: null, l: 'Back'}]));
      if (k === null){ turns--; continue; }
      await typeText(`Come back, ${myName()}!`, false); await sleep(300);
      mi = k; Object.assign(me, side(), {lock: me.lock}); bEl('bMeSpr').innerHTML = artOf(T[mi].sp, T[mi].v); plateMe(T[mi]);
      await typeText(`Go! ${myName()}!`, false); await sleep(400);
      await foeTurn(); await afterFaints(); await endRound(); continue;
    }
    if (act === 'bag'){
      const opts = [];
      if (wild) Object.entries(DRINKS).forEach(([k, d]) => opts.push({v: k, l: `${d.n} ×${b[k] || 0}`, sub: d.about, off: !b[k]}));
      opts.push({v: 'water', l: `Water ×${b.water}`, sub: 'heals 20 HP', off: !b.water || T[mi].hp >= maxHp(T[mi])});
      opts.push({v: 'kebab', l: `Kebab ×${b.kebab}`, sub: 'heals all HP', off: !b.kebab || T[mi].hp >= maxHp(T[mi])});
      if (b.marsh) opts.push({v: 'marsh', l: `Golden marshmallow ×${b.marsh}`, sub: 'heals all HP', off: T[mi].hp >= maxHp(T[mi])});
      if (wild && b.candy) opts.push({v: 'candy', l: `Candy ×${b.candy}`, sub: 'next throw is easier'});
      if (wild && b.hat && F.sp === 'alliance') opts.push({v: 'hat', l: 'Lost hat', sub: 'give it back!'});
      if (wild && !nThrow) opts.push({v: 'earn', l: 'OUT OF DRINKS', sub: `answer ${ECON.outOfDrinks.questions} questions: +1 ${BAGNAME[ECON.outOfDrinks.gives]}`, cls: 'gold'});
      opts.push({v: null, l: 'Back'});
      typeText(wild ? (nThrow ? 'Which drink or item?' : 'You have no drinks left! Answer two quick questions for a Lättöl, or earn more kr at the Pub Mart.') : 'You can\'t catch a trainer\'s Pubémon! Heal instead?', false);
      const k = await menu(opts);
      if (!k){ turns--; continue; }
      if (k === 'earn'){ await earnInBattle(); turns--; continue; }
      if (k === 'water' || k === 'kebab' || k === 'marsh'){
        addBag(k, -1); T[mi].hp = Math.min(maxHp(T[mi]), T[mi].hp + ITEMS[k].heal); plateMe(T[mi]); save();
        await typeText(`${myName()} ${k === 'water' ? 'drank some water' : k === 'kebab' ? 'ate a kebab' : 'ate the golden marshmallow'}. HP restored!`); await foeTurn(); await afterFaints(); await endRound(); continue;
      }
      if (k === 'candy'){ addBag('candy', -1); candy = true; await typeText('You share a candy. It likes you a bit more.'); await foeTurn(); await afterFaints(); await endRound(); continue; }
      if (k === 'hat'){ addBag('hat', -1); await typeText('You hand back the lost hat. The Alliancare is overjoyed and joins you!'); result = 'caught'; addToTeam(F); dexMark(F.sp, 'caught'); break; }
      // a throw
      addBag(k, -1); log.drinks[k] = (log.drinks[k] || 0) + 1;
      let ball = DRINKS[k].ball*((DRINKS[k].strong || []).some(t => typesOf(sp(F.sp)).includes(t)) ? 2 : 1)*(candy ? 1.5 : 1); candy = false;
      const M = maxHp(F), a = (3*M - 2*F.hp)*sp(F.sp).catch*ball/(3*M), p = Math.min(1, a/255), q = Math.cbrt(p);
      let shakes = 0; while (shakes < 3 && Math.random() < q) shakes++;
      await typeText(`You threw a ${DRINKS[k].n.toUpperCase()}!`, false);
      await throwAnim(k, Math.max(1, shakes), shakes === 3);
      if (shakes === 3){
        result = 'caught';
        const where = addToTeam(F); dexMark(F.sp, 'caught', F.v);
        await typeText(`Gotcha! ${nm(F.sp).toUpperCase()} was caught!`);
        if (where === 'box') await typeText('Your team is full, so it was sent to your box.');
        break;
      }
      await typeText(['Oh no! It broke free!', 'Argh! Almost had it!', 'Aargh! So close!'][Math.min(2, shakes)]);
      if (!bagThrowables(bag())) await outOfDrinksPopup(true);
      await foeTurn(); await afterFaints(); await endRound(); continue;
    }
  }
  log.result = result; if (H) (tr ? H.trainers : H.encounters).push(log);
  return result;
}
async function giveXp(m, gain, save){
  m.xp += gain; await typeText(`${nm(m.sp).toUpperCase()} gained ${gain} XP!`, false); plateMe(m); save(); await sleep(600);
  while (m.xp >= xpFor(m.lv + 1)){
    const before = maxHp(m), old = movesOf(m); m.lv++; m.hp += maxHp(m) - before; save(); plateMe(m);
    await typeText(`${nm(m.sp).toUpperCase()} grew to Lv${m.lv}!`);
    const fresh = movesOf(m).filter(id => !old.includes(id));
    for (const id of fresh) await typeText(`${nm(m.sp).toUpperCase()} learned ${MOVES[id].n.toUpperCase()}!`);
    for (const [l, , n, d] of ABIL[m.sp] || []) if (l === m.lv){ await typeText(`${nm(m.sp).toUpperCase()} learned the ability ${n.toUpperCase()}! (${d})`); confetti(40); }
  }
}
async function closeBattle(){
  const ov = bEl('battle'); ov.classList.add('out'); await sleep(300); ov.hidden = true;
  if (ST && $('s-map').classList.contains('on')) drawStory();
  renderBagLine();
  if (HUNT && H && !bagThrowables(bag()) && !H.oodShown){ H.oodShown = true; await outOfDrinksPopup(false); }
}
async function blackout(free){   // the fainted message has already been shown; the team stays fainted until the next pub
  if (free){ healAll(); await typeText('Don\'t worry, that was just a practice battle. Your team has been healed.'); }
}
/* Kissekatt: no fighting, no catching. Pet him on three different meetings and he follows you */
async function catEncounter(F, pos){
  bEl('bFoeSpr').innerHTML = artOf('cat'); bEl('bFoeSpr').className = 'bspr foe'; bEl('bMeSpr').innerHTML = team()[0] ? artOf(team()[0].sp, team()[0].v) : '';
  bEl('bFoePlate').style.visibility = 'visible'; bEl('bFoeName').textContent = 'Kissekatt'; bEl('bFoeLv').textContent = ''; bEl('bFoeType').textContent = 'Cute';
  bEl('bHp').style.width = '100%'; bEl('bHp').className = ''; if (team()[0]) plateMe(team()[0]);
  bEl('bBall').className = 'bball'; bEl('bMenu').innerHTML = ''; bEl('bText').innerHTML = ''; bEl('bClock').textContent = HUNT && ST ? clockOf(ST.t) : '';
  const ov = bEl('battle'); ov.hidden = false; ov.classList.remove('out'); void ov.offsetWidth; ov.classList.add('in'); await sleep(400);
  await typeText('A cute cat appeared! He already has half of campus wrapped around his (cute) paw.');
  if (dexMark('cat', 'seen')) await typeText('It was added to your Pubédex!');
  let petted = false, res = 'left';
  for (;;){
    typeText('What will you do?', false);
    const v = await menu([{v: 'pet', l: 'PET', sub: petted ? 'more pets!' : 'he looks soft', cls: 'red'},
      {v: 'candy', l: 'GIVE CANDY', sub: bag().candy ? `you have ${bag().candy}` : 'no candy', cls: 'gold', off: !bag().candy},
      {v: 'leave', l: 'LEAVE', sub: 'bye, cat'}]);
    if (v === 'leave'){ await typeText('The cat watches you go. He doesn\'t care. (He cares a little.)'); break; }
    if (v === 'candy'){ addBag('candy', -1); await typeText('The cat takes the candy and walks away like he owns the campus. He does.'); res = 'candy'; break; }
    await typeText('The cat rolls over. It\'s a trap. You pet him anyway.');
    if (!petted){
      petted = true; res = 'pet';
      const n = pmStore.get('catPets', 0) + 1; pmStore.set('catPets', n);
      if (n >= 3 && !pmStore.get('mascot', false)){
        pmStore.set('mascot', true); dexMark('cat', 'caught'); confetti(120);
        await typeText('Kissekatt has decided you\'re his human now. He follows you around the map!');
        break;
      }
      await typeText(n === 1 ? 'He purrs. Maybe he\'ll remember you.' : 'He purrs louder. He definitely remembers you.');
    }
  }
  if (H) H.encounters.push({id: 'cat', lv: F.lv, t: ST ? ST.t : 0, x: Math.round(pos[0]), y: Math.round(pos[1]), result: res});
  return res;
}
/* a wild Pubémon */
async function battle(F, pos, opening = null){
  if (sp(F.sp).cat){ await catEncounter(F, pos); await closeBattle(); return 'cat'; }
  const res = await runBattle([F], null, pos, opening);
  const s = sp(F.sp);
  if (res === 'caught'){
    const isNew = (dex()[F.sp] || {}).caught === 1, pts = s.xp + (isNew ? 15 : 0);
    H.score += pts; if (isNew) H.newDex++; H.caught.push({id: F.sp, v: F.v || 0, lv: F.lv, pts});
    if (F.sp === 'candy') addBag('candy', 3);
    if (F.sp === 'kristna') addBag('coffee', 2);
    if (F.sp === 'dare'){ addBag('stains', 1); await typeText('You got GRASS STAINS! Proof that it touched grass.'); }
    if (F.sp === 'parcrew') await typeText('You caught the whole rope! All five of them.');
    confetti(s.legend ? 220 : 80);
    if (F.sp !== 'alliance' && !s.legend && Math.random() < 0.12){ addBag('hat', 1); await typeText('It dropped a hat... that looks like Alliansen\'s!'); }
    if (s.legend) await typeText(`${PROF}: A dominant strategy! I'll have to update my lecture notes.`);
  }
  if (res === 'defeated'){
    if (F.sp === 'ghost'){ addBag('benchy', 1); await typeText('It dropped a HALF-PRINTED BENCHY! Half a boat. It will never float.'); }
    if (s.legend) await typeText(`${PROF}: A dominant strategy! I'll have to update my lecture notes.`);
  }
  if (res === 'lost' && s.legend) await typeText(`${PROF}: Not yet. But you're converging.`);
  if (res === 'lost') await blackout(false);
  await closeBattle();
  return res;
}
/* a trainer battle: returns true if you won */
async function trainerBattle(tr, opts = {}){
  const res = await runBattle(tr.team, tr, ST ? POS[ST.here] : [0, 0]);
  if (res === 'skipped') return false;
  if (res === 'won'){
    bEl('bFoeSpr').innerHTML = tr.art; bEl('bFoeSpr').className = 'bspr foe'; bEl('bFoePlate').style.visibility = 'hidden';
    await typeText(`You defeated ${tr.name}!`);
    for (const l of tr.win) await typeText(`${tr.name}: ${l}`);
    addMoney(tr.reward); await typeText(`You got ${tr.reward} kr for winning!`);
    if (tr.kind === 'rival') pmStore.set('rivalWins', pmStore.get('rivalWins', 0) + 1);
    confetti(100);
  } else {
    if (tr.kind === 'rival' && opts.first) pmStore.set('rivalWins', 0);
    await blackout(!!opts.first);
  }
  if (opts.first) healAll();
  await closeBattle();
  return res === 'won';
}

const fmtMin = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m/60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
/* per-level leaderboard: earliest par time, best one per player */
API.pmboard = lv => {
  if (HAS_GAS) return new Promise((res, rej) => google.script.run.withSuccessHandler(res).withFailureHandler(rej).getPubemonBoard(lv));
  if (SHEET) return fetch(SHEET + '?action=pmboard&level=' + lv).then(r => r.json()).then(d => Array.isArray(d) ? d : []);
  return Promise.resolve(store.get('outbox', []).filter(x => x.kind === 'pubemon' && x.row.level === lv && x.row.par).map(x => ({nick: x.row.nickname, par_min: x.row.par_min})));
};
async function renderBoard(el, lv, mine){
  el.innerHTML = '<p class="mute">Loading the leaderboard...</p>';
  let rows = [];
  try { rows = await API.pmboard(lv); } catch(e){ el.innerHTML = '<p class="mute">Could not load the leaderboard.</p>'; return; }
  const best = {}; rows.forEach(r => { const k = (r.nick || '?').toLowerCase(); if (!best[k] || r.par_min < best[k].par_min) best[k] = r; });
  const list = Object.values(best).sort((x, y) => x.par_min - y.par_min), me = (S.profile.nickname || '').toLowerCase();
  const pos = list.findIndex(r => (r.nick || '').toLowerCase() === me);
  el.innerHTML = `<h3 style="margin:0 0 6px">Level ${lv} leaderboard: earliest par</h3>` + (list.length ? `<ol class="board">${list.slice(0, 8).map((r, i) =>
      `<li class="${i === pos ? 'me' : ''}"><span>${esc(r.nick || '?')}</span><b>${fmtMin(r.par_min)}</b></li>`).join('')}</ol>
      ${pos >= 8 ? `<p class="mute">You: #${pos + 1} of ${list.length} (${fmtMin(list[pos].par_min)})</p>` : ''}`
    : '<p class="mute">Nobody has gone par on this level yet. Be the first!</p>') +
    (!ONLINE ? '<p class="mute" style="font-size:14px">Test mode: only the scores from this browser are shown.</p>' : '');
}
async function huntEnd(){
  const lv = H.level, par = H.parT !== undefined, parMin = par ? BASE_MIN + H.parT : null, nPubs = NP, got = H.got.size;
  const best = Math.max(pmStore.get('best', 0), H.score); pmStore.set('best', best);
  const results = pmStore.get('results', {}); results[lv] = {par, parMin, got, n: nPubs, caught: H.caught.length, score: H.score}; pmStore.set('results', results);
  const won = H.trainers.filter(x => x.result === 'won').length;
  const p = S.profile, row = {id: S.id, version: CONFIG.VERSION, nickname: p.nickname, programme: p.programme, year: p.year, crawls: p.crawls,
    level: lv, level_name: LEVELS[lv].year, par, par_min: par ? parMin : '', par_clock: par ? fmtMin(parMin) : '',
    lead: (team()[0] || {}).sp, team: JSON.stringify(team().map(m => `${m.sp}:${m.lv}`)), score: H.score, n_caught: H.caught.length, n_encounters: H.encounters.length,
    trainers_json: JSON.stringify(H.trainers), new_dex: H.newDex, badges_new: JSON.stringify(H.newBadges), money_start: H.moneyStart, money_end: money(),
    start_pub: P[ST.route[0]] ? P[ST.route[0]].name : '', leave_min: ST.leave, end_reason: ST.endReason, pubs_visited: got, pubs_total: nPubs, pub_visits: ST.stays.length,
    walk_min: ST.walkMin, queue_min: ST.queueMin, duration_s: Math.round((Date.now() - H.started)/1000),
    bag_start: JSON.stringify(H.bagStart), bag_end: JSON.stringify(bag()),
    caught_json: JSON.stringify(H.caught), encounters_json: JSON.stringify(H.encounters),
    choices_json: JSON.stringify(ST.choices), queues_json: JSON.stringify(ST.queues), stays_json: JSON.stringify(ST.stays), route_json: JSON.stringify(ST.route.map(j => P[j] ? P[j].name : j))};
  applyLevel(1);   // back to today's pubs for the Pub Mart and the queue check
  if (lv < N_LEVELS) pmStore.set('level', lv + 1); else pmStore.set('gameOver', true);
  $('heHead').textContent = par ? `Level ${lv}: PAR at ${fmtMin(parMin)}!` : `Level ${lv} is over`;
  $('heSub').textContent = par ? `You got into all ${nPubs} pubs. ${LEVELS[lv].year}: ${LEVELS[lv].name}.` : `The night is over: ${got} of ${nPubs} pubs. Go par next time to get on the leaderboard!`;
  $('heScore').innerHTML = `<div class="stat"><b>${H.score}</b>points</div><div class="stat"><b>${H.caught.length}</b>caught</div>
    <div class="stat"><b>${H.newBadges.length}</b>new badge${H.newBadges.length === 1 ? '' : 's'}</div><div class="stat"><b>${won}</b>trainers beaten</div>`;
  $('heCaught').innerHTML = H.caught.length ? H.caught.map(x => `<div class="pmst"><div class="spr">${artOf(x.id)}</div><b>${esc(sp(x.id).name)}</b><small>Lv${x.lv}</small></div>`).join('') : '';
  $('bEndHunt').textContent = lv < N_LEVELS ? `Fly to level ${lv + 1} with CBC` : 'The final battle: CrawlBot';
  show('s-huntend'); if (H.score || par) confetti();
  try { await API.save('pubemon', row); } catch(e){ const box = store.get('failed', []); box.push({kind: 'pubemon', row}); store.set('failed', box); }
  renderBoard($('heBoard'), lv, parMin);
}
/* CBC's balloon takes you to the next crawl. On the way you can grill a marshmallow over the burner */
function grillMarshmallow(){
  return new Promise(res => {
    let x = 0, done = false; const t0 = performance.now(), dur = 3200;
    sheet(`<div class="grill"><h3>Grill a marshmallow</h3><p>Take it off the burner when it's <b>golden</b>!</p>
      <div class="mm" id="mm"></div><div class="gbar"><i id="gPos"></i></div>
      <div class="opts"><button class="btn" id="bGrill">Take it off!</button></div></div>`, {dismiss: false});
    const col = k => { const c = k < .55 ? [[244,244,238],[240,214,150]] : k < .75 ? [[240,214,150],[232,168,58]] : [[160,90,40],[40,24,18]];
      const f = k < .55 ? k/.55 : k < .75 ? (k - .55)/.2 : Math.min(1, (k - .75)/.25); return `rgb(${c[0].map((v, i) => Math.round(v + (c[1][i] - v)*f)).join(',')})`; };
    const step = now => { if (done) return; x = Math.min(1, (now - t0)/dur);
      const mm = document.getElementById('mm'), g = document.getElementById('gPos'); if (mm){ mm.style.background = col(x); g.style.left = `calc(${x*100}% - 2px)`; }
      if (x >= 1) return finish(); requestAnimationFrame(step); };
    const finish = () => { if (done) return; done = true; closeSheet(null); res(x < .55 ? 'early' : x < .75 ? 'golden' : 'burnt'); };
    document.getElementById('bGrill').onclick = finish;
    requestAnimationFrame(step);
  });
}
function balloonTrip(lv){
  return new Promise(async res => {
    const ov = $('balloonOv'); ov.hidden = false; ov.classList.remove('fly'); void ov.offsetWidth; ov.classList.add('fly');
    $('balloonImg').innerHTML = ART.balloon();
    await talk('balloonDlg', [`Hold on to your drinks! Next stop: ${LEVELS[lv].year}, ${LEVELS[lv].name.replace(/^The /, 'the ')}.`, LEVELS[lv].intro], 'CBC');
    const g = await ask('CBC', '<p>"The burner is nice and hot. Want to grill a marshmallow on the way?"</p>', [{v: true, l: 'Grill one!'}, {v: false, l: 'No thanks'}]);
    if (g){
      const r = await grillMarshmallow();
      if (r === 'golden'){ addBag('marsh', 1); confetti(60); await talk('balloonDlg', ['Perfectly golden. CBC nods in respect.', 'You got a GOLDEN MARSHMALLOW! It fully heals one Pubémon.'], 'CBC'); }
      else if (r === 'early') await talk('balloonDlg', ['Still cold in the middle. You eat it anyway.'], 'CBC');
      else await talk('balloonDlg', ['It\'s on fire! "That\'s how balloons crash, you know."'], 'CBC');
    }
    await talk('balloonDlg', ['Land wherever you like!'], 'CBC');
    ov.hidden = true; pmStore.set('flown', Object.assign(pmStore.get('flown', {}), {[lv]: true})); res();
  });
}
async function goToLevel(){
  if (pmStore.get('gameOver', false)) return showFinal();
  const lv = level();
  if (lv > 1 && !pmStore.get('flown', {})[lv]) await balloonTrip(lv);
  startHunt();
}
async function finalShowdown(){
  pmStore.set('finalDone', true);
  applyLevel(1); healAll();
  const won = await trainerBattle(rivalTrainer(true), {final: true});
  if (won){
    pmStore.set('champion', true);
    await ask('PAR CHAMPION!', `<div class="dexspr">${ART.prof()}</div><p>${esc(PROF_LONG)}: "You did it! The model said you would lose. The model was wrong."</p>
      <p>"The pub crawl is a game, not a simulation. From today, <b>${esc((S.profile.nickname || 'you').toUpperCase())}</b> is the PAR CHAMPION!"</p>`, [{v: 1, l: 'Roll the credits'}]);
    await credits();
  }
  showFinal();
}
/* the credits roll over the map while the pubs close one by one */
function credits(){
  return new Promise(res => {
    const ov = $('creditsOv'), order = P.map((p, j) => j).sort((a, b) => P[a].close - P[b].close);
    $('cMap').innerHTML = `<div class="cm"><img src="${window.MAP_IMG}" alt="">${P.map((p, j) => `<i class="dot" id="cd${j}" style="left:${POS[j][0]/MAP_W*100}%;top:${POS[j][1]/MAP_H*100}%"></i>`).join('')}</div>`;
    const t = team();
    $('cRoll').innerHTML = `<h2>PUBÉMON</h2><p>A satire of a certain monster game, made for the Chalmers pub crawl</p>
      <p class="big"><b>PAR CHAMPION</b></p><p>${esc((S.profile.nickname || 'You').toUpperCase())}</p>
      <p class="big"><b>Starring</b></p>${t.map(m => `<p>${esc(sp(m.sp).name)} (Lv${m.lv})</p>`).join('')}
      <p class="big"><b>Also starring</b></p><p>CrawlBot, as itself</p><p>My 80-year-old game-theory professor</p><p>CBC and their balloon</p><p>Cubsec, who closed every door</p><p>Barstopp, who never got in</p><p>Kissekatt, who belongs to nobody</p>
      <p class="big"><b>Pubs</b></p>${order.map(j => `<p>${esc(P[j].name)}</p>`).join('')}
      <p class="big">Every pub has closed.</p><p>Thanks for crawling!</p>`;
    ov.hidden = false;
    const timers = order.map((j, k) => setTimeout(() => { const d = document.getElementById('cd' + j); if (d) d.classList.add('off'); }, 1500 + k*1200));
    const end = () => { timers.forEach(clearTimeout); clearTimeout(stop); ov.hidden = true; ov.onclick = null; res(); };
    const stop = setTimeout(end, 27000);
    ov.onclick = end;
  });
}
function showFinal(){
  applyLevel(1);
  const champ = pmStore.get('champion', false), fought = pmStore.get('finalDone', false);
  $('finChamp').innerHTML = champ ? `<h3>PAR CHAMPION</h3><p>You beat CrawlBot. Humans: 1, model: 0.</p><button class="btn ghost" id="bFinCredits">Watch the credits again</button>`
    : `<h3>CrawlBot is still the champion</h3><p>${fought ? '"As predicted."' : 'One battle left.'} Beat it to become the PAR CHAMPION.</p><button class="btn" id="bFinRematch">${fought ? 'Rematch CrawlBot' : 'The final battle: CrawlBot'}</button>`;
  if ($('bFinCredits')) $('bFinCredits').onclick = () => credits();
  if ($('bFinRematch')) $('bFinRematch').onclick = () => finalShowdown();
  const r = pmStore.get('results', {});
  $('finRows').innerHTML = [1, 2, 3, 4].map(lv => { const x = r[lv];
    return `<tr><td>${lv}. ${esc(LEVELS[lv].year)}</td><td>${x ? (x.par ? `<b>PAR ${fmtMin(x.parMin)}</b>` : `${x.got}/${x.n} pubs`) : '-'}</td><td>${x ? x.caught : '-'}</td></tr>`; }).join('');
  $('finTeam').innerHTML = team().map((m, i) => monRow(m, i)).join('');
  $('finStats').innerHTML = `<div class="stat"><b>${dexCount()}/${DEX_TOTAL}</b>Pubédex</div><div class="stat"><b>${badges().length}</b>badges</div><div class="stat"><b>${pmStore.get('best', 0)}</b>best level score</div>`;
  $('finBoardSel').innerHTML = [1, 2, 3, 4].map(lv => `<button class="chip ${lv === 1 ? 'sel' : ''}" data-lv="${lv}">Level ${lv}</button>`).join('');
  $('finBoardSel').onclick = e => { const b = e.target.closest('[data-lv]'); if (!b) return; $('finBoardSel').querySelectorAll('.chip').forEach(c => c.classList.toggle('sel', c === b)); renderBoard($('finBoard'), +b.dataset.lv); };
  renderBoard($('finBoard'), 1);
  show('s-final'); confetti(150);
}
$('bFinNew').onclick = () => $('bNewGame').onclick();
$('bFinDex').onclick = () => openDex('s-final');

/* =================== Pubédex =================== */
function openDex(back){
  dexBack = back;
  const d = dex(), all = SPECIES;
  $('dexHead').textContent = `Pubédex · ${dexCount()} of ${DEX_TOTAL}`;
  $('dexGrid').innerHTML = all.map((c, i) => { const e = d[c.id] || {}, seen = e.seen || e.caught;
    return `<button class="dexc ${e.caught ? 'got' : seen ? 'seen' : 'unk'} ${c.legend && seen ? 'legend' : ''}" data-i="${i}"><span class="no">${String(i+1).padStart(3, '0')}</span>
      <div class="spr">${!seen ? '<span class="unkq">?</span>' : artOf(c.id)}</div><b>${seen ? esc(c.name) : '???'}</b>${e.caught > 1 ? `<small>×${e.caught}</small>` : ''}</button>`; }).join('');
  $('dexGrid').onclick = ev => { const b = ev.target.closest('[data-i]'); if (!b) return; const c = all[+b.dataset.i], e = d[c.id] || {};
    if (!(e.seen || e.caught)){ toast('Not seen yet', 'Keep exploring', 1500); return; }
    sheet(`<div class="dexspr">${artOf(c.id)}</div><h3>${esc(c.name)}</h3><p class="mute">Type: ${esc(typeName(c))} · strong against ${esc(strongText(c))}${c.starter ? ' · starter' : ''}${c.legend ? ' · LEGENDARY' : ''}</p>${ABIL[c.id] ? `<p class="mute">Abilities: ${ABIL[c.id].map(([l, k, n, d]) => `${n} (Lv${l}): ${d}`).join(' · ')}</p>` : ''}
      <p>${e.caught ? esc(c.dex) : 'Seen but not caught yet. Catch it to read its entry.'}</p>
      ${e.caught ? `<p class="mute">Moves: ${c.learn.map(([l, id]) => `${esc(MOVES[id].n)}${l > 1 ? ` (Lv${l})` : ''}`).join(', ')}</p>` : ''}
      ${e.variants && e.variants.length ? `<p class="mute">Variants caught: ${esc(e.variants.join(', '))}</p>` : ''}
      <p class="mute">Seen ${e.seen || 0}× · caught ${e.caught || 0}×</p><div class="opts"><button class="btn" data-v="1">Close</button></div>`); };
  show('s-dex');
}

/* start */
if (pmStore.get('profile', null)) S.profile = pmStore.get('profile');
pmIntro(); renderBagLine();
window.__pm = {battle: id => battle(makeMon(id, wildLevel(ST.t)), POS[ST.here]), profBattle: () => profBattle(), rival: () => trainerBattle(rivalTrainer()),
  gym: j => trainerBattle(gymTrainer(j)), team, bag, addBag, addMoney, money, setTeam, makeMon, healAll, H: () => H, fight: (id, lv) => battle(makeMon(id, lv), POS[ST.here]), credits: () => credits(), final: () => finalShowdown()};

/* Skip: jump past the professor's talking */
document.querySelectorAll('.bskip').forEach(b => b.onclick = () => { TALK_SKIP = true; document.querySelectorAll('.dlg').forEach(d => d._skip && d._skip()); });
