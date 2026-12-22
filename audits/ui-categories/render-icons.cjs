// Run from the project root with CATEGORY_TOOLS as described in README.md.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(path.join(process.env.CATEGORY_TOOLS, 'playwright-core'));
const paths = require('../../src/constants/category-paths.json');
const folder = 'assets/map-markers';
const palette = fs.readFileSync(folder + '/README.md', 'utf8');
const board = 'audits/ui-icons/comparatif.html';

async function render(page) {
  const tiles = [];
  for (const [slug, d] of Object.entries(paths)) {
    const row = palette.split('\n').find(line => line.includes(' `' + slug + '` |'));
    const label = row.split('|')[1].trim().replaceAll('&', '&amp;');
    const color = row.match(/#[0-9A-F]{6}/)[0];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="76" viewBox="0 0 64 76">
      <path d="M32 72C27 65 8 45 8 29a24 24 0 0 1 48 0c0 16-19 36-24 43Z"
        fill="${color}" stroke="white" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="32" cy="29" r="18" fill="white"/>
      <path transform="translate(20 17)" d="${d}" stroke="#1a3329" stroke-width="2.1"
        stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`;
    for (const scale of [1, 2, 3]) {
      const png = await page.evaluate(async ({ svg, scale }) => {
        const image = new Image();
        image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 64 * scale;
        canvas.height = 76 * scale;
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL().split(',')[1];
      }, { svg, scale });
      const bytes = Buffer.from(png, 'base64');
      assert.equal(bytes.readUInt32BE(16), 64 * scale);
      assert.equal(bytes.readUInt32BE(20), 76 * scale);
      fs.writeFileSync(`${folder}/${slug}${scale === 1 ? '' : '@' + scale + 'x'}.png`, bytes);
    }
    tiles.push(`<div><span style="background:${color}20"><svg aria-hidden="true" viewBox="0 0 24 24" stroke-width="1.85"><path d="${d}"/></svg></span><img alt="" width="48" height="57" src="../../assets/map-markers/${slug}@3x.png"><strong>${label}</strong></div>`);
  }
  const html = fs.readFileSync(board, 'utf8');
  assert.match(html, /<!-- icons -->/);
  fs.writeFileSync(board, html.replace(/<!-- icons -->[\s\S]*?<!-- end icons -->/, '<!-- icons -->\n' + tiles.join('\n') + '\n<!-- end icons -->'));
  await page.goto(require('node:url').pathToFileURL(path.resolve(board)).href);
  for (const size of [16, 22, 34]) {
    await page.click('[data-size="' + size + '"]');
    assert.equal(await page.locator('.categories svg').first().evaluate(el => el.getBoundingClientRect().width), size);
  }
  assert.equal(await page.locator('.categories img').evaluateAll(imgs => imgs.filter(i => i.naturalWidth === 192).length), 10);
  await page.locator('#categories').screenshot({ path: __dirname + '/icons.png' });
  await page.setViewportSize({ width: 320, height: 800 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= 320));
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  try {
    await render(await browser.newPage());
  } finally {
    await browser.close();
  }
})();
