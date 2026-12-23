// Steps the page through every frame and saves JPEGs. Usage: node frames.cjs times.json outDir fps [only: beat indexes for stills]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const [times, dir, fps, only] = [JSON.parse(fs.readFileSync(process.argv[2])), process.argv[3], +process.argv[4], process.argv[5]];
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto('file://' + path.join(__dirname, 'page.html')); await p.evaluate(s => init(s), JSON.parse(fs.readFileSync(path.join(__dirname, 'script.json')))); await p.evaluate(() => document.fonts.ready);
  let n = 0;
  for (let i = 0; i < times.length; i++) {
    if (only) { await p.evaluate(([i, t]) => { frame(i, 0); frame(i, t); }, [i, times[i] - 0.1]); await p.screenshot({ path: `${dir}/s${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 80 }); continue; }
    let prev = '', file = '';
    for (let f = 0; f < Math.round(times[i] * fps); f++) {
      const key = await p.evaluate(([i, t]) => { frame(i, t); return document.getElementById('over').innerHTML + document.getElementById('stage').innerHTML + i; }, [i, f / fps]);
      const to = `${dir}/${String(n++).padStart(5, '0')}.jpg`;
      if (key === prev) fs.linkSync(file, to); else { await p.screenshot({ path: to, type: 'jpeg', quality: 90 }); prev = key; file = to; }
    }
  }
  await b.close();
})();
