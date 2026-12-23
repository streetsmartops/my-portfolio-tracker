// Loads the .gs files into Node, so tests and the workbook builder use exactly the code that runs in Google Sheets.
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
export function load(files = fs.readdirSync(src).filter(f => f.endsWith('.gs')).sort()) {
  const ctx = vm.createContext({ console });
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(src, f), 'utf8'), ctx, { filename: f });
  return ctx;
}
