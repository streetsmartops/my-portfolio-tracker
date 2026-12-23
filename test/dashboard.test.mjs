import test from 'node:test'; import assert from 'node:assert/strict'; import { load } from '../tools/load.mjs'; import { steps } from '../tools/common.mjs';
const g = load();
test('Dashboard steps name real tabs, columns and settings', () => {
  for (const [label, text, tab] of steps) { if (tab) assert.ok(g.TABS[tab], label); for (const w of (text || '').match(/\b[A-Za-z]+(?:_[A-Za-z]+)+\b/g) || []) assert.ok(g.TABS[w] || Object.values(g.TABS).some(t => t.columns.includes(w)), w); }
});
