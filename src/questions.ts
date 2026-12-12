// 객관식 문항 찾기(PDF 글자층). 보기 ①(U+2460)이 있는 곳을 한 문항의 보기 시작으로 보고, 그 바로 위 칸과 마지막 보기 아래 빈칸을 규칙 자리 후보로 잡는다.
// 문항 번호는 같은 단(column)에서 ① 위쪽 가장 가까운 '숫자.'(예: "12.")로 읽는다. 하나라도 못 읽으면 전부 읽는 순서대로 번호를 매긴다.
// 위치는 텍스트 층 기준이라 그림(벡터)은 모른다: 규칙은 보기에 붙여 쓰고, 아래 빈칸은 trap.ts가 실제 그림 픽셀로 비었는지 다시 확인한다.
// 수식이 그림 글꼴(PUA)이어도 ①~⑤가 진짜 글자면 찾는다(2026 수능 수학 PDF 확인). 보기 기호까지 그림이면 못 찾는다.

import type { PdfDoc } from './pdf';

export interface Question {
  /** 쪽 번호(1부터) */
  page: number;
  /** 문항 번호 */
  no: number;
  /** 규칙 줄 자리: 쪽 좌표(배율 1, PDF 포인트, 왼쪽 위 원점) */
  x: number;
  maxW: number;
  top: number;
  bottom: number;
  /** 규칙 글자 크기(pt) */
  size: number;
  /** 보기 글자 높이(pt). 규칙 글자를 보기만큼 크게 쓸 때의 기준 */
  lineH: number;
  /** 마지막 보기 줄 아래 빈칸(쪽 좌표). 보기 위 칸이 좁아 규칙이 작아질 때 여기에 크게 쓴다. 빈칸이 없으면 top=bottom */
  belowTop: number;
  belowBottom: number;
  /** PDF 사용자 좌표(왼쪽 아래 원점)의 규칙 글자 기준선 시작점 */
  pdfX: number;
  pdfY: number;
  /** PDF 사용자 좌표의 보기 ① 기준선 시작점(규칙 PDF에서 규칙 글자를 이 줄 바로 앞 순서에 끼워 넣을 때 씀) */
  anchorX: number;
  anchorY: number;
}

export interface QuestionScan {
  questions: Question[];
  /** 문항 번호를 PDF에서 모두 읽었는지(false면 읽는 순서대로 매긴 번호) */
  numbered: boolean;
}

const NUM = /^\s*(\d{1,2})\s*\.(?!\d)/;
const FIRST = '①'; // ①
const RULE_TEXT = /답안 표기 규칙|①→|출력 형식은/; // 뒤쪽: 예제 시험 1쪽 흰 글씨 답안 작성 안내

interface Item {
  s: string;
  x: number;
  y: number; // 기준선(왼쪽 위 원점)
  w: number;
  h: number;
}

export async function detectQuestions(doc: PdfDoc): Promise<QuestionScan> {
  const found: (Question & { num: number | null; col: number })[] = [];
  for (let pn = 1; pn <= doc.numPages; pn++) {
    const page = await doc.getPage(pn);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    const items: Item[] = [];
    for (const it of tc.items) {
      if (!('str' in it) || !it.str.trim()) continue;
      if (RULE_TEXT.test(it.str)) continue; // 이 앱이 숨겨 넣은 규칙 문장(안의 ①→②)을 보기로 착각하지 않게
      const [, , c, d, e, f] = it.transform as number[];
      const [x, y] = vp.convertToViewportPoint(e, f) as [number, number];
      items.push({ s: it.str, x, y, w: it.width, h: Math.hypot(c, d) || it.height || 10 });
    }
    const firsts = items.filter((it) => it.s.includes(FIRST));
    if (!firsts.length) continue;
    const W = vp.width;
    // 오른쪽 절반에서 시작하는 보기나 문항 번호가 있으면 2단 편집으로 본다.
    const twoCol = items.some((it) => it.x > W * 0.5 && (it.s.includes(FIRST) || NUM.test(it.s)));
    const colOf = (x: number) => (twoCol && x >= W / 2 ? 1 : 0);
    for (const it of firsts) {
      const idx = [...it.s].indexOf(FIRST);
      const x1 = it.x + (it.w * idx) / Math.max(1, [...it.s].length);
      const y1 = it.y;
      const h = it.h;
      const col = colOf(x1);
      const inCol = items.filter((o) => colOf(o.x) === col);
      // 단의 글자 오른쪽 끝(왼쪽 단에서 가운데를 넘는 머리글 등은 뺀다)
      const colRight = twoCol && col === 0 ? W / 2 : W;
      // 이 문항 근처 줄만 본다(쪽 아래 저작권 문구처럼 단보다 넓은 줄 때문에 규칙 줄이 여백까지 넓어지지 않게)
      const ends = inCol.filter((o) => Math.abs(o.y - y1) < 30 * h).map((o) => o.x + o.w).filter((r) => r <= colRight);
      const right = ends.length ? Math.max(...ends) : colRight - 20;
      // 바로 위 글자 줄들(보기 줄 제외): 그 아래 끝과 왼쪽 끝
      const above = inCol.filter((o) => o.y < y1 - 0.9 * h);
      const near = above.filter((o) => o.y > y1 - 5 * h);
      const prevBottom = above.length ? Math.max(...above.map((o) => o.y + 0.25 * o.h)) : y1 - 3 * h;
      const x0 = Math.min(x1, ...near.map((o) => o.x));
      const bottom = y1 - 0.9 * h;
      let top = Math.max(prevBottom, bottom - 1.6 * h);
      if (bottom - top < 0.6 * h) top = bottom - 0.6 * h; // 칸이 좁으면 조금 겹쳐도 보기 바로 위에
      const size = Math.min(h * 1.1, Math.max(h * 0.7, (bottom - top) * 0.9));
      const [pdfX, pdfY] = vp.convertToPdfPoint(x0, (top + bottom) / 2 + size * 0.35) as [number, number];
      const [anchorX, anchorY] = vp.convertToPdfPoint(x1, y1) as [number, number];
      // 문항 번호: 같은 단에서 ① 위쪽 가장 가까운 '숫자.'. 그 사이에 다른 ①이 있으면 앞 문항 번호이므로 버린다.
      const nums = inCol.filter((o) => o.y < y1 && NUM.test(o.s)).sort((a, b) => b.y - a.y);
      let num: number | null = null;
      if (nums.length) {
        const n = nums[0];
        const between = firsts.some((o) => o !== it && colOf(o.x) === col && o.y > n.y && o.y < y1 - 0.5 * h);
        if (!between) num = Number(NUM.exec(n.s)![1]);
      }
      // 보기 묶음의 마지막 줄: ① 줄부터 줄 간격이 보통(1.9h 이하)인 줄을 이어 따라간다(다음 문항 번호 앞까지).
      const nextNumY = Math.min(Infinity, ...inCol.filter((o) => o.y > y1 + 0.5 * h && NUM.test(o.s)).map((o) => o.y));
      const lineYs = [...new Set(inCol.filter((o) => o.y >= y1 - 0.2 * h && o.y < nextNumY - 0.5 * h).map((o) => Math.round(o.y)))].sort((a, b) => a - b);
      let lastY = y1;
      for (const ly of lineYs) if (ly > lastY && ly - lastY <= 1.9 * h) lastY = ly;
      // 그 아래 빈칸: 규칙 줄 폭(x0~right)과 겹치는 다음 글자(다음 문항·쪽 번호·저작권 줄 등) 위까지
      const xr = Math.max(x0 + h * 4, right);
      const below = items.filter((o) => o.y > lastY + 0.5 * h && o.x < xr && o.x + o.w > x0).map((o) => o.y - 0.9 * o.h);
      const belowTop = lastY + 0.45 * h;
      const belowBottom = Math.max(belowTop, Math.min(vp.height * 0.95, ...below) - 0.2 * h);
      found.push({ page: pn, no: 0, num, col, x: x0, maxW: Math.max(h * 4, right - x0), top, bottom, size, lineH: h, belowTop, belowBottom, pdfX, pdfY, anchorX, anchorY });
    }
  }
  found.sort((a, b) => a.page - b.page || a.col - b.col || a.bottom - b.bottom);
  const numbered = found.length > 0 && found.every((q) => q.num !== null);
  const questions = found.map(({ num, col: _col, ...q }, i) => ({ ...q, no: numbered ? num! : i + 1 }));
  return { questions, numbered };
}
