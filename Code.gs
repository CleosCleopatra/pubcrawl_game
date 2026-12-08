/**
 * Pub Crawl Night: backend for the data-collection game.
 *
 * Paste this into Extensions > Apps Script of a Google Sheet, add an HTML
 * file called "index" containing index.html, then Deploy > New deployment >
 * Web app (Execute as: Me, Who has access: Anyone). Share the /exec link.
 *
 * Every finished game adds a row to the tab "survey" (the story + pub ratings)
 * or "par" (one row per Par Challenge attempt). Columns are created
 * automatically the first time they appear.
 */

const ALLOWED_TABS = ['survey', 'par'];

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Pub Crawl Night')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Called from the game with google.script.run.saveRow(kind, row). */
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

/** Keep cells short and stop text from being read as a formula. */
function clean_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  let s = String(v).slice(0, 45000);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
