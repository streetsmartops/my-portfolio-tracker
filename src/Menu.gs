/**
 * Menu.gs: the Tracker menu, tab repair, and the one-click clear for the fake-data copy.
 */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Tracker')
    .addItem('Import pasted trades', 'importStaging')
    .addItem('Rebuild holdings', 'rebuildFromMenu')
    .addSeparator()
    .addItem('Run tests', 'runTests')
    .addItem('Repair tabs', 'repairTabs')
    .addItem('Clear sample data', 'clearSampleData')
    .addToUi();
}
function notify(msg) { book().toast(msg, 'Tracker', 10); console.log(msg); }
function rebuildFromMenu() { rebuildHoldings(); notify('Holdings, Lots and Realised are up to date.'); }

/** Adds any missing tab with its header row. Never changes a tab that is already there. */
function repairTabs() {
  var added = [];
  Object.keys(TABS).forEach(function (name) {
    if (book().getSheetByName(name)) return;
    var s = book().insertSheet(name), cols = TABS[name].columns.concat(TABS[name].formulas || []);
    if (cols.length) { s.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold'); s.setFrozenRows(1); }
    if (TABS[name].formulas) addLedgerFormulas(s);
    added.push(name);
  });
  notify(added.length ? 'Added: ' + added.join(', ') : 'All tabs are present.');
}
function addLedgerFormulas(s) {
  s.getRange('R1').setFormula(LEDGER_FORMULAS.total); s.getRange('S1').setFormula(LEDGER_FORMULAS.Classification);
}
var LEDGER_FORMULAS = {
  total: '={"total"; ARRAYFORMULA(IF(LEN(G2:G), G2:G*H2:H, ))}',
  Classification: '={"Classification"; ARRAYFORMULA(IF(LEN(E2:E), IFNA(VLOOKUP(E2:E, Instruments!A2:F, 6, FALSE), "UNCLASSIFIED"), ))}'
};

/** Empties the data tabs, but only in a copy whose Settings say is_sample = TRUE. Real data cannot be cleared this way. */
function clearSampleData() {
  if (String(setting('is_sample')).toUpperCase() !== 'TRUE') throw new Error('This is not the sample copy (Settings: is_sample is not TRUE), so nothing was cleared.');
  var ui = SpreadsheetApp.getUi();
  if (ui.alert('Clear all sample data?', 'Settings, Tax_Rules, FX rates and README stay.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  Object.keys(TABS).forEach(function (name) {
    if (TABS[name].kind === 'view' || name === 'FX' || !TABS[name].columns.length) return;
    var s = tab(name); if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, TABS[name].columns.length).clearContent();
  });
  var row = readTab('Settings').filter(function (r) { return r.setting === 'is_sample'; })[0]._row;
  tab('Settings').getRange(row, 2).setValue(false);
  notify('Sample data cleared. Next: type your portfolio names in Settings, cell B2.');
}
