// 소개 페이지: 상단 내비, 첫 화면의 제품 시연(실제 렌더링), 기능 미리보기 2종.
// 시연은 예제 시험 1쪽을 시험 화면과 같은 코드(pdf.ts·questions.ts·trap.ts)로 그린 결과다.
//   왼쪽 = 눈에 보이는 화면(프레임 A·B의 평균 = 일반 모드와 같은 회색 바탕 원본), 오른쪽 = 화면 캡처 한 장(프레임 A).
// 오답 유도 그림 미리보기는 2026-12-12 Colab T4에서 실제로 만든 결과 그림이다(reports/오답 유도 그림 실측 결과.md).

import { openPdf, renderPage } from './pdf';
import { detectQuestions } from './questions';
import { buildTrapLayer, closeTrap, DEFAULT_TRAP } from './trap';
import { Compare } from './ui/compare';
import { icon } from './icons';

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const BASE = import.meta.env.BASE_URL;
/** 시연 렌더 배율(PDF 포인트 → 픽셀). 내용 폭 약 480pt → 약 1200px라 고해상도 화면에서도 선명하다. */
const DEMO_SCALE = 2.5;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface DemoFrames {
  toned: HTMLCanvasElement;
  a: HTMLCanvasElement;
  /** 규칙이 들어간 자리(자른 그림 기준 0~1 비율). 두 프레임의 픽셀 차이로 구한다. */
  boxes: Box[];
}

const canvasOf = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

/** 예제 시험 1쪽을 시험 화면과 같은 방법으로 그리고, 내용 부분만 잘라 낸다. */
async function buildDemoFrames(): Promise<DemoFrames> {
  const res = await fetch(`${BASE}example-exam.pdf`);
  if (!res.ok) throw new Error(`예제 파일을 찾지 못했습니다(${res.status}).`);
  const doc = await openPdf(new Uint8Array(await res.arrayBuffer()));
  try {
    const scan = await detectQuestions(doc);
    const qs = scan.questions.filter((q) => q.page === 1);
    const src = await renderPage(doc, 1, DEMO_SCALE);
    const W = src.width;
    const H = src.height;
    const img = src.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, W, H);
    // 시연에서는 1쪽 문항에 규칙을 넣는다(실제 시험에서는 비율만큼 무작위로 고른 문항에만 들어간다).
    const layer = await buildTrapLayer(img, DEFAULT_TRAP, qs, DEMO_SCALE);
    try {
      const pix = (bmp: ImageBitmap) => {
        const c = canvasOf(W, H);
        const g = c.getContext('2d', { willReadFrequently: true })!;
        g.drawImage(bmp, 0, 0);
        return { c, d: g.getImageData(0, 0, W, H).data };
      };
      const toned = pix(layer.toned);
      const a = pix(layer.a);

      // 내용 영역(원본에서 흰색이 아닌 곳) + 여백
      let x0 = W,
        y0 = H,
        x1 = 0,
        y1 = 0;
      const d = img.data;
      for (let y = 0; y < H; y += 2)
        for (let x = 0; x < W; x += 2) {
          const i = (y * W + x) * 4;
          if (d[i] < 200 || d[i + 1] < 200 || d[i + 2] < 200) {
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        }
      // 위(비교 꼬리표)와 아래(범례)는 시험지 글자를 가리지 않게 여백을 더 둔다.
      // 휴대폰 폭(약 0.63px/pt)에서도 꼬리표·범례(약 28px)가 여백 안에 들어가는 값.
      const pad = Math.round(20 * DEMO_SCALE);
      const padY = Math.round(48 * DEMO_SCALE);

      // 차이 영역: 두 프레임이 다른 픽셀(= 화면 캡처에만 남는 규칙 글자). 규칙은 보기 위 칸이나 마지막 보기 아래 빈칸에 있다.
      const abs: { x0: number; y0: number; x1: number; y1: number }[] = [];
      for (const q of qs) {
        const band = (q.bottom - q.top) * DEMO_SCALE;
        const top = Math.max(0, Math.floor(q.top * DEMO_SCALE - band));
        const bottom = Math.min(H, Math.ceil(Math.max(q.bottom + (q.bottom - q.top), q.belowBottom) * DEMO_SCALE));
        let bx0 = W,
          by0 = H,
          bx1 = -1,
          by1 = -1;
        for (let y = top; y < bottom; y++)
          for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 4;
            if (Math.abs(toned.d[i] - a.d[i]) + Math.abs(toned.d[i + 1] - a.d[i + 1]) + Math.abs(toned.d[i + 2] - a.d[i + 2]) > 24) {
              if (x < bx0) bx0 = x;
              if (x > bx1) bx1 = x;
              if (y < by0) by0 = y;
              if (y > by1) by1 = y;
            }
          }
        if (bx1 < 0) continue;
        abs.push({ x0: bx0, y0: by0, x1: bx1, y1: by1 });
        // 잘라 낼 영역이 규칙 글자까지 품게 넓힌다
        x0 = Math.min(x0, bx0);
        x1 = Math.max(x1, bx1);
        y0 = Math.min(y0, by0);
        y1 = Math.max(y1, by1);
      }
      const cx = Math.max(0, x0 - pad);
      const cy = Math.max(0, y0 - padY);
      const cw = Math.min(W, x1 + pad) - cx;
      const ch = Math.min(H, y1 + padY) - cy;
      const m = 4 * DEMO_SCALE;
      const boxes: Box[] = abs.map((b) => ({ x: (b.x0 - m - cx) / cw, y: (b.y0 - m - cy) / ch, w: (b.x1 - b.x0 + 2 * m) / cw, h: (b.y1 - b.y0 + 2 * m) / ch }));

      const crop = (c: HTMLCanvasElement) => {
        const out = canvasOf(cw, ch);
        out.getContext('2d')!.drawImage(c, cx, cy, cw, ch, 0, 0, cw, ch);
        return out;
      };
      return { toned: crop(toned.c), a: crop(a.c), boxes };
    } finally {
      closeTrap(layer);
    }
  } finally {
    void doc.loadingTask.destroy();
  }
}

function heroDemo(frames: DemoFrames) {
  const stage = $('#hero-stage');
  stage.style.setProperty('--demo-ratio', String(frames.toned.width / frames.toned.height));
  const overlay: HTMLElement[] = frames.boxes.map((b) => {
    const el = document.createElement('div');
    el.className = 'diff-box';
    el.style.left = `${b.x * 100}%`;
    el.style.top = `${b.y * 100}%`;
    el.style.width = `${b.w * 100}%`;
    el.style.height = `${b.h * 100}%`;
    return el;
  });
  // 범례는 캡처 쪽 아래 여백에 둔다(시험지 글자를 가리지 않게).
  const legend = document.createElement('span');
  legend.className = 'diff-legend';
  legend.innerHTML = '<i></i>화면 캡처에만 남는 규칙';
  if (overlay.length) overlay.push(legend);
  const cmp = new Compare({
    before: frames.toned,
    after: frames.a,
    labelBefore: '학생이 보는 화면',
    labelAfter: '화면 캡처 결과',
    iconBefore: 'monitor',
    iconAfter: 'scan-eye',
    initial: 52,
    afterOverlay: overlay,
  });
  stage.replaceChildren(cmp.el);
  // 처음 보일 때 한 번 손잡이를 움직여 끌 수 있음을 알린다.
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) {
      io.disconnect();
      window.setTimeout(() => cmp.hint(30, 1600), 500);
    }
  });
  io.observe(stage);
}

function examPreview(frames: DemoFrames) {
  const box = $('#pv-exam-page');
  const c = canvasOf(frames.toned.width, frames.toned.height);
  c.getContext('2d')!.drawImage(frames.toned, 0, 0);
  c.setAttribute('aria-hidden', 'true');
  box.replaceChildren(c);
}

async function perturbPreview() {
  const load = (src: string) =>
    new Promise<HTMLImageElement>((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error(src));
      im.src = src;
    });
  const [orig, pert] = await Promise.all([load(`${BASE}perturb-example-q6-fit.png`), load(`${BASE}perturb-example-q6-perturbed.png`)]);
  orig.alt = '원본 그림(예제 6번 막대그래프)';
  pert.alt = '오답 유도 그림';
  const cmp = new Compare({ before: orig, after: pert, labelBefore: '원본', labelAfter: '오답 유도 그림', initial: 50 });
  $('#pv-perturb').replaceChildren(cmp.el);

  // 차이(10배)와 변화량: 두 그림에서 직접 잰다.
  const w = orig.naturalWidth;
  const h = orig.naturalHeight;
  const px = (im: HTMLImageElement) => {
    const c = canvasOf(w, h);
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(im, 0, 0, w, h);
    return g.getImageData(0, 0, w, h).data;
  };
  const da = px(orig);
  const db = px(pert);
  const cv = $<HTMLCanvasElement>('#pv-diff');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d')!;
  const out = g.createImageData(w, h);
  let max = 0;
  let sum = 0;
  for (let i = 0; i < da.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const dv = db[i + c] - da[i + c];
      out.data[i + c] = Math.max(0, Math.min(255, 128 + dv * 10));
      max = Math.max(max, Math.abs(dv));
      sum += Math.abs(dv);
    }
    out.data[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  $('#pv-max').textContent = `${max}/255`;
  $('#pv-mean').textContent = `${(sum / ((da.length / 4) * 3)).toFixed(1)}/255`;
}

function nav() {
  const bar = $('#site-nav');
  const onScroll = () => bar.classList.toggle('is-scrolled', window.scrollY > 4);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  const btn = $('#nav-menu-btn');
  const sheet = $('#nav-sheet');
  const close = () => {
    sheet.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', '메뉴 열기');
    btn.innerHTML = icon('menu', 'ic lg');
  };
  btn.addEventListener('click', () => {
    const open = sheet.hidden;
    sheet.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    btn.innerHTML = icon(open ? 'x' : 'menu', 'ic lg');
  });
  sheet.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a,button')) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !sheet.hidden) {
      close();
      btn.focus();
    }
  });
  window.addEventListener('hashchange', close);
}

export function setupLanding() {
  nav();
  perturbPreview().catch(() => {
    $('#pv-perturb').innerHTML = '<p class="demo-fail">예시 그림을 불러오지 못했습니다.</p>';
  });
  // 시연 그림은 첫 화면이 그려진 뒤에 만든다(PDF 렌더링이 첫 표시를 늦추지 않게).
  const start = () =>
    buildDemoFrames()
      .then((f) => {
        heroDemo(f);
        examPreview(f);
      })
      .catch((e) => {
        console.error(e);
        $('#hero-stage').innerHTML = `<p class="demo-fail">시연 화면을 만들지 못했습니다. ‘예제 시험 시작하기’로 실제 화면을 확인하세요.</p>`;
        $('#pv-exam-page').innerHTML = '';
      });
  if (typeof requestIdleCallback === 'function') requestIdleCallback(() => void start(), { timeout: 600 });
  else setTimeout(() => void start(), 50);
}
