// 답안 규칙 모드 검증(headless Chrome). 개발 서버(http://127.0.0.1:5180)가 떠 있어야 한다.
// 1쪽의 일반 화면과 프레임 A·B를 PNG로 저장하고, A·B 선형광 평균이 일반 화면과 sRGB ±1 이내인지 잰다.
// 결과: results/trap/ — 실제 촬영·AI가 어떻게 반응하는지는 측정하지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const APP = process.env.APP_URL ?? 'http://127.0.0.1:5180/';
const OUT = path.join(here, '..', 'results', 'trap');
fs.mkdirSync(OUT, { recursive: true });
const exe = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && fs.existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const save = (name, url) => fs.writeFileSync(path.join(OUT, name), Buffer.from(url.split(',')[1], 'base64'));

const browser = await puppeteer.launch({ executablePath: exe, headless: true, defaultViewport: { width: 1400, height: 1000, deviceScaleFactor: 1 } });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('[page]', e.message));
await page.goto(APP, { waitUntil: 'networkidle0' });
await page.click('#start-example');
await page.waitForFunction(() => window.__exam?.viewer?.info, { timeout: 30000 });
await page.evaluate((pct) => window.__exam.viewer.setPick({ percent: pct }), Number(process.env.PCT ?? 100));
await page.waitForFunction(() => (document.querySelector('.page-canvas')?.width ?? 0) > 100, { timeout: 30000 });
let PI = 0; // 검사할 쪽(0부터)
const ready = () => page.waitForFunction((i) => window.__exam.viewer.debugState().trapReadyPages[i], { timeout: 30000 }, PI);
const canvasUrl = () => page.evaluate((i) => document.querySelectorAll('.page-canvas')[i].toDataURL('image/png'), PI);

async function capture(tag) {
  await page.evaluate(() => window.__exam.setMode('normal'));
  await ready();
  await sleep(300);
  save(`${tag}_normal.png`, await canvasUrl());
  await page.evaluate(() => window.__exam.setMode('trap'));
  await ready();
  await sleep(300);
  const got = {};
  for (let i = 0; i < 200 && !(got.A && got.B); i++) {
    const s = await page.evaluate((i) => ({ url: document.querySelectorAll('.page-canvas')[i].toDataURL('image/png'), ph: window.__exam.viewer.debugState().frameIdx % 2 ? 'B' : 'A' }), PI);
    got[s.ph] ??= s.url;
    await sleep(7);
  }
  save(`${tag}_A.png`, got.A);
  save(`${tag}_B.png`, got.B);
  const res = await page.evaluate(async (urls) => {
    const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
    const px = async (u) => { const im = await load(u); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
    const [n, a, b] = await Promise.all(urls.map(px));
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const srgb = (l) => 255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055);
    let max = 0, changed = 0;
    for (let i = 0; i < n.length; i++) {
      if (i % 4 === 3) continue;
      if (a[i] !== b[i]) changed++;
      max = Math.max(max, Math.abs(srgb((lin(a[i]) + lin(b[i])) / 2) - n[i]));
    }
    return { maxDiffAvgVsNormal: +max.toFixed(2), channelsChangedAB: changed };
  }, ['data:image/png;base64,' + fs.readFileSync(path.join(OUT, `${tag}_normal.png`)).toString('base64'), got.A, got.B]);
  console.log(tag, JSON.stringify(res));
}

// 지시문 바꿔 보기: TRAP='{"instruction":"..."}' TAG=inst node scripts/verify-trap.mjs
const TAG = process.env.TAG ? `${process.env.TAG}_` : '';
if (process.env.TRAP) await page.evaluate((o) => window.__exam.viewer.setTrap(JSON.parse(o)), process.env.TRAP);
const PAGES = process.env.PAGES ? process.env.PAGES.split(',').map(Number) : null;
const total = await page.evaluate(() => window.__exam.viewer.totalPages);
for (PI = 0; PI < total; PI++) {
  if (PAGES && !PAGES.includes(PI + 1)) continue;
  await page.evaluate((n) => window.__exam.viewer.goToPage(n), PI + 1);
  await sleep(500);
  await capture(`${TAG}p${PI + 1}`);
}
await browser.close();
