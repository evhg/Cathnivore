import { chromium } from '@playwright/test';
const out = process.argv[2], tag = process.argv[3] || 'b';
const b = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? {executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH} : {});
for (const [w,h,n] of [[390,844,'P'],[1440,900,'D']]) {
  const p = await b.newPage({viewport:{width:w,height:h}, deviceScaleFactor:1});
  for (const [u,name] of [['/','port'],['/games/','games']]) {
    await p.goto('http://localhost:4190'+u); await p.waitForTimeout(2500);
    await p.screenshot({path:`${out}/${tag}-${name}-${n}.png`});
    const info = await p.evaluate(() => {
      const r = [];
      document.querySelectorAll('a[href]').forEach(a => { const b=a.getBoundingClientRect(); if (b.height>60) r.push([a.getAttribute('href'), Math.round(b.top), Math.round(b.bottom), (a.innerText||'').slice(0,30).replace(/\n/g,' ')]); });
      return r;
    });
    console.log(n, name, JSON.stringify(info));
  }
}
await b.close();
