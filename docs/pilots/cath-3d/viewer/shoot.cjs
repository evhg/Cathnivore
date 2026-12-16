const { chromium } = require('playwright');
(async () => {
  const [url, out, spec] = process.argv.slice(2);   // spec: name:t:ang[:tx,ty,tz:dist];...
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 460, height: 760 } });
  p.on('console', m => { if (m.type() === 'error') console.log('console error:', m.text()); }); p.on('pageerror', e => console.log('pageerror', e.message));
  await p.goto(url); await p.waitForFunction('window.ready', null, { timeout: 60000 });
  let i = 0;
  for (const s of spec.split(';')) {
    const [name, t, ang, tg, dist] = s.split(':');
    const names = await p.evaluate(([n, t, a, tg, d]) => window.frame(n, +t, +a, tg ? tg.split(',').map(Number) : undefined, d ? +d : undefined), [name, t, ang, tg, dist]);
    if (!i) console.log('clips', names);
    await p.locator('canvas').screenshot({ path: `${out}-${String(i++).padStart(3, '0')}.png` });
  }
  await b.close();
})();
