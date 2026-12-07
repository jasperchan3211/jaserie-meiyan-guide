// Full-page screenshots + overflow check at phone and desktop widths.
// Usage: NODE_PATH=<dir>/node_modules node src/shots.js <url-or-file> <outdir>
const puppeteer = require('puppeteer-core');
const path = require('path');
const target = process.argv[2] || 'file://' + path.join(__dirname, '..', 'index.html');
const out = process.argv[3] || path.join(process.env.HOME, 'Documents', 'Jaserie-screens');
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--hide-scrollbars'] });
  for (const w of [390, 320, 1280]) {
    const page = await browser.newPage();
    const mobile = w < 800;
    await page.setViewport({ width: w, height: mobile ? 800 : 900, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
    await page.goto(target, { waitUntil: 'networkidle0' });
    await page.evaluate(() => document.fonts.ready);
    const m = await page.evaluate(() => {
      const cw = document.documentElement.clientWidth, sw = document.documentElement.scrollWidth;
      const over = [...document.querySelectorAll('body *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > cw + 0.5 && !e.closest('svg'); })
        .slice(0, 8).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right));
      const v = document.querySelector('video');
      return { cw, sw, over, font: getComputedStyle(document.querySelector('h1')).fontFamily, fontOk: document.fonts.check('800 20px Montserrat'), poster: v && v.poster, videoW: v && v.getBoundingClientRect().width };
    });
    console.log(w, JSON.stringify(m));
    await page.screenshot({ path: path.join(out, `guide_${w}.png`), fullPage: true });
    await page.close();
  }
  await browser.close();
})();
