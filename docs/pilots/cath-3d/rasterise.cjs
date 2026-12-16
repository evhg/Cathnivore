const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [svgPath, cssPath, out, h, bg] = process.argv.slice(2);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: Math.round(+h * 0.8), height: +h + 40 } });
  await p.setContent(`<html><head><style>${fs.readFileSync(cssPath,'utf8')} html,body{margin:0;background:${bg}} svg{height:${h}px;width:auto;display:block;margin:20px auto;overflow:visible}</style></head><body>${fs.readFileSync(svgPath,'utf8')}</body></html>`);
  await p.waitForTimeout(800); await p.screenshot({ path: out, omitBackground: bg === 'transparent' }); await b.close();
})();
