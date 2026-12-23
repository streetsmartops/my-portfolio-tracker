/**
 * Core.gs: parsing and FIFO logic. No Google services are used here, so the same file runs in Node for the tests.
 * Dates are 'YYYY-MM-DD' text everywhere inside the scripts, which avoids time-zone shifts.
 */

/** Number from a cell or CSV field: handles ₹, $, commas, spaces and (brackets) for negatives. Returns null if blank, NaN if unreadable. */
function parseNumber(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return isFinite(v) ? v : NaN;
  var s = String(v).trim();
  if (s === '' || s === '-') return null;
  var neg = /^\(.*\)$/.test(s);
  s = s.replace(/^\(|\)$/g, '').replace(/₹|\$|Rs\.?|INR|USD|,|\s/gi, '').replace(/[−–]/g, '-');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return NaN;
  return neg ? -Math.abs(Number(s)) : Number(s);
}

function pad2(n) { return (n < 10 ? '0' : '') + n; }

/** 'YYYY-MM-DD', or null when the day does not exist (such as 31 Feb). */
function isoDate(y, m, d) {
  var t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return y + '-' + pad2(m) + '-' + pad2(d);
}

var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/**
 * Date from a cell or CSV field. order is 'DMY' or 'MDY' and only matters when both readings are possible.
 * Returns {iso, ambiguous}; iso is null when unreadable. ambiguous is true when 'order' decided the answer.
 */
function parseDate(v, order) {
  if (v instanceof Date) return { iso: isoDate(v.getFullYear(), v.getMonth() + 1, v.getDate()), ambiguous: false };
  var s = String(v === null || v === undefined ? '' : v).trim(), m;
  if ((m = s.match(/^(\d{4})[-\/.]?(\d{2})[-\/.]?(\d{2})(?:[T ,;].*)?$/))) return { iso: isoDate(+m[1], +m[2], +m[3]), ambiguous: false };
  if ((m = s.match(/^([A-Za-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})/))) return { iso: MONTHS[m[1].toLowerCase()] ? isoDate(+m[3], MONTHS[m[1].toLowerCase()], +m[2]) : null, ambiguous: false };
  if ((m = s.match(/^(\d{1,2})[- ]([A-Za-z]{3})[a-z]*[-, ]+(\d{4}|\d{2})\b/))) return { iso: MONTHS[m[2].toLowerCase()] ? isoDate(fullYear(m[3]), MONTHS[m[2].toLowerCase()], +m[1]) : null, ambiguous: false };
  if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d{2})\b/))) {
    var a = +m[1], b = +m[2], y = fullYear(m[3]);
    if (a > 12) return { iso: isoDate(y, b, a), ambiguous: false };
    if (b > 12) return { iso: isoDate(y, a, b), ambiguous: false };
    return { iso: order === 'MDY' ? isoDate(y, a, b) : isoDate(y, b, a), ambiguous: a !== b };
  }
  return { iso: null, ambiguous: false };
}
function fullYear(s) { return s.length === 2 ? 2000 + Number(s) : Number(s); }

/** 'DMY' or 'MDY' when the file's clear dates all agree, 'MIXED' when they conflict, null when none is clear. */
function detectDateOrder(values) {
  var dmy = 0, mdy = 0;
  values.forEach(function (v) {
    var m = v instanceof Date ? null : String(v || '').trim().match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.]\d{2,4}/);
    if (m && +m[1] > 12) dmy++; else if (m && +m[2] > 12) mdy++;
  });
  return dmy && mdy ? 'MIXED' : dmy ? 'DMY' : mdy ? 'MDY' : null;
}

/** 'nse: mcx ' becomes {symbol:'MCX', exchange:'NSE'}. */
function normaliseSymbol(v) {
  var s = String(v === null || v === undefined ? '' : v).trim().toUpperCase().replace(/\s+/g, ' ');
  var m = s.match(/^(NSE|BSE|BOM|NASDAQ|NYSE|NYSEARCA|BATS)\s*:\s*(.+)$/);
  return m ? { symbol: m[2], exchange: m[1] === 'BOM' ? 'BSE' : m[1] } : { symbol: s, exchange: null };
}

var TYPE_ALIASES = { b: 'buy', s: 'sell', bought: 'buy', sold: 'sell', purchase: 'buy', redemption: 'sell', div: 'dividend', 'transfer-in': 'transfer in', 'transfer-out': 'transfer out', vest: 'rsu vest' };

/**
 * Trade type and signed quantity. The sign wins: a negative quantity is always a reduction, whatever the label says.
 * Returns {type, quantity, problem, fixed}.
 */
function resolveType(label, qty) {
  var t = String(label === null || label === undefined ? '' : label).trim().toLowerCase();
  t = TYPE_ALIASES[t] || t;
  var known = TRADE_TYPES.indexOf(t) >= 0;
  if (known && !(t in UNIT_TYPES)) return { type: t, quantity: qty || 0, fixed: false };
  if (!qty) return { problem: 'quantity is blank or zero' };
  if (qty < 0) return { type: t === 'transfer out' ? t : 'sell', quantity: qty, fixed: t !== 'sell' && t !== 'transfer out' };
  if (t === 'sell' || t === 'transfer out') return { type: t, quantity: -qty, fixed: false };
  return { type: known ? t : 'buy', quantity: qty, fixed: !known };
}

/** Finds the columns in a pasted broker CSV by their header names. */
var HEADER_ALIASES = {
  trade_date: ['trade_date', 'trade date', 'date', 'date/time', 'datetime', 'tradedate', 'transaction date'],
  symbol: ['symbol', 'stock', 'tradingsymbol', 'stock symbol', 'scrip', 'instrument', 'ticker'],
  trade_type: ['trade_type', 'trade type', 'buy/sell', 'type', 'side', 'action', 'transaction type'],
  quantity: ['quantity', 'qty', 'shares', 'units', 'qty.'],
  price: ['price', 't. price', 'tradeprice', 'avg cost', 'trade price', 'rate', 'nav'],
  fees_taxes: ['fees_taxes', 'comm/fee', 'ibcommission', 'fees', 'charges', 'commission', 'brokerage incl. taxes'],
  isin: ['isin'], exchange: ['exchange'], currency: ['currency', 'currencyprimary'],
  external_id: ['trade_id', 'tradeid', 'trade id'], fx_on_date: ['fx_on_date', 'fx'], note: ['note', 'notes'], amount: ['amount', 'total', 'proceeds']
};
function mapHeaders(headerRow) {
  var map = {}, clean = headerRow.map(function (h) { return String(h || '').trim().toLowerCase(); });
  Object.keys(HEADER_ALIASES).forEach(function (field) {
    HEADER_ALIASES[field].some(function (a) { var i = clean.indexOf(a); if (i >= 0) map[field] = i; return i >= 0; });
  });
  return map;
}

function instrumentId(symbol, market) { return (market === 'US' ? 'US:' : symbol.indexOf('_') > 0 ? 'MF:' : 'IN:') + symbol; }

/** Same trade seen twice? The broker's own trade number is used when there is one. */
function tradeKey(t) {
  if (t.external_id) return ['X', t.portfolio, t.broker, t.trade_date, t.instrument_id, t.external_id].join('|');
  return ['T', t.portfolio, t.trade_date, t.instrument_id, t.trade_type, round(t.quantity, 6), round(t.price, 6)].join('|');
}
function round(n, dp) { var f = Math.pow(10, dp); return Math.round((Number(n) + (n >= 0 ? 1e-12 : -1e-12)) * f) / f; }

/**
 * Turns pasted rows into ledger rows. Nothing is dropped silently: each input row ends up in rows, in errors, or in blank.
 * opts: {portfolio, market:'INDIA'|'US', broker, dateOrder:'AUTO'|'DMY'|'MDY', today, known:{instrument_id:true}, existingKeys:{}, fx:function(iso), source}
 */
function cleanRows(header, data, opts) {
  var h = mapHeaders(header), out = { rows: [], errors: [], blank: 0 }, seen = {}, need = ['trade_date', 'symbol', 'quantity', 'price'];
  function err(sev, row, i, symbol, reason) {
    out.errors.push({ severity: sev, portfolio: opts.portfolio, source: (opts.source || 'import') + ' row ' + (i + 2), symbol: symbol || '', reason: reason, raw_row: row.map(function (c) { return c instanceof Date ? parseDate(c).iso : c; }).join(' | ').replace(/( \| )+$/, '') });
  }
  var missing = need.filter(function (f) { return h[f] === undefined; });
  if (missing.length) { err('REJECTED', header, -1, '', 'columns not found: ' + missing.join(', ')); return out; }
  var get = function (row, f) { return h[f] === undefined ? null : row[h[f]]; };
  var order = opts.dateOrder && opts.dateOrder !== 'AUTO' ? opts.dateOrder : detectDateOrder(data.map(function (r) { return get(r, 'trade_date'); }));

  data.forEach(function (row, i) {
    var sym = normaliseSymbol(get(row, 'symbol')), qtyRaw = get(row, 'quantity'), priceRaw = get(row, 'price');
    // A row holding only a date or a pre-filled class or zero total is an empty placeholder.
    if (!sym.symbol && !parseNumber(qtyRaw) && !parseNumber(priceRaw)) { out.blank++; return; }
    if (!sym.symbol) return err('REJECTED', row, i, '', 'symbol is missing');
    var d = parseDate(get(row, 'trade_date'), order === 'MDY' ? 'MDY' : 'DMY');
    if (!d.iso) return err('REJECTED', row, i, sym.symbol, 'date cannot be read');
    if (opts.today && d.iso > opts.today) return err('REJECTED', row, i, sym.symbol, 'date is in the future');
    var qty = parseNumber(qtyRaw), price = parseNumber(priceRaw), fees = parseNumber(get(row, 'fees_taxes'));
    if (qty !== qty || price !== price || fees !== fees) return err('REJECTED', row, i, sym.symbol, 'quantity, price or fees is not a number');
    var t = resolveType(get(row, 'trade_type'), qty);
    if (t.problem) return err('REJECTED', row, i, sym.symbol, t.problem);
    if ((t.type in UNIT_TYPES) && !(price > 0)) return err('REJECTED', row, i, sym.symbol, 'price is missing or not above zero');
    var amount = parseNumber(get(row, 'amount'));
    if (t.type in INCOME_TYPES) { // Income rows store the cash amount as quantity 1 at that price.
      price = Math.abs(price && qty ? price * qty : amount || price || 0);
      if (!price) return err('REJECTED', row, i, sym.symbol, 'amount is missing');
      t.quantity = 1;
    }
    var id = instrumentId(sym.symbol, opts.market), notes = [], status = 'OK';
    var tx = { portfolio: opts.portfolio, trade_date: d.iso, symbol: sym.symbol, instrument_id: id, trade_type: t.type, quantity: t.quantity, price: price,
      fees_taxes: Math.abs(fees || 0), currency: opts.market === 'US' ? 'USD' : 'INR', broker: opts.broker || '', bank_account: '', holding_type: t.type === 'rsu vest' ? 'RSU' : '',
      xirr_open_price: '', external_id: get(row, 'external_id') ? String(get(row, 'external_id')).trim() : '', isin: get(row, 'isin') || '' };
    if (get(row, 'note')) notes.push(String(get(row, 'note')));
    if (tx.external_id) notes.push('broker trade ' + tx.external_id);
    if (t.fixed) notes.push('label was "' + String(get(row, 'trade_type') || '').trim() + '", type set from quantity sign');
    if (d.ambiguous && (order === 'MIXED' || order === null)) { status = 'REVIEW'; err('REVIEW', row, i, sym.symbol, 'day and month could be swapped; read as ' + d.iso); }
    var typedTotal = amount;
    if ((t.type in UNIT_TYPES) && typedTotal && Math.abs(Math.abs(typedTotal) - Math.abs(t.quantity * price)) > Math.max(2, Math.abs(t.quantity * price) * 0.02)) {
      status = 'REVIEW'; err('REVIEW', row, i, sym.symbol, 'total ' + typedTotal + ' does not match quantity x price ' + round(t.quantity * price, 2));
    }
    var fx = parseNumber(get(row, 'fx_on_date'));
    tx.fx_on_date = tx.currency === 'INR' ? 1 : fx || (opts.fx ? opts.fx(d.iso) : null) || '';
    if (tx.fx_on_date === '') { status = 'REVIEW'; err('REVIEW', row, i, sym.symbol, 'no USD/INR rate for ' + d.iso); }
    var key = tradeKey(tx);
    if (seen[key] || (opts.existingKeys && opts.existingKeys[key])) return err('REJECTED', row, i, sym.symbol, 'duplicate of a trade already ' + (seen[key] ? 'in this file' : 'in the ledger'));
    seen[key] = true;
    if (opts.known && !opts.known[id]) { status = 'REVIEW'; err('REVIEW', row, i, sym.symbol, 'not in Instruments: add a row for ' + id); }
    tx.status = status; tx.note = notes.join('; ');
    out.rows.push(tx);
  });
  return out;
}

/** USD/INR lookup: the last rate on or before a date, at most 7 days old. */
function makeFxLookup(rates) { // rates: [{date, market_rate}]
  var sorted = rates.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  return function (iso) {
    var lo = 0, hi = sorted.length - 1, best = null;
    while (lo <= hi) { var mid = (lo + hi) >> 1; if (sorted[mid].date <= iso) { best = sorted[mid]; lo = mid + 1; } else hi = mid - 1; }
    return best && daysBetween(best.date, iso) <= 7 ? best.market_rate : null;
  };
}
function daysBetween(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }

/**
 * FIFO engine. txns are ledger rows, actions are Corporate_Actions rows. Lots are kept apart per portfolio, instrument and pool (RSU or not).
 * A sale of more units than the ledger holds uses up what is there; the rest is reported as unmatched, with no gain invented for it.
 */
function runFifo(txns, actions) {
  var pools = {}, realised = [], issues = [], income = {};
  var rank = { action: 0, 'transfer in': 1, 'rsu vest': 1, buy: 1, sell: 2, 'transfer out': 2 };
  var events = txns.map(function (t, i) { return { date: t.trade_date, kind: t.trade_type, t: t, i: i }; })
    .concat((actions || []).map(function (a, i) { return { date: a.date, kind: 'action', a: a, i: i }; }));
  events.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : ((rank[x.kind] || 0) - (rank[y.kind] || 0)) || x.i - y.i; });
  function pool(p, id, kind) { var k = [p, id, kind].join('|'); return pools[k] || (pools[k] = { portfolio: p, instrument_id: id, lot_pool: kind, lots: [] }); }

  events.forEach(function (e) {
    if (e.kind === 'action') return applyAction(e.a, pools, pool, issues);
    var t = e.t, kind = t.holding_type === 'RSU' ? 'RSU' : 'OWN', fx = Number(t.fx_on_date) || null, fees = Number(t.fees_taxes) || 0;
    if (t.trade_type in INCOME_TYPES) {
      var key = [t.portfolio, t.instrument_id, kind].join('|'), amt = INCOME_TYPES[t.trade_type] * t.quantity * t.price - (INCOME_TYPES[t.trade_type] > 0 ? fees : 0);
      income[key] = (income[key] || 0) + amt; pool(t.portfolio, t.instrument_id, kind); return;
    }
    if (!(t.trade_type in UNIT_TYPES)) { issues.push({ severity: 'REVIEW', portfolio: t.portfolio, symbol: t.symbol, source: t.id, reason: t.trade_type + ' belongs in Corporate_Actions, so this row was not used' }); return; }
    var p = pool(t.portfolio, t.instrument_id, kind);
    if (t.quantity > 0) { p.lots.push({ date: t.trade_date, units: t.quantity, unit_cost: t.price + fees / t.quantity, fx: fx, source_id: t.id }); return; }
    var left = -t.quantity, net = t.price - fees / left, isTransfer = t.trade_type === 'transfer out';
    while (left > 1e-9 && p.lots.length) {
      var lot = p.lots[0], u = Math.min(left, lot.units);
      if (!isTransfer) realised.push({ portfolio: t.portfolio, instrument_id: t.instrument_id, lot_pool: kind, sell_id: t.id, sell_date: t.trade_date, buy_date: lot.date, units: u, sell_price: net, unit_cost: lot.unit_cost,
        gain: u * (net - lot.unit_cost), gain_inr: fx && lot.fx ? u * (net * fx - lot.unit_cost * lot.fx) : null, days_held: daysBetween(lot.date, t.trade_date), note: '' });
      lot.units -= u; left -= u;
      if (lot.units <= 1e-9) p.lots.shift();
    }
    if (left > 1e-9) {
      if (left > UNIT_TOLERANCE) issues.push({ severity: 'REVIEW', portfolio: t.portfolio, symbol: t.symbol, source: t.id, reason: 'sold ' + round(left, 6) + ' more than the ledger holds on ' + t.trade_date + '; an earlier buy is missing, or the quantity is wrong' });
      realised.push({ portfolio: t.portfolio, instrument_id: t.instrument_id, lot_pool: kind, sell_id: t.id, sell_date: t.trade_date, buy_date: '', units: left, sell_price: net, unit_cost: null, gain: null, gain_inr: null, days_held: null, note: 'UNMATCHED: buy not in ledger' });
    }
  });
  return { pools: pools, realised: realised, issues: issues, income: income };
}

/**
 * split: ratio is new units per old unit (1 to 5 split = 5). bonus: ratio is extra units per unit held (1 to 1 bonus = 1).
 * merger: ratio is new-company units per old unit. demerger: the same, and cost_share_moved is the part of cost that moves (0.12 = 12%).
 */
function applyAction(a, pools, pool, issues) {
  var type = String(a.type || '').toLowerCase(), r = Number(a.ratio);
  function bad(why) { issues.push({ severity: 'REVIEW', portfolio: '', symbol: a.instrument_id, source: 'Corporate_Actions ' + a.date, reason: why }); }
  if (!(r > 0)) return bad('ratio must be above zero');
  Object.keys(pools).forEach(function (k) {
    var p = pools[k]; if (p.instrument_id !== a.instrument_id || !p.lots.length) return;
    if (type === 'split' || type === 'bonus') {
      var f = type === 'split' ? r : 1 + r;
      p.lots.forEach(function (l) { l.units *= f; l.unit_cost /= f; });
    } else if (type === 'merger' || type === 'demerger') {
      if (!a.new_instrument_id) return bad(type + ' needs new_instrument_id');
      var share = type === 'merger' ? 1 : Number(a.cost_share_moved);
      if (!(share > 0 && share <= 1)) return bad('demerger needs cost_share_moved between 0 and 1');
      var q = pool(p.portfolio, a.new_instrument_id, p.lot_pool);
      p.lots.forEach(function (l) { q.lots.push({ date: l.date, units: l.units * r, unit_cost: l.unit_cost * share / r, fx: l.fx, source_id: l.source_id }); l.unit_cost *= 1 - share; });
      q.lots.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; });
      if (type === 'merger') p.lots = [];
    } else bad('unknown action type "' + a.type + '"');
  });
}

/** One row per portfolio, instrument and pool, from the FIFO result. */
function buildHoldings(fifo, instruments) {
  return Object.keys(fifo.pools).map(function (k) {
    var p = fifo.pools[k], ins = instruments[p.instrument_id] || {}, units = 0, cost = 0, costInr = 0, fxMissing = false, first = '';
    p.lots.forEach(function (l) { units += l.units; cost += l.units * l.unit_cost; if (l.fx) costInr += l.units * l.unit_cost * l.fx; else fxMissing = true; if (!first || l.date < first) first = l.date; });
    var mine = fifo.realised.filter(function (r) { return r.portfolio === p.portfolio && r.instrument_id === p.instrument_id && r.lot_pool === p.lot_pool; });
    var flags = [];
    if (mine.some(function (r) { return r.gain === null && r.units > UNIT_TOLERANCE; })) flags.push('some sold units have no buy');
    if (fxMissing) flags.push('FX missing');
    if (!ins.asset_class) flags.push('not in Instruments');
    var sum = function (f) { return mine.reduce(function (a, r) { return a + (r[f] || 0); }, 0); };
    return { portfolio: p.portfolio, instrument_id: p.instrument_id, symbol: ins.symbol || p.instrument_id.slice(3), name: ins.name || '', asset_class: p.lot_pool === 'RSU' ? 'RSUs' : ins.asset_class || 'UNCLASSIFIED',
      currency: ins.currency || (p.instrument_id.indexOf('US:') === 0 ? 'USD' : 'INR'), units: units < 1e-6 ? 0 : round(units, 6), average_cost: units > 1e-6 ? cost / units : 0, cost: cost, cost_inr: fxMissing ? null : costInr,
      realised_gain: sum('gain'), realised_gain_inr: sum('gain_inr'), income: fifo.income[k] || 0, first_buy: first, flags: flags.join('; ') };
  }).sort(function (a, b) { return a.portfolio.localeCompare(b.portfolio) || a.asset_class.localeCompare(b.asset_class) || a.symbol.localeCompare(b.symbol); });
}

/** Splits a foreign holding's rupee gain into stock, currency and combined effects. They always add up to the total. */
function gainSplit(units, buyPrice, nowPrice, buyFx, nowFx) {
  var stock = (nowPrice - buyPrice) * units * buyFx, currency = buyPrice * units * (nowFx - buyFx), total = units * (nowPrice * nowFx - buyPrice * buyFx);
  return { stock: stock, currency: currency, combined: total - stock - currency, total: total };
}
