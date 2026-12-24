/**
 * Draws the stamps in Look.gs as small pictures and writes them to Stamps.gs.
 * Only needed after changing ART in Look.gs.
 *   npm i --no-save puppeteer-core @sparticuz/chromium && node tools/make-stamps.mjs
 */
import fs from 'fs'; import vm from 'vm'; import path from 'path'; import { execFileSync } from 'child_process'; import { createRequire } from 'module';
const root = path.join(import.meta.dirname, '..'), need = createRequire(path.join(process.cwd(), 'x.js'));
const chromium = need('@sparticuz/chromium').default || need('@sparticuz/chromium'), puppeteer = need('puppeteer-core');
const box = { STAMPS: {} }; vm.createContext(box);
for (const f of ['Scopes.gs', 'Code.gs', 'Look.gs']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), box);
const get = u => execFileSync('curl', ['-sfL', '-A', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36', u]);
const css = get(box.FONTS).toString().replace(/url\((https:[^)]+)\)/g, (m, u) => /homemade|newsreader/i.test(u) ? `url(data:font/woff2;base64,${get(u).toString('base64')})` : m);
const b = await puppeteer.launch({ args: [...chromium.args, '--no-sandbox'], executablePath: await chromium.executablePath(), headless: 'shell' }), g = await b.newPage();
await g.setViewport({ width: 400, height: 300, deviceScaleFactor: 2 });
const out = {};
async function shot(name, html, w, h) {
  await g.setContent(`<style>${css}body{margin:0}.stamp{width:${w}px;height:${h}px;display:block}</style>${html}`); await g.evaluate(() => document.fonts.ready); await new Promise(r => setTimeout(r, 300));
  out[name] = Buffer.from(await g.screenshot({ clip: { x: 0, y: 0, width: w, height: h }, omitBackground: true })).toString('base64');
}
for (const k of Object.keys(box.ART)) await shot(k, box.stamp_(k, ''), 138, 83);
await shot('signature', '<div style="font:30px/46px \'Homemade Apple\';color:#4a6fb8;padding-left:4px">Iris</div>', 84, 46);
await b.close();
fs.writeFileSync(path.join(root, 'Stamps.gs'), `/**\n * The pictures in Iris's mails, stored as text. Made by tools/make-stamps.mjs\n * from the drawings in Look.gs. Nothing to edit here.\n */\nvar STAMPS = {\n${Object.keys(out).map(k => `  ${k}: '${out[k]}'`).join(',\n')}\n};\n`);
console.log(Object.keys(out).map(k => k + ' ' + Math.round(out[k].length / 1024) + ' KB').join(', '));
