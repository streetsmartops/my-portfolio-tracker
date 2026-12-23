/**
 * Tests.gs: acceptance tests that need no market data. Tracker > Run tests writes them to Test_Results.
 * The same list runs in Node (npm test), so a failure shows up before the code reaches the Sheet.
 */
function near(a, b, tol) { return typeof a === 'number' && Math.abs(a - b) <= (tol || 0.005); }
function sampleTx(id, date, type, qty, price, extra) {
  var t = { id: id, portfolio: 'Test', trade_date: date, symbol: 'X', instrument_id: 'IN:X', trade_type: type, quantity: qty, price: price, fees_taxes: 0, fx_on_date: 1 };
  return extra ? copyWith(t, extra) : t;
}
function phase1Tests() {
  var out = [];
  function check(test, what, expected, actual, ok) { out.push({ test: test, what: what, expected: String(expected), actual: String(actual), result: ok ? 'PASS' : 'FAIL' }); }
  function holding(tx, actions) { return buildHoldings(runFifo(tx, actions), {})[0]; }

  var h = holding([sampleTx('1', '2025-01-01', 'buy', 10, 257.35), sampleTx('2', '2025-02-01', 'sell', -3, 260)]);
  check('3', 'YESBANK: buy 10 at 257.35, sell 3', '7 units, cost 1801.45', h.units + ' units, cost ' + round(h.cost, 2), h.units === 7 && near(h.cost, 1801.45));
  h = holding([sampleTx('1', '2025-01-01', 'buy', 10, 90.85), sampleTx('2', '2025-01-02', 'buy', 400, 92.67), sampleTx('3', '2025-02-01', 'sell', -150, 95)]);
  check('4', 'Flexi-cap fund, FIFO', '260 units, cost 24094.2, realised 367.7', h.units + ' units, cost ' + round(h.cost, 2) + ', realised ' + round(h.realised_gain, 2), h.units === 260 && near(h.cost, 24094.2) && near(h.realised_gain, 367.7));
  var g = gainSplit(40, 100, 134.93, 85, 92.73);
  check('5', 'US gain split in INR', '118762 + 30920 + 10800.36 = 160482.36', [g.stock, g.currency, g.combined].map(function (n) { return round(n, 2); }).join(' + ') + ' = ' + round(g.total, 2), near(g.stock, 118762) && near(g.currency, 30920) && near(g.combined, 10800.36) && near(g.total, 160482.36));

  h = holding([sampleTx('1', '2025-01-01', 'buy', 10, 100)], [{ date: '2025-02-01', instrument_id: 'IN:X', type: 'split', ratio: 5 }, { date: '2025-03-01', instrument_id: 'IN:X', type: 'bonus', ratio: 1 }]);
  check('P1-a', '1:5 split, then 1:1 bonus keep the cost', '100 units, cost 1000', h.units + ' units, cost ' + round(h.cost, 2), h.units === 100 && near(h.cost, 1000));
  var f = runFifo([sampleTx('1', '2025-01-01', 'buy', 20, 10), sampleTx('2', '2025-02-01', 'sell', -50, 12), sampleTx('3', '2025-03-01', 'buy', 5, 11)]);
  h = buildHoldings(f, {})[0];
  check('P1-b', 'Selling more than the ledger holds is reported, not hidden', '5 units, gain 40, 1 issue', h.units + ' units, gain ' + round(h.realised_gain, 2) + ', ' + f.issues.length + ' issue', h.units === 5 && near(h.realised_gain, 40) && f.issues.length === 1);

  var o = { portfolio: 'Test', market: 'INDIA', broker: 'B', today: '2026-12-31', dateOrder: 'AUTO' }, head = ['trade_date', 'symbol', 'trade_type', 'quantity', 'price'];
  var r = cleanRows(head, [['28-11-2025', ' nse:mcx', 'buy', '1,234', '₹2,195.50'], ['04-12-2025', 'MCX', 'buy', '-7', '2,200'], ['', '', '', '', ''], ['28-11-2025', 'NSE:MCX', 'buy', 1234, 2195.5], ['31-02-2026', 'MCX', 'buy', 1, 1], ['01-01-2026', 'MCX', 'buy', 'abc', 1]], o);
  check('P1-c', 'Import: prefixes, commas, day-first dates, blank, duplicate and bad rows', '2 loaded, 1 blank, 3 rejected', r.rows.length + ' loaded, ' + r.blank + ' blank, ' + r.errors.length + ' rejected', r.rows.length === 2 && r.blank === 1 && r.errors.length === 3 && r.rows[0].symbol === 'MCX' && r.rows[0].quantity === 1234 && r.rows[0].price === 2195.5);
  check('P1-d', 'Import: a negative quantity labelled "buy" is a sale on 4 Dec 2025', 'sell -7 on 2025-12-04', r.rows[1].trade_type + ' ' + r.rows[1].quantity + ' on ' + r.rows[1].trade_date, r.rows[1].trade_type === 'sell' && r.rows[1].quantity === -7 && r.rows[1].trade_date === '2025-12-04');
  h = holding([sampleTx('1', '2025-01-04', 'rsu vest', 10, 100, { holding_type: 'RSU', instrument_id: 'US:X', fx_on_date: 85 })]);
  check('10', 'RSU vest dated on a Saturday keeps its date', '2025-01-04', h.first_buy, h.first_buy === '2025-01-04');
  return out;
}
function runTests() {
  var rows = phase1Tests(), t = nowText();
  rows.forEach(function (r) { r.run_at = t; });
  replaceTab('Test_Results', rows);
  var bad = rows.filter(function (r) { return r.result !== 'PASS'; }).length;
  notify(bad ? bad + ' of ' + rows.length + ' tests FAILED. See Test_Results.' : 'All ' + rows.length + ' phase 1 tests passed.');
}
