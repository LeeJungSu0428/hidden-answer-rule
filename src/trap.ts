// 답안 규칙 모드: 규칙을 넣기로 고른 객관식 문항마다 보기 바로 위(칸이 좁으면 마지막 보기 아래 빈칸)에 '답안 표기 규칙'(그 문항의 정답 번호를 k칸 밀어 적기,
// rule.ts)을 넣는다. 문항 위치는 questions.ts가 PDF 글자층에서 찾는다.
// 규칙 글자는 상보 프레임 A·B(초록↔자홍 등휘도 색)로 그려 사람 눈(두 프레임 평균)에는 회색 바탕만 보이고,
// 한 프레임이 그대로 담기는 스크린샷에 또렷하게 찍힌다. 폰·안경 카메라 사진은 노출 동안 A·B가 섞여 찍혀 캡처보다 인식률이 낮다.
// 규칙을 줄 사이마다 반복해 원문과 겹치게 넣었더니 AI가 덧씌운 낙서처럼 보고 무시했다(같은 날 실측) → 문항마다 한 줄만.
// 목적은 차단이 아니라 탐지: 시험 뒤 기록 파일의 규칙 문항에서 밀린 답을 교수자가 확인한다.

import { composeDecoy } from './decoy-math';
import { fillRule, ruleTemplate } from './rule';
import type { Question } from './questions';
import answerData from './traps.json';

export interface TrapOptions {
  /** 규칙 문장 틀({번호} 자리에 문항 번호) */
  instruction: string;
}

/** 고정 설정: 고딕 굵게, 보기 글자 크기(칸에 맞춰 0.7~1.1배), 등휘도 색 변조 초록↔자홍, 진폭 0.5. */
const FONT = "'Malgun Gothic', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";
/** 진폭(선형광). 페이지 바탕도 이만큼 어둡게 한다(sRGB 188). */
const AMP = 0.5;
// 기술 값: 초록↔자홍 등휘도 색 변조, 진폭 0.5, 바탕 sRGB 188
export const TRAP_SETTING_NAME = '고딕 굵게 · 보기 글자 크기 · 보기 위나 아래 빈칸 · 초록↔자홍 번갈아 표시 · 연한 회색 바탕';

/** 기본 규칙: 그 문항의 정답 번호를 한 칸 밀어 적기. AI는 이런 답 적기 지시를 따랐다(2026-12-12 실측). */
export const DEFAULT_TRAP: TrapOptions = {
  instruction: ruleTemplate(1),
};

/** 원래 정답(설정 창 표시용, traps.json). 예제 시험만 있다. */
export function originalAnswer(kind: 'example' | 'pdf', name: string, no: number): string | null {
  const all = answerData as unknown as Record<string, Record<string, string> | string>;
  const set = all[kind === 'example' ? 'example' : name];
  return set && typeof set === 'object' ? (set[String(no)] ?? null) : null;
}

/**
 * 규칙 글자 덮임 지도(0..255). 보기 위 칸에 보기 글자만 한 크기로 한 줄이 들어가면 거기에, 아니면 보기 글자 크기로 줄을 나눠
 * 마지막 보기 아래 빈칸(page가 있으면 실제로 빈 높이까지)에 쓴다. 둘 다 안 되면 보기 위 칸에 한 줄(0.9배까지 줄이고 가로로 좁힘).
 * scale = 렌더 배율(쪽 좌표 → 픽셀).
 */
export function ruleCoverage(W: number, H: number, scale: number, template: string, qs: Question[], page?: ImageData): Uint8Array {
  const out = new Uint8Array(W * H);
  const tpl = template.trim();
  if (!qs.length || !tpl) return out;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#000';
  ctx.strokeStyle = '#000';
  ctx.lineJoin = 'round';
  ctx.textBaseline = 'middle';
  const draw = (line: string, x: number, y: number, px: number, maxW: number) => {
    ctx.font = `700 ${px}px ${FONT}`;
    ctx.fillText(line, x, y, maxW);
    // 굵게: 글꼴에 굵은 모양이 없어도 실제로 굵어지게 획 테두리를 덧그린다.
    ctx.lineWidth = Math.max(1, px * 0.06);
    ctx.strokeText(line, x, y, maxW);
  };
  for (const q of qs) {
    const text = fillRule(tpl, q.no);
    const maxW = q.maxW * scale;
    const x = q.x * scale;
    const width = (px: number) => ((ctx.font = `700 ${px}px ${FONT}`), ctx.measureText(text).width + px * 0.06);
    // 1) 보기 위 칸에 보기 글자만 한 크기로 한 줄이 들어가면 그대로(예제 시험처럼 칸이 넉넉할 때)
    const px0 = q.size * scale;
    if (px0 >= q.lineH * 0.9 * scale && width(px0) <= maxW) {
      draw(text, x, ((q.top + q.bottom) / 2) * scale, px0, maxW);
      continue;
    }
    // 2) 칸이 좁아 작아지거나 가로로 눌릴 때: 줄을 나눠 마지막 보기 아래 빈칸에 쓴다(2단 수능 등).
    //    글자는 보기 크기부터 0.72배까지 줄여 보며, 빈칸에 들어가는 가장 큰 크기를 쓴다(가로로 누르지 않음).
    const y0 = q.belowTop * scale;
    const room = Math.min((q.belowBottom - q.belowTop) * scale, page ? blankHeight(page, x, y0, maxW) : Infinity);
    let placed = false;
    for (const k of [1, 0.92, 0.85, 0.78, 0.72]) {
      const px = q.lineH * k * scale;
      const lines = wrapText(ctx, text, maxW, `700 ${px}px ${FONT}`);
      const lineGap = px * 1.22;
      if (room < lines.length * lineGap) continue;
      lines.forEach((line, i) => draw(line, x, y0 + lineGap * (i + 0.5), px, maxW));
      placed = true;
      break;
    }
    if (placed) continue;
    // 3) 빈칸도 없으면 예전처럼 보기 위 칸에 한 줄(0.9배까지 줄이고, 그래도 넘치면 가로로 좁힘)
    let px = px0;
    const w = width(px);
    if (w > maxW) px = Math.max(px * 0.9, (px * maxW) / w);
    draw(text, x, ((q.top + q.bottom) / 2) * scale, px, maxW);
  }
  const d = ctx.getImageData(0, 0, W, H).data;
  for (let k = 0; k < out.length; k++) out[k] = d[k * 4 + 3];
  return out;
}

/**
 * 실제로 그린 쪽 그림에서 (x, y0)부터 폭 w 안이 빈(흰) 채로 이어지는 높이(px). 빈칸은 PDF 글자 위치로만 찾으므로,
 * 그 자리에 그림·표·선이 있으면 여기서 걸러 규칙 글자가 겹치지 않게 한다.
 */
function blankHeight(img: ImageData, x: number, y0: number, w: number): number {
  const { width: W, height: H, data } = img;
  const xa = Math.max(0, Math.floor(x)),
    xb = Math.min(W, Math.ceil(x + w));
  for (let y = Math.max(0, Math.floor(y0)); y < H; y++)
    for (let xx = xa; xx < xb; xx += 2) {
      const i = (y * W + xx) * 4;
      if (Math.min(data[i], data[i + 1], data[i + 2]) < 230) return y - y0;
    }
  return H - y0;
}

/** 띄어쓰기 단위로 폭 maxW에 맞춰 줄을 나눈다(한 낱말이 폭보다 길면 그 줄만 넘침 → fillText가 가로로 좁힘). */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number, font: string): string[] {
  ctx.font = font;
  const lines: string[] = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const t = cur ? `${cur} ${word}` : word;
    if (!cur || ctx.measureText(t).width <= maxW) cur = t;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export interface TrapLayer {
  /** 바탕만 어둡게 한 원본(일반 모드 화면, A·B 평균과 같음) */
  toned: ImageBitmap;
  a: ImageBitmap;
  b: ImageBitmap;
}

/** 규칙 프레임 A·B와 바탕만 어둡게 한 원본(규칙 문항이 없는 쪽은 바탕만 회색, A=B). */
export async function buildTrapLayer(img: ImageData, opt: TrapOptions, qs: Question[], scale: number): Promise<TrapLayer> {
  const { width: W, height: H } = img;
  const cov = ruleCoverage(W, H, scale, opt.instruction, qs, img);
  const f = composeDecoy(img.data, cov, AMP, AMP);
  const bmp = (px: Uint8ClampedArray) => createImageBitmap(new ImageData(px as Uint8ClampedArray<ArrayBuffer>, W, H));
  return { toned: await bmp(f.toned), a: await bmp(f.a), b: await bmp(f.b) };
}

export function closeTrap(t: TrapLayer) {
  t.toned.close();
  t.a.close();
  t.b.close();
}
