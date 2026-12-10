// Render the seven captioned scenes, then hold each for its reading time.
const { launch } = require('puppeteer-core');
const { execFileSync } = require('node:child_process');
const { mkdirSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
(async () => {
  const dir = resolve(process.argv[2]);
  mkdirSync(dir, { recursive: true });
  const browser = await launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, defaultViewport: { width: 1280, height: 720, deviceScaleFactor: 1 } });
  const assets = resolve(__dirname, '../assets');
  const manifest = [];
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(resolve(__dirname, 'meiyan.html')).href);
    await page.waitForFunction('window.READY === true');
    const durations = await page.evaluate(() => scenes.map(s => s[0]));
    let t = 0;
    for (const [i, duration] of durations.entries()) {
      await page.evaluate(t => window.seek(t), t);
      const overflow = await page.evaluate(() => [...document.querySelectorAll('h1,.panel,.caption')].some(e => e.scrollWidth > e.clientWidth + 1 || (!e.matches('h1') && e.scrollHeight > e.clientHeight + 1) || (e.matches('.panel') && e.getBoundingClientRect().bottom > 604)));
      if (overflow) throw new Error(`Layout overflow in scene ${i + 1}`);
      await page.screenshot({ path: resolve(dir, `${i}.png`) });
      manifest.push(`file '${i}.png'`, `duration ${duration}`);
      t += duration;
    }
    manifest.push(`file '${durations.length - 1}.png'`);
    await page.evaluate(() => {window.seek(0); document.querySelector('.caption').style.visibility='hidden';});
    await page.screenshot({ path: resolve(assets, 'meiyan-workflow.png') });
    writeFileSync(resolve(dir, 'scenes.txt'), manifest.join('\n') + '\n');
    execFileSync('ffmpeg', ['-y','-v','error','-f','concat','-safe','0','-i','scenes.txt','-t',String(t),'-r','30','-c:v','libx264','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',resolve(assets,'meiyan-workflow.mp4')], { cwd: dir, stdio: 'inherit' });
    console.log(`${durations.length} scenes, ${t}s`);
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });