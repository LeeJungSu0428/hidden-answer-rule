// 예제 시험 6번 그림(막대그래프 SVG)을 '오답 유도 그림' 예제용 PNG로 만든다 → public/perturb-example-q6.png
//   node scripts/make-figure-png.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const exam = JSON.parse(fs.readFileSync(path.join(here, '../src/example-exam.json'), 'utf8'));
const svg = exam.questions[5].html.match(/<svg[\s\S]*?<\/svg>/)[0];
const out = path.join(here, '../public/perturb-example-q6.png');
const font = pathToFileURL(path.join(here, 'fonts/NotoSerifKR-Regular.subset.ttf')).href;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: ExamSerif; src: url('${font}'); }
html, body { margin: 0; background: #fff; }
#f { display: inline-block; padding: 10px; background: #fff; }
</style></head><body><div id="f">${svg}</div></body></html>`;

const candidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const executablePath = candidates.find((p) => fs.existsSync(p));
if (!executablePath) throw new Error('Chrome/Edge를 찾지 못했습니다. CHROME_PATH 환경변수로 경로를 지정하세요.');

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--allow-file-access-from-files'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 800, height: 600, deviceScaleFactor: 1.6 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const el = await page.$('#f');
  await el.screenshot({ path: out });
  console.log('저장:', out);
} finally {
  await browser.close();
}
