// Runs the real Sheets.gs, Import.gs, Holdings.gs and Menu.gs against a small in-memory stand-in for Google Sheets.
import test from 'node:test'; import assert from 'node:assert/strict'; import { load } from '../tools/load.mjs';
const wall = (d, z) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(p => [p.type, p.value]));
function fake(zone, portfolios, sample) {
  const g = load(), D = g.Date = Date, sheets = {};
  const make = (name, rows) => sheets[name] = { rows, getName: () => name, getLastRow() { let n = rows.length; while (n && !(rows[n - 1] || []).some(v => v !== '' && v != null)) n--; return n; }, getLastColumn: () => Math.max(1, ...rows.map(r => (r || []).length)), getMaxRows: () => 1e6,
    getRange(a, b, h = 1, w = 1) {
      if (typeof a === 'string') { const m = a.match(/^([A-Z])(\d+)(?::([A-Z])(\d+))?$/), c = s => s.charCodeAt(0) - 64; [a, b, h, w] = [+m[2], c(m[1]), m[4] ? m[4] - m[2] + 1 : 1, m[3] ? c(m[3]) - c(m[1]) + 1 : 1]; }
      const each = f => { for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) { const r = rows[a - 1 + i] = rows[a - 1 + i] || []; while (r.length < b + w - 1) r.push(''); f(r, b - 1 + j, i, j); } };
      return { getValues() { const o = Array.from({ length: h }, () => []); each((r, c, i, j) => { o[i][j] = r[c] ?? ''; }); return o; }, setValues(v) { each((r, c, i, j) => { r[c] = v[i][j]; }); }, setValue(v) { each((r, c) => { r[c] = v; }); }, clearContent() { each((r, c) => { r[c] = ''; }); } };
    } };
  for (const [n, t] of Object.entries(g.TABS)) make(n, t.columns.length ? [[...t.columns]] : [['']]);
  sheets.Settings.rows.push(['portfolios', portfolios, ''], ['is_sample', sample, '']);
  const toasts = [];
  g.SpreadsheetApp = { getActiveSpreadsheet: () => ({ getSheetByName: n => sheets[n] || null, getSpreadsheetTimeZone: () => zone, toast: m => toasts.push(m) }), flush() {}, getUi: () => ({ alert: () => 'OK', ButtonSet: { OK_CANCEL: 1 }, Button: { OK: 'OK' } }) };
  g.LockService = { getDocumentLock: () => ({ tryLock: () => true, releaseLock() {} }) };
  g.Utilities = { formatDate: (d, z, f) => { const p = wall(d, z); return `${p.year}-${p.month}-${p.day}` + (f.includes('HH') ? ` ${p.hour}:${p.minute}` : ''); },
    parseDate: (s, z) => { const guess = D.parse(s + 'T00:00:00Z'), p = wall(new D(guess), z); return new D(2 * guess - D.UTC(p.year, p.month - 1, p.day, p.hour, p.minute)); } };
  g.console = { log() {} };
  const table = n => { const [h, ...r] = sheets[n].rows; return r.filter(x => x && x[0] !== '' && x[0] != null).map(x => Object.fromEntries(h.map((c, i) => [c, x[i]]))); };
  return { g, sheets, table, toasts, midnight: s => g.Utilities.parseDate(s, zone) };
}
for (const zone of ['Asia/Kolkata', 'America/New_York', 'Asia/Tokyo', 'Pacific/Auckland']) test(`import, holdings and clear work in ${zone}`, () => {
  const { g, sheets, table, toasts, midnight } = fake(zone, 'Me, Partner', true);
  sheets.Instruments.rows.push(['IN:TCS', 'TCS', 'NSE', '', 'TCS', 'Indian stocks', '', '', 'INR', '', '']);
  sheets.FX.rows.push([midnight('2025-01-02'), 'USDINR', 85, 'test', '', '', 'OK']);
  sheets.Import_Staging.rows.splice(0, 9, ['Portfolio', 'Partner'], ['Market', 'INDIA'], ['Broker', 'Demo'], ['Date order', 'AUTO'], [''], ['symbol', 'trade_date', 'trade_type', 'quantity', 'price'], ['TCS', midnight('2025-01-06'), 'buy', 10, 100], ['TCS', '28-02-2025', 'buy', -4, 120], ['', '', '', '', '']);
  g.importStaging();
  const h = table('Holdings'); assert.equal(h.length, 1); assert.deepEqual([h[0].portfolio, h[0].units, h[0].cost, h[0].realised_gain], ['Partner', 6, 600, 80]);
  assert.equal(g.isoCell(table('Txn_India')[0].trade_date), '2025-01-06', 'the date does not move'); assert.equal(g.isoCell(table('Lots')[0].buy_date), '2025-01-06');
  assert.match(toasts.at(-1), /Loaded 2 rows/); assert.equal(table('Errors').length, 0);
  sheets.Txn_India.rows[1][1] = 'Typo'; g.rebuildHoldings(); g.rebuildHoldings();
  assert.equal(table('Errors').filter(e => /not in Settings/.test(e.reason)).length, 1, 'an unknown portfolio name is reported once');
  g.clearSampleData(); assert.equal(table('Txn_India').length, 0); assert.equal(table('FX').length, 1, 'FX rates stay'); assert.equal(g.setting('is_sample'), false);
  assert.throws(() => g.clearSampleData(), /not the sample copy/);
});
test('a wrong portfolio in B1 is refused', () => {
  const { g, sheets } = fake('Asia/Kolkata', 'Me', false); sheets.Import_Staging.rows.splice(0, 2, ['Portfolio', 'You'], ['Market', 'INDIA']);
  assert.throws(() => g.importStaging(), /Choices: Me/);
});
