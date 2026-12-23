/**
 * Holdings.gs: rebuilds Holdings, Lots and Realised from the ledgers. Safe to run at any time, because it replaces those three tabs.
 */
function rebuildHoldings() {
  var txns = readTab('Txn_India').concat(readTab('Txn_US')), vests = readTab('RSU_Vests').map(vestToTxn), sgb = readTab('Gold_SGB').map(sgbToTxn);
  var all = txns.concat(vests, sgb), good = all.filter(function (t) { return t.portfolio && t.trade_date && t.instrument_id && t.trade_type && typeof t.quantity === 'number' && typeof t.price === 'number'; });
  var instruments = {};
  readTab('Instruments').forEach(function (i) { instruments[i.instrument_id] = i; });
  sgb.forEach(function (t) { instruments[t.instrument_id] = instruments[t.instrument_id] || { symbol: t.symbol, name: 'Sovereign Gold Bond ' + t.symbol, asset_class: 'Gold and SGB', currency: 'INR' }; });
  var fifo = runFifo(good, readTab('Corporate_Actions')), lots = [];
  Object.keys(fifo.pools).forEach(function (k) { var p = fifo.pools[k]; p.lots.forEach(function (l) {
    lots.push({ portfolio: p.portfolio, instrument_id: p.instrument_id, lot_pool: p.lot_pool, buy_date: l.date, units_left: l.units, unit_cost: l.unit_cost, cost: l.units * l.unit_cost, fx_at_buy: l.fx || '', cost_inr: l.fx ? l.units * l.unit_cost * l.fx : '', source_id: l.source_id });
  }); });
  replaceTab('Holdings', buildHoldings(fifo, instruments));
  replaceTab('Lots', lots);
  replaceTab('Realised', fifo.realised);
  // Replace this job's own earlier messages, and keep yours and the importer's.
  var kept = readTab('Errors').filter(function (e) { return String(e.source).indexOf('Ledger check') !== 0; });
  var fresh = fifo.issues.map(function (i) { return { logged_at: nowText(), severity: i.severity, portfolio: i.portfolio, source: 'Ledger check ' + i.source, symbol: i.symbol, reason: i.reason }; });
  if (all.length > good.length) fresh.push({ logged_at: nowText(), severity: 'REVIEW', source: 'Ledger check', reason: (all.length - good.length) + ' ledger rows are incomplete and were not used' });
  var names = portfolioNames(), strange = {};
  all.forEach(function (t) { if (t.portfolio && names.indexOf(t.portfolio) < 0) strange[t.portfolio] = (strange[t.portfolio] || 0) + 1; });
  Object.keys(strange).forEach(function (p) { fresh.push({ logged_at: nowText(), severity: 'REVIEW', portfolio: p, source: 'Ledger check', reason: strange[p] + ' rows use the portfolio name "' + p + '", which is not in Settings, so the Dashboard leaves them out' }); });
  replaceTab('Errors', kept.concat(fresh));
}

/** A vest adds net units at the vest-day market price. Withheld units never reach the holding. */
function vestToTxn(v) {
  return { id: v.vest_id, portfolio: v.portfolio, trade_date: v.vest_date, symbol: String(v.instrument_id).slice(3), instrument_id: v.instrument_id, trade_type: 'rsu vest', quantity: v.net_units, price: v.market_price_at_vest, fees_taxes: 0, currency: v.currency, fx_on_date: v.currency === 'INR' ? 1 : v.fx_at_vest, holding_type: 'RSU' };
}
function sgbToTxn(g) {
  return { id: g.id, portfolio: g.portfolio, trade_date: g.purchase_date, symbol: g.series, instrument_id: 'IN:' + g.series, trade_type: 'buy', quantity: g.units, price: g.purchase_price, fees_taxes: 0, currency: 'INR', fx_on_date: 1, holding_type: '' };
}
