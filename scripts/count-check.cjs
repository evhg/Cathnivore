// Usage: npm run build:site, save https://cathnivore.com/_vercel/insights/script.js to a file, then
//   node scripts/count-check.cjs <that file>
// Local end-to-end check of the anonymous counts: the built site served under the live host name on this machine,
// Vercel's real script served from a saved copy, and the counting endpoint replaced by a logger. Nothing is sent to Vercel.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..', 'dist-site'), PORT = 8088, posts = [];
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/_vercel/insights/script.js') { res.writeHead(200, { 'content-type': 'application/javascript' }); return res.end(fs.readFileSync(process.argv[2])); }
  if (u.pathname.startsWith('/_vercel/insights/')) { let b = ''; req.on('data', d => b += d); req.on('end', () => { posts.push({ path: u.pathname, body: b }); res.writeHead(200); res.end('ok'); }); return; }
  let f = path.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f));
});
(async () => {
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--host-resolver-rules=MAP cathnivore.com 127.0.0.1', '--disable-blink-features=AutomationControlled'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' });
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', e => errs.push('pageerror ' + e.message));
  const show = (label) => { console.log('--', label); for (const x of posts.splice(0)) { let o = {}; try { o = JSON.parse(x.body) } catch {} console.log('   POST', x.path, 'url:', o.o, 'keys:', Object.keys(o).join(',')); } };
  await p.goto(`http://cathnivore.com:${PORT}/runnel/?nohelp&practice`, { waitUntil: 'load' });
  console.log('hostname', await p.evaluate(() => location.hostname), 'webdriver', await p.evaluate(() => navigator.webdriver), 'dnt', await p.evaluate(() => navigator.doNotTrack), 'gpc', await p.evaluate(() => navigator.globalPrivacyControl));
  await p.waitForTimeout(6000);
  console.log('script tag present:', await p.evaluate(() => !!document.head.querySelector('script[src="/_vercel/insights/script.js"]')), 'vaq', await p.evaluate(() => JSON.stringify(window.vaq || null)), 'vai', await p.evaluate(() => window.vai));
  show('after page load (expect one view of /runnel/)');
  await p.waitForSelector('#board .tiles > g.cell');
  const cells = p.locator('#board .tiles > g.cell'); const n = await cells.count();
  for (let i = 0; i < Math.min(n, 12); i++) { await cells.nth(i).click({ force: true }).catch(() => {}); await p.waitForTimeout(250); if (posts.length) break; }
  await p.waitForTimeout(1500);
  show('after the first tile turns (expect /runnel/play)');
  for (let i = 0; i < 3; i++) { await cells.nth(i).click({ force: true }).catch(() => {}); } await p.waitForTimeout(1500);
  show('after more turns (expect nothing new)');
  console.log('stored on device:', await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('count:'))))));
  for (const [url, label] of [['/', 'portfolio'], ['/games/', 'games page'], ['/hedgerow/', 'hedgerow'], ['/nightshift/', 'night shift'], ['/cathnivore/', 'cathnivore']]) {
    await p.goto(`http://cathnivore.com:${PORT}${url}`, { waitUntil: 'load' }).catch(e => console.log('goto', url, e.message.split('\n')[0])); await p.waitForTimeout(6000); show(label + ' page load');
  }
  console.log('console errors:', errs.length, errs.slice(0, 4));
  await b.close(); server.close();
})();
