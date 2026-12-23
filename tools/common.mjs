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

/** The how-to steps on the Dashboard, from row 19 down. [text] is a section heading; [label, text, tab] is a step, and tab is where its label links to. */
export const steps = [
  ['Before you start (once)'],
  ['Portfolio names', 'In Settings, cell B2, type your portfolio names with commas between them.', 'Settings'],
  ['Stocks and funds', 'In Instruments, add one row for each stock or fund before you add its trades. Fill in instrument_id (such as IN:TCS or US:NVDA), symbol, name, asset_class and currency.', 'Instruments'],
  ['Way 1: import a broker file (best for many trades)'],
  ['1. Choose', 'Open Import_Staging. Pick the portfolio in B1 and INDIA or US in B2, then type the broker in B3. Leave B4 as AUTO.', 'Import_Staging'],
  ['2. Paste', 'Copy the whole broker file, with its heading row, and paste it at cell A6.', 'Import_Staging'],
  ['3. Import', 'Choose Tracker > Import pasted trades. The Dashboard updates by itself.'],
  ['Way 2: type a trade yourself'],
  ['1. Indian trade', 'In Txn_India, go to the first empty row. Fill in id (the next number), portfolio, trade_date, symbol, instrument_id, trade_type, quantity, price, currency (INR) and fx_on_date (1).', 'Txn_India'],
  ['    or US trade', 'Do the same in Txn_US. Use USD as the currency, and the USD/INR rate on that day as fx_on_date.', 'Txn_US'],
  ['2. Sale or dividend', 'For a sale, put a minus sign in quantity, such as -30. For a dividend, use quantity 1 and put the cash amount in price.'],
  ['3. Update', 'Choose Tracker > Rebuild holdings.'],
  ['Other things you can add'],
  ['RSUs', 'Add the employer to Instruments and each vest to RSU_Vests, then choose Tracker > Rebuild holdings.', 'RSU_Vests'],
  ['Gold bonds (SGB)', 'Add each purchase to Gold_SGB, then choose Tracker > Rebuild holdings.', 'Gold_SGB'],
  ['PF and FDs', 'Add them to PF_Debt_FD. They are saved now and will show on the Dashboard in a later version.', 'PF_Debt_FD'],
  ['Bank accounts', 'Add them to Bank_Accounts, using the last 4 digits only. They will show here in a later version.', 'Bank_Accounts'],
  ['After every change'],
  ['Check for problems', 'Look at "Rows to review" and "Rows rejected" above. Errors gives the reason for each. Correct the row in its ledger, then choose Tracker > Rebuild holdings.', 'Errors'],
  ['No Tracker menu?', 'Reload the page and wait 10 seconds. If it is still missing, the scripts are not in this Sheet yet: follow Part B of the setup guide.']
];
export const dashboardNote = 'Cost only for now. Prices, gains, XIRR and charts come in later versions. To add data or trades, follow the steps from row 19.';
