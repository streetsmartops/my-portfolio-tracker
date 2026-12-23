import test from 'node:test'; import assert from 'node:assert/strict'; import { load } from '../tools/load.mjs';
const g = load();
for (const t of g.phase1Tests()) test(`${t.test}: ${t.what}`, () => assert.equal(t.result, 'PASS', `expected ${t.expected}, got ${t.actual}`));

test('numbers', () => {
  for (const [a, b] of [['₹1,23,456.50', 123456.5], ['$12.67', 12.67], ['(45)', -45], ['', null], ['-', null], ['.5', 0.5], ['18.23604914', 18.23604914]]) assert.equal(g.parseNumber(a), b);
  assert.ok(Number.isNaN(g.parseNumber('12abc')));
});
test('dates', () => {
  const d = (s, o) => g.parseDate(s, o).iso;
  assert.equal(d('April 18, 2019'), '2019-04-18'); assert.equal(d('2025-07-04'), '2025-07-04'); assert.equal(d('20250704;093000'), '2025-07-04');
  assert.equal(d('28-Nov-25'), '2025-11-28'); assert.equal(d('04/12/2025', 'DMY'), '2025-12-04'); assert.equal(d('04/12/2025', 'MDY'), '2025-04-12');
  assert.equal(d('11-13-2026', 'DMY'), '2026-11-13'); assert.equal(d('30-02-2026'), null);
  assert.equal(g.detectDateOrder(['28-11-2025', '01-02-2025']), 'DMY'); assert.equal(g.detectDateOrder(['28-11-2025', '11-28-2025']), 'MIXED');
});
const base = { portfolio: 'T', market: 'US', broker: 'IBKR', today: '2026-12-31', dateOrder: 'AUTO', fx: () => 90 };
test('mixed date orders are flagged, not guessed silently', () => {
  const r = g.cleanRows(['Date', 'Symbol', 'Quantity', 'Price'], [['28-11-2025', 'A', 1, 5], ['11-28-2025', 'B', 1, 5], ['04-12-2025', 'C', 1, 5]], base);
  assert.equal(r.rows.length, 3); assert.equal(r.rows[2].status, 'REVIEW'); assert.match(r.errors[0].reason, /swapped/);
});
test('IBKR and Zerodha headers', () => {
  let r = g.cleanRows(['Symbol', 'Date/Time', 'Quantity', 'T. Price', 'Comm/Fee'], [['NVDA', '2026-02-03, 10:15:00', '-1.5', '186.10', '-0.35']], base);
  assert.deepEqual([r.rows[0].trade_type, r.rows[0].quantity, r.rows[0].fees_taxes, r.rows[0].fx_on_date], ['sell', -1.5, 0.35, 90]);
  r = g.cleanRows(['symbol', 'isin', 'trade_date', 'exchange', 'trade_type', 'quantity', 'price', 'trade_id'], [['MCX', 'I', '2026-01-02', 'NSE', 'buy', 5, 10, '77'], ['MCX', 'I', '2026-01-02', 'NSE', 'buy', 5, 10, '78'], ['MCX', 'I', '2026-01-02', 'NSE', 'buy', 5, 10, '78']], { ...base, market: 'INDIA' });
  assert.equal(r.rows.length, 2, 'two equal fills with different trade ids are both kept'); assert.equal(r.errors.length, 1);
});
test('every input row is accounted for', () => {
  const data = [['2026-01-01', 'A', 'buy', 1, 0], ['bad', 'A', 'buy', 1, 1], ['2026-01-01', '', 'buy', 1, 1], ['2027-01-01', 'A', 'buy', 1, 1], ['2026-01-01', 'A', 'buy', '', 5], ['2026-01-01', 'A', 'buy', 1, 1], ['1-5-2027', '', '', '', '']];
  const r = g.cleanRows(['Date', 'Symbol', 'Type', 'Quantity', 'Price'], data, base);
  assert.equal(r.rows.length + r.blank + r.errors.filter(e => e.severity === 'REJECTED').length, data.length);
});
test('fees change cost and proceeds; dividends do not touch units', () => {
  const T = (id, d, ty, q, p, f) => ({ id, portfolio: 'T', trade_date: d, instrument_id: 'IN:A', symbol: 'A', trade_type: ty, quantity: q, price: p, fees_taxes: f, fx_on_date: 1 });
  const h = g.buildHoldings(g.runFifo([T(1, '2026-01-01', 'buy', 10, 100, 10), T(2, '2026-02-01', 'sell', -5, 120, 5), T(3, '2026-03-01', 'dividend', 1, 50, 0)]), {})[0];
  assert.equal(h.units, 5); assert.equal(h.cost, 505); assert.ok(Math.abs(h.realised_gain - (595 - 505)) < 1e-9); assert.equal(h.income, 50);
});
test('portfolios and RSU lots never mix; demerger moves cost', () => {
  const T = (id, pf, ht, q) => ({ id, portfolio: pf, trade_date: '2026-01-0' + id, instrument_id: 'IN:A', symbol: 'A', trade_type: q > 0 ? 'buy' : 'sell', quantity: q, price: 10, fees_taxes: 0, fx_on_date: 1, holding_type: ht });
  const f = g.runFifo([T(1, 'P', '', 10), T(2, 'Q', '', 10), T(3, 'P', 'RSU', 10), T(4, 'P', '', -10)], [{ date: '2026-02-01', instrument_id: 'IN:A', type: 'demerger', ratio: 1, new_instrument_id: 'IN:B', cost_share_moved: 0.2 }]);
  const h = Object.fromEntries(g.buildHoldings(f, {}).map(x => [`${x.portfolio}|${x.instrument_id}|${x.asset_class === 'RSUs'}`, x]));
  assert.equal(h['P|IN:A|false'].units, 0); assert.equal(h['Q|IN:A|false'].cost, 80); assert.equal(h['Q|IN:B|false'].cost, 20); assert.equal(h['P|IN:A|true'].units, 10);
});
test('FX lookup uses the last earlier rate and gives up after 7 days', () => {
  const f = g.makeFxLookup([{ date: '2026-01-02', market_rate: 90 }, { date: '2026-01-05', market_rate: 91 }]);
  assert.equal(f('2026-01-04'), 90); assert.equal(f('2026-01-05'), 91); assert.equal(f('2026-02-01'), null); assert.equal(f('2025-01-01'), null);
});
test('10,000 trades stay fast', () => {
  const tx = Array.from({ length: 10000 }, (_, i) => ({ id: i, portfolio: 'P', trade_date: '2026-01-01', instrument_id: 'IN:' + (i % 80), symbol: '', trade_type: i % 3 ? 'buy' : 'sell', quantity: i % 3 ? 2 : -1, price: 10, fees_taxes: 0, fx_on_date: 1 }));
  const t = Date.now(); g.buildHoldings(g.runFifo(tx), {}); assert.ok(Date.now() - t < 3000);
});
