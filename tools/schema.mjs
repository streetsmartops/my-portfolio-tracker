// Prints the workbook schema as JSON for build_workbook.py.
import { load } from './load.mjs';
const g = load(); process.stdout.write(JSON.stringify({ TABS: g.TABS, ASSET_CLASSES: g.ASSET_CLASSES, TRADE_TYPES: g.TRADE_TYPES }));
