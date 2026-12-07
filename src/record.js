// Records src/video.html to an MP4 by stepping the timeline frame by frame.
// Usage: NODE_PATH=<dir with puppeteer-core>/node_modules node src/record.js [stills|video] [outdir]
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const mode = process.argv[2] || 'video';
const out = process.argv[3] || path.join(__dirname, '..', 'assets');
const FPS = 30;
const url = 'file://' + path.join(__dirname, 'video.html') + '#rec';

(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: 'new',
    args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none'],
    defaultViewport: { width: 1280, height: 720, deviceScaleFactor: 1 },
  });
  const page = await browser.newPage();
  await page.goto(url);
  await page.waitForFunction('window.READY === true');
  const dur = await page.evaluate('window.DUR');

  if (mode === 'poster') {
    await page.evaluate('window.seek(3)');
    await page.evaluate("document.querySelector('#c0').style.visibility='hidden'");
    await page.screenshot({ path: path.join(out, 'poster.png') });
    console.log('poster');
  } else if (mode === 'stills') {
    const times = (process.argv[4] || '3,8,14,20,24.6,30,34,39,45,52,57,61,63,67,72,76,82').split(',').map(Number);
    fs.mkdirSync(out, { recursive: true });
    for (const t of times) {
      await page.evaluate(`window.seek(${t})`);
      await page.screenshot({ path: path.join(out, `still_${String(t).padStart(5, '0')}.png`) });
    }
    console.log('stills', times.length);
  } else {
    const mp4 = path.join(out, 'invoice-check.mp4');
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart',
      '-r', String(FPS), mp4], { stdio: ['pipe', 'inherit', 'inherit'] });
    const total = Math.round(dur * FPS);
    for (let i = 0; i < total; i++) {
      await page.evaluate(`window.seek(${i / FPS})`);
      const buf = await page.screenshot({ type: 'png', optimizeForSpeed: true });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (i % 300 === 0) console.log('frame', i, '/', total);
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
    await page.evaluate('window.seek(3)');
    await page.evaluate("document.querySelector('#c0').style.visibility='hidden'");
    await page.screenshot({ path: path.join(out, 'poster.png') });
    console.log('done', mp4);
  }
  await browser.close();
})();
