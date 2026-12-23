/**
 * Config.gs: the workbook schema. Every other file reads tab names and columns from here.
 * kind: 'input' = you type in it, 'script' = only scripts write to it, 'view' = display and settings.
 */
var TX_COLUMNS = ['id', 'portfolio', 'trade_date', 'symbol', 'instrument_id', 'trade_type', 'quantity', 'price',
  'fees_taxes', 'currency', 'fx_on_date', 'broker', 'bank_account', 'holding_type', 'xirr_open_price', 'status', 'note'];

var TABS = {
  Dashboard: { kind: 'view', columns: [] },
  Instruments: { kind: 'input', columns: ['instrument_id', 'symbol', 'exchange', 'isin', 'name', 'asset_class', 'sector', 'theme', 'currency', 'price_source', 'price_symbol'] },
  // The last two columns (total, Classification) are sheet formulas, so scripts never write to them.
  Txn_India: { kind: 'input', columns: TX_COLUMNS, formulas: ['total', 'Classification'] },
  Txn_US: { kind: 'input', columns: TX_COLUMNS, formulas: ['total', 'Classification'] },
  RSU_Grants: { kind: 'input', columns: ['grant_id', 'portfolio', 'employer', 'instrument_id', 'currency', 'grant_date', 'units_granted', 'note'] },
  RSU_Vests: { kind: 'input', columns: ['vest_id', 'grant_id', 'portfolio', 'instrument_id', 'currency', 'vest_date', 'gross_units', 'units_withheld_for_tax', 'net_units', 'market_price_at_vest', 'fx_at_vest', 'tax_withheld', 'note'] },
  Gold_SGB: { kind: 'input', columns: ['id', 'portfolio', 'series', 'purchase_date', 'issue_price', 'purchase_price', 'units', 'bought_from', 'interest_rate', 'interest_dates', 'maturity_date', 'broker', 'note'] },
  PF_Debt_FD: { kind: 'input', columns: ['id', 'portfolio', 'account', 'kind', 'date', 'own_contribution', 'employer_contribution', 'interest', 'withdrawal', 'rate', 'maturity_date', 'note'] },
  Bank_Accounts: { kind: 'input', columns: ['account_id', 'bank', 'nickname', 'last_4_digits', 'type', 'currency', 'portfolio', 'opening_balance', 'opening_date', 'note'] },
  Bank_Txn: { kind: 'input', columns: ['id', 'date', 'account_id', 'amount', 'category', 'linked_transaction_id', 'transfer_pair_id', 'note'] },
  Monthly_Plan: { kind: 'input', columns: ['month', 'portfolio', 'asset_class', 'planned_amount'] },
  Corporate_Actions: { kind: 'input', columns: ['date', 'instrument_id', 'type', 'ratio', 'new_instrument_id', 'cost_share_moved', 'source', 'note'] },
  Import_Staging: { kind: 'input', columns: [] },
  Holdings: { kind: 'script', columns: ['portfolio', 'instrument_id', 'symbol', 'name', 'asset_class', 'currency', 'units', 'average_cost', 'cost', 'cost_inr', 'realised_gain', 'realised_gain_inr', 'income', 'first_buy', 'flags'] },
  Lots: { kind: 'script', columns: ['portfolio', 'instrument_id', 'lot_pool', 'buy_date', 'units_left', 'unit_cost', 'cost', 'fx_at_buy', 'cost_inr', 'source_id'] },
  Realised: { kind: 'script', columns: ['portfolio', 'instrument_id', 'lot_pool', 'sell_id', 'sell_date', 'buy_date', 'units', 'sell_price', 'unit_cost', 'gain', 'gain_inr', 'days_held', 'note'] },
  Prices: { kind: 'script', columns: ['date', 'instrument_id', 'close', 'currency', 'source', 'status', 'last_good_date'] },
  FX: { kind: 'script', columns: ['date', 'pair', 'market_rate', 'source', 'tax_rate', 'tax_rate_source', 'status'] },
  Calendar: { kind: 'script', columns: ['date', 'exchange', 'status', 'name', 'source'] },
  News: { kind: 'script', columns: ['published', 'instrument_id', 'headline', 'source', 'link', 'fetched_at'] },
  Snapshots_Weekly: { kind: 'script', columns: ['week_ending', 'scope_type', 'scope', 'value_inr', 'net_added_inr', 'market_gain_inr', 'currency_gain_inr', 'xirr_inr', 'xirr_usd', 'xirr_change_1w', 'xirr_change_4w', 'xirr_change_13w', 'twr', 'flags'] },
  Errors: { kind: 'script', columns: ['logged_at', 'severity', 'portfolio', 'source', 'symbol', 'reason', 'raw_row', 'decision'] },
  Test_Results: { kind: 'script', columns: ['test', 'what', 'expected', 'actual', 'result', 'run_at'] },
  Monthly_Tracker: { kind: 'view', columns: [] },
  Settings: { kind: 'view', columns: ['setting', 'value', 'what it does'] },
  Tax_Rules: { kind: 'view', columns: ['rule_id', 'applies_to', 'start_date', 'end_date', 'holding_months', 'rate', 'exemption', 'note', 'source', 'status'] },
  README: { kind: 'view', columns: [] }
};

var ASSET_CLASSES = ['Indian stocks', 'US stocks', 'RSUs', 'Mutual funds', 'Gold and SGB', 'Debt, liquid, arbitrage', 'PF and FD', 'Cash'];
var TRADE_TYPES = ['buy', 'sell', 'dividend', 'interest', 'fee', 'tax', 'rsu vest', 'split', 'bonus', 'transfer in', 'transfer out'];
var UNIT_TYPES = { 'buy': 1, 'rsu vest': 1, 'transfer in': 1, 'sell': -1, 'transfer out': -1 };
var INCOME_TYPES = { 'dividend': 1, 'interest': 1, 'fee': -1, 'tax': -1 };
/** Units smaller than this are rounding noise from fractional US shares. */
var UNIT_TOLERANCE = 0.05;
