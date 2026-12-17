/**
 * Pub Crawl Night: backend for the data-collection game.
 *
 * Paste this into Extensions > Apps Script of a Google Sheet, then
 * Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * The game itself (index.html) is hosted elsewhere, e.g. GitHub Pages, and
 * sends its answers here: put this deployment's /exec link in the game's
 * CONFIG.SHEET_URL.
 *
 * Every finished game adds a row to the tab "survey" (the story + pub ratings)
 * or "par" (one row per Par Challenge attempt). Columns are created
 * automatically the first time they appear.
 */

const ALLOWED_TABS = ['survey', 'par', 'queues', 'pubemon'];

/** GET ?action=leaderboard returns the leaderboard, ?action=stats everyone's pub ratings, as JSON. */
function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'leaderboard') return json_(getLeaderboard());
  if (e && e.parameter && e.parameter.action === 'stats') return json_(getStats());
  if (e && e.parameter && e.parameter.action === 'pmboard') return json_(getPubemonBoard(Number(e.parameter.level) || 1));
  return json_({ok: true, info: 'Pub Crawl Night backend is running.'});
}

/** The game POSTs {kind: 'survey' | 'par' | 'queues', row: {...}} as plain text. */
function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    saveRow(body.kind, body.row);
    return json_({ok: true});
  } catch (err) {
    return json_({ok: false, error: String(err)});
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Appends one row to the "survey" or "par" tab. */
function saveRow(kind, row) {
  if (ALLOWED_TABS.indexOf(kind) < 0) throw new Error('Unknown tab');
  if (!row || typeof row !== 'object') throw new Error('Bad row');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName(kind) || ss.insertSheet(kind);
    let headers = sh.getLastColumn() > 0
      ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String)
      : ['received'];
    const keys = Object.keys(row).slice(0, 250);
    const missing = keys.filter(k => headers.indexOf(k) < 0);
    if (missing.length || sh.getLastRow() === 0) {
      headers = headers.concat(missing);
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      sh.setFrozenRows(1);
    }
    const out = headers.map(h => h === 'received' ? new Date() : clean_(row[h]));
    sh.appendRow(out);
  } finally {
    lock.releaseLock();
  }
  return 'ok';
}

/** Leaderboard rows for the game (best run per nickname is picked in the game). */
function getLeaderboard() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('par');
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getDataRange().getValues(), h = v[0].map(String);
  const iN = h.indexOf('nickname'), iF = h.indexOf('finished'), iM = h.indexOf('finish_min'), iV = h.indexOf('visited');
  return v.slice(1).map(r => ({
    nick: String(r[iN]).slice(0, 20),
    finished: r[iF] === true || String(r[iF]).toLowerCase() === 'true',
    finish_min: Number(r[iM]) || 0,
    visited: Number(r[iV]) || 0
  }));
}

/** Pubémon: everyone who went par on a level, earliest first: [{nick, id, par_min}] (par_min = minutes after midnight, 15:00 = 900). */
function getPubemonBoard(level) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('pubemon');
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getDataRange().getValues(), h = v[0].map(String);
  const iN = h.indexOf('nickname'), iL = h.indexOf('level'), iP = h.indexOf('par'), iM = h.indexOf('par_min'), iI = h.indexOf('id');
  if (iL < 0 || iM < 0) return [];
  return v.slice(1)
    .filter(r => Number(r[iL]) === level && (r[iP] === true || String(r[iP]).toLowerCase() === 'true') && r[iM] !== '')
    .map(r => ({nick: String(r[iN]).slice(0, 20), id: String(r[iI]), par_min: Number(r[iM])}))
    .sort((a, b) => a.par_min - b.par_min);
}

/** Everyone's ratings per pub: {pubs: {name: {n, mean, sd}}} from the pop_<name> columns of "survey". */
function getStats() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('survey');
  const pubs = {};
  if (!sh || sh.getLastRow() < 2) return {pubs: pubs};
  const v = sh.getDataRange().getValues(), h = v[0].map(String);
  h.forEach((name, c) => {
    if (name.indexOf('pop_') !== 0 || name === 'pop_dont_know') return;
    let n = 0, s = 0, ss = 0;
    for (let r = 1; r < v.length; r++) {
      const x = v[r][c];
      if (x === '' || x === null || isNaN(Number(x))) continue;
      const y = Number(x); n++; s += y; ss += y * y;
    }
    if (n) { const m = s / n; pubs[name.slice(4)] = {n: n, mean: m, sd: Math.sqrt(Math.max(0, ss / n - m * m))}; }
  });
  return {pubs: pubs};
}

/** Keep cells short and stop text from being read as a formula. */
function clean_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  let s = String(v).slice(0, 45000);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
