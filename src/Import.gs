/**
 * Import.gs: moves pasted broker rows from Import_Staging into the ledgers.
 * Layout of Import_Staging: labels in A1:A4, your choices in B1:B4, broker header row pasted at A6, trades from A7 down.
 */
function importStaging() {
  var lock = LockService.getDocumentLock();
  if (!lock.tryLock(20000)) throw new Error('Another tracker job is running. Try again in a minute.');
  try {
    var s = tab('Import_Staging'), top = s.getRange('B1:B4').getValues().map(function (r) { return String(r[0]).trim(); });
    var opts = { portfolio: top[0], market: top[1].toUpperCase(), broker: top[2], dateOrder: top[3].toUpperCase() || 'AUTO' };
    var names = String(setting('portfolios')).split(',').map(function (p) { return p.trim(); });
    if (names.indexOf(opts.portfolio) < 0) throw new Error('Pick a portfolio in B1. Choices: ' + names.join(', '));
    if (opts.market !== 'INDIA' && opts.market !== 'US') throw new Error('Set B2 to INDIA or US.');
    if (s.getLastRow() < 7) throw new Error('Paste the broker file with its header row at A6, then run this again.');
    var grid = s.getRange(6, 1, s.getLastRow() - 5, s.getLastColumn()).getValues(), ledger = opts.market === 'US' ? 'Txn_US' : 'Txn_India';
    var existing = readTab(ledger), keys = {}, known = {};
    existing.forEach(function (t) { var m = String(t.note).match(/broker trade (\S+?)(;|$)/); if (m) keys[tradeKey(copyWith(t, { external_id: m[1] }))] = true; keys[tradeKey(copyWith(t, { external_id: '' }))] = true; });
    readTab('Instruments').forEach(function (i) { known[i.instrument_id] = true; });
    opts.existingKeys = keys; opts.known = known; opts.today = todayIso(); opts.source = opts.broker + ' ' + opts.market;
    opts.fx = makeFxLookup(readTab('FX').filter(function (r) { return r.pair === 'USDINR'; }));
    var res = cleanRows(grid[0], grid.slice(1), opts);
    if (res.rows.length === 0 && res.errors.some(function (e) { return /columns not found/.test(e.reason); })) throw new Error(res.errors[0].reason);
    var next = nextId(existing, ledger);
    res.rows.forEach(function (t) { t.id = ledger.slice(4, 5) + pad5(next++); });
    appendTab(ledger, res.rows);
    logErrors(res.errors);
    s.getRange(6, 1, s.getLastRow() - 5, s.getLastColumn()).clearContent();
    SpreadsheetApp.flush();
    rebuildHoldings();
    var rejected = res.errors.filter(function (e) { return e.severity === 'REJECTED'; }).length;
    notify('Loaded ' + res.rows.length + ' rows into ' + ledger + '. ' + rejected + ' rejected, ' + (res.errors.length - rejected) + ' to review (see Errors). ' + res.blank + ' blank rows skipped.');
  } finally { lock.releaseLock(); }
}
function copyWith(o, extra) { var c = {}; Object.keys(o).forEach(function (k) { c[k] = o[k]; }); Object.keys(extra).forEach(function (k) { c[k] = extra[k]; }); return c; }
function pad5(n) { return ('00000' + n).slice(-5); }
function nextId(rows) { return rows.reduce(function (m, r) { var n = Number(String(r.id).replace(/\D/g, '')); return n > m ? n : m; }, 0) + 1; }
