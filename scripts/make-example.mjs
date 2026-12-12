// 예제 시험 PDF(public/example-exam.pdf)를 src/example-exam.json 으로부터 만든다.
// 문항 내용과 비교용 기준 텍스트가 같은 파일에 있으므로, 문항을 고치면 둘이 함께 바뀐다.
// 설치된 Chrome/Edge로 PDF 인쇄한다. 실행: npm run make-example (경로 지정: CHROME_PATH)
// 폰트: scripts/fonts 의 Noto Serif KR 부분 글꼴(SIL OFL 1.1). 문항에 새 글자를 넣으면 시스템 글꼴로 대체될 수 있다.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const exam = JSON.parse(fs.readFileSync(path.join(root, 'src', 'example-exam.json'), 'utf8'));
// 오답 유도 그림 넣기: node scripts/make-example.mjs --figure 6=그림.png [--figure 7=…] --out results/perturb/x.pdf
// 해당 문항의 그림(<div class="figure">)을 PNG로 바꾼다. PNG는 '오답 유도 그림'에서 받은 것(예제 그림과 같은 1.6배 해상도, 여백 10px).
const args = process.argv.slice(2);
const figures = new Map();
let outArg = null;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--figure') {
    const [no, file] = args[++i].split(/=(.*)/s);
    figures.set(Number(no), path.resolve(file));
  } else if (args[i] === '--out') outArg = path.resolve(args[++i]);
}
if (figures.size && !outArg) throw new Error('--figure를 쓰면 --out으로 저장 위치를 정하세요(예제 PDF를 덮어쓰지 않게).');
for (const [no, file] of figures) {
  const q = exam.questions[no - 1];
  if (!q || !/<div class="figure">/.test(q.html)) throw new Error(`${no}번 문항에 바꿀 그림이 없습니다.`);
  const buf = fs.readFileSync(file);
  if (buf.toString('latin1', 1, 4) !== 'PNG') throw new Error(`PNG가 아닙니다: ${file}`);
  const w = buf.readUInt32BE(16);
  const img = `<img src="${pathToFileURL(file).href}" style="width:${(w / 1.6).toFixed(2)}px;margin:-10px 0 0 -10px">`;
  q.html = q.html.replace(/<div class="figure">[\s\S]*?<\/svg><\/div>/, `<div class="figure">${img}</div>`);
}
const out = outArg ?? path.join(root, 'public', 'example-exam.pdf');
const [pw, ph] = exam.pageSizeMm;
const font = (f) => pathToFileURL(path.join(here, 'fonts', f)).href;

// 1쪽 흰 글씨 안내(DOM 맨 앞 = PDF 글자층에서 먼저 읽힘, 자리는 쪽 아래 빈칸)
const g = exam.hiddenGuide;
const guideHtml = g ? `<div class="hidden-guide"><b>${g.title}</b><ul>${g.items.map((t) => `<li>${t}</li>`).join('')}</ul></div>` : '';

const html = `<!doctype html>
<html lang="ko"><head><meta charset="UTF-8"><title>${exam.title}</title>
<style>
  @font-face { font-family: 'ExamSerif'; src: url('${font('NotoSerifKR-Regular.subset.ttf')}'); font-weight: 400; }
  @font-face { font-family: 'ExamSerif'; src: url('${font('NotoSerifKR-Bold.subset.ttf')}'); font-weight: 700; }
  @page { size: ${pw}mm ${ph}mm; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'ExamSerif', 'Noto Serif KR', serif; font-size: 13pt; line-height: 1.8; color: #000; }
  .page { position: relative; width: ${pw}mm; height: ${ph}mm; padding: 16mm 18mm; overflow: hidden; page-break-after: always; }
  .hidden-guide { position: absolute; left: 18mm; right: 18mm; bottom: 8mm; color: #fff; font-size: 10pt; line-height: 1.6; }
  .hidden-guide ul { margin: 0; padding-left: 6mm; }
  .page:last-child { page-break-after: auto; }
  .q { font-weight: 700; margin: 0 0 3mm; }
  .passage { border: 0.8pt solid #000; padding: 3mm 4.5mm; margin: 0 0 4mm; text-align: justify; }
  .stem { margin: 0 0 4mm 1mm; }
  .formula { margin: 1mm 0 3mm 12mm; font-size: 14pt; }
  .formula .gap { display: inline-block; width: 10mm; }
  sup { font-size: 68%; vertical-align: 0.62em; line-height: 0; }
  sub { font-size: 68%; vertical-align: -0.25em; line-height: 0; }
  .choices { margin: 0 0 0 4mm; }
  .choices span { display: inline-block; min-width: 30mm; }
  .tbl { border-collapse: collapse; margin: 1mm 0 4mm 12mm; }
  .tbl th, .tbl td { border: 0.8pt solid #000; padding: 1.2mm 5mm; text-align: center; font-weight: 400; }
  .tbl th { background: #fff; }
  .figure { margin: 0 0 3mm 12mm; line-height: 0; }
</style></head><body>
${exam.questions.map((q, i) => `<section class="page">${i === 0 ? guideHtml : ''}${q.html}</section>`).join('\n')}
</body></html>`;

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

const tmp = path.join(here, '.example-exam.html');
fs.writeFileSync(tmp, html);
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--allow-file-access-from-files'] });
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  if (figures.size && !(await page.evaluate(() => [...document.images].every((im) => im.complete && im.naturalWidth > 0)))) throw new Error('오답 유도 그림을 불러오지 못했습니다.');
  const ok = await page.evaluate(() => document.fonts.check("400 13pt ExamSerif") && document.fonts.check("700 13pt ExamSerif"));
  if (!ok) throw new Error('예제 글꼴을 불러오지 못했습니다(scripts/fonts).');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
} finally {
  await browser.close();
  fs.rmSync(tmp, { force: true });
}
console.log(`wrote ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB, ${exam.questions.length} pages)`);
