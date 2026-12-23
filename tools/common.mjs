// Rows shared by the real and the sample workbook: settings, tax rule placeholders, README text, and a Node test run.
import { load } from './load.mjs';
const g = load();
export const settings = (portfolios, isSample, employer = '') => [
  ['portfolios', portfolios.join(', '), 'Your portfolio names, separated by commas, up to 8. The dropdowns and Dashboard follow this cell.'],
  ['is_sample', isSample, 'TRUE only in the fake-data copy. It lets "Clear sample data" run.'],
  ['base_currency', 'INR', 'INR or USD. Used by the dashboard from phase 3.'],
  ['monthly_target_inr', '', 'Set a target: monthly investment in rupees.'],
  ['idle_cash_limit_inr', '', 'Set a limit: bank cash above this shows as idle.'],
  ['drift_band_points', 5, 'Allowed drift from target allocation, in percentage points.'],
  ['limit_single_stock_pct', 15, 'Warn when one stock passes this share of the portfolio.'],
  ['limit_employer_pct', 10, 'Warn when employer stock passes this share.'],
  ['limit_theme_pct', 35, 'Warn when one sector or theme passes this share.'],
  ['rsu_employer', employer, 'Instrument id of the RSU employer.'],
  ...g.ASSET_CLASSES.map(a => ['target_pct: ' + a, '', 'Set a target: percent of the portfolio.'])
].map(([setting, value, about]) => ({ setting, value, 'what it does': about }));
const U = 'UNVERIFIED', SRC = 'From the project brief; official source to be checked in phase 5';
export const taxRules = [
  ['FOREIGN_LTCG', 'Foreign shares including RSUs, long term', 24, 0.125, '', 'RSU cost is the value already taxed as salary at vest'],
  ['FOREIGN_STCG', 'Foreign shares including RSUs, short term', '', '', '', 'Taxed at slab rate'],
  ['IN_EQUITY_LTCG', 'Indian listed shares and equity funds, long term', 12, '', '', 'Rate and annual exemption to be loaded after checking'],
  ['IN_EQUITY_STCG', 'Indian listed shares and equity funds, short term', '', '', '', 'Rate to be loaded after checking'],
  ['DEBT_FUND', 'Debt funds', '', '', '', 'Treatment depends on purchase date'],
  ['SGB_MATURITY', 'Sovereign Gold Bonds at maturity', '', '', '', 'Exempt only for original subscribers who hold to maturity, from 1 April 2026'],
  ['LRS_TCS', 'LRS remittance for investment above 10 lakh a year', '', 0.2, 1000000, 'Adjustable against tax']
].map(([rule_id, applies_to, holding_months, rate, exemption, note]) => ({ rule_id, applies_to, start_date: '', end_date: '', holding_months, rate, exemption, note, source: SRC, status: U }));
export const testRows = when => g.phase1Tests().map(r => ({ ...r, run_at: when + ' (in Node, before upload)' }));
export const readme = extra => [
  'Portfolio Tracker: how to use this Sheet', ...extra, '',
  'TAB COLOURS', 'Blue: you type here. Grey: written by scripts, so edits are overwritten. Yellow: display, settings and help.', '',
  'ADDING TRADES', 'Type a row in Txn_India or Txn_US, or paste a broker file into Import_Staging at A6 and choose Tracker > Import pasted trades. Then choose Tracker > Rebuild holdings.',
  'A negative quantity is always a sale, whatever the label says. Rows that cannot be read go to Errors with a reason.', '',
  'STATUS COLUMN', 'OK: nothing found. REVIEW: the row is loaded and counted, but something looks wrong. The reason is in Errors.', '',
  'SPLITS AND BONUSES', 'Add a row to Corporate_Actions only when the earlier trades are entered in pre-split units. If units and prices were already adjusted, adding a row would count the split twice.', '',
  'NEVER STORE', 'Passwords, PINs, OTPs, PAN, Aadhaar or full account numbers. Bank_Accounts takes the last 4 digits only.', '',
  'This is for record-keeping and analysis. It is not investment or tax advice.'
];
