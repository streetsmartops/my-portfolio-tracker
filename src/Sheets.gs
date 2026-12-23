/**
 * Sheets.gs: small helpers that read and write tabs as lists of objects keyed by column name.
 */
function book() { return SpreadsheetApp.getActiveSpreadsheet(); }
function tab(name) {
  var s = book().getSheetByName(name);
  if (!s) throw new Error('Tab "' + name + '" is missing. Run Tracker > Repair tabs.');
  return s;
}

/** All filled rows of a tab. Dates come back as 'YYYY-MM-DD' text. Each object also has _row, its row number. */
function readTab(name) {
  var s = tab(name), last = s.getLastRow(), cols = TABS[name].columns;
  if (last < 2) return [];
  var head = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(String), at = cols.map(function (c) { return head.indexOf(c); });
  var gone = cols.filter(function (c, i) { return at[i] < 0; });
  if (gone.length) throw new Error('Tab "' + name + '" is missing columns: ' + gone.join(', '));
  return s.getRange(2, 1, last - 1, s.getLastColumn()).getValues().map(function (r, i) {
    var o = { _row: i + 2 };
    cols.forEach(function (c, j) { o[c] = isoCell(r[at[j]]); });
    return o;
  }).filter(function (o) { return cols.some(function (c) { return o[c] !== '' && o[c] !== false; }); });
}

function toCells(name, rows) {
  return rows.map(function (r) { return TABS[name].columns.map(function (c) {
    var v = r[c]; if (v === null || v === undefined || v !== v) return '';
    // Text that starts like a formula is stored as text, so an imported CSV can never run one.
    if (typeof v === 'string' && /^[=+@]/.test(v)) return "'" + v;
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return dateCell(v);
    return v;
  }); });
}

/** Replaces everything under the header. Only for tabs written by scripts. */
function replaceTab(name, rows) {
  if (TABS[name].kind !== 'script') throw new Error(name + ' is not a script-written tab');
  var s = tab(name), w = TABS[name].columns.length, old = s.getLastRow();
  var cells = toCells(name, rows);
  if (cells.length) { ensureRows(s, cells.length + 1); s.getRange(2, 1, cells.length, w).setValues(cells); }
  if (old > cells.length + 1) s.getRange(cells.length + 2, 1, old - cells.length - 1, w).clearContent();
}

/** Adds rows after the last row whose first column is filled. The formula columns in the ledgers do not count as data. */
function appendTab(name, rows) {
  if (!rows.length) return;
  var s = tab(name), n = s.getLastRow(), first = n > 1 ? s.getRange(1, 1, n, 1).getValues() : [['']], at = first.length;
  while (at > 1 && first[at - 1][0] === '') at--;
  ensureRows(s, at + rows.length);
  s.getRange(at + 1, 1, rows.length, TABS[name].columns.length).setValues(toCells(name, rows));
}
function ensureRows(s, n) { if (s.getMaxRows() < n) s.insertRowsAfter(s.getMaxRows(), n - s.getMaxRows() + 100); }

function setting(name) {
  var hit = readTab('Settings').filter(function (r) { return r.setting === name; })[0];
  return hit ? hit.value : '';
}
/**
 * Dates follow the Sheet's own time zone (File > Settings), not the script's, so a date never moves by a day in another country.
 * Both directions remember earlier answers, because the same date repeats on many rows.
 */
var DATE_CACHE = { zone: null, iso: {}, cell: {} };
function zone() { return DATE_CACHE.zone || (DATE_CACHE.zone = book().getSpreadsheetTimeZone()); }
function isoCell(v) {
  if (!(v instanceof Date)) return v;
  var k = v.getTime(); return DATE_CACHE.iso[k] || (DATE_CACHE.iso[k] = Utilities.formatDate(v, zone(), 'yyyy-MM-dd'));
}
function dateCell(iso) { return DATE_CACHE.cell[iso] || (DATE_CACHE.cell[iso] = Utilities.parseDate(iso, zone(), 'yyyy-MM-dd')); }
function nowText() { return Utilities.formatDate(new Date(), zone(), 'yyyy-MM-dd HH:mm'); }
function todayIso() { return Utilities.formatDate(new Date(), zone(), 'yyyy-MM-dd'); }
/** Portfolio names from Settings, in order. */
function portfolioNames() { return String(setting('portfolios')).split(',').map(function (p) { return p.trim(); }).filter(String); }
function logErrors(list) { appendTab('Errors', list.map(function (e) { e.logged_at = nowText(); e.decision = e.decision || ''; return e; })); }
