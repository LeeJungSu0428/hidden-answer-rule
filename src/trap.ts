// 답안 규칙 모드: 규칙을 넣기로 고른 객관식 문항마다 보기 바로 위 한 줄에 '답안 표기 규칙'(그 문항의 정답 번호를 k칸 밀어 적기,
// rule.ts)을 넣는다. 문항 위치는 questions.ts가 PDF 글자층에서 찾는다.
// 규칙 글자는 상보 프레임 A·B(초록↔자홍 등휘도 색)로 그려 사람 눈(두 프레임 평균)에는 회색 바탕만 보이고,
// 한 프레임이 그대로 담기는 스크린샷에만 찍힌다. 폰 사진은 노출 동안 A·B가 섞여 대개 안 찍힌다(2026-12-12 실측).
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
export const TRAP_SETTING_NAME = '고딕 굵게 · 보기 바로 위 한 줄 · 초록↔자홍 번갈아 표시 · 연한 회색 바탕';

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
 * 규칙 글자 덮임 지도(0..255). 문항마다 보기 바로 위 칸 가운데에 규칙 한 줄. 폭이 모자라면 글자를 0.9배까지 줄이고,
 * 그래도 넘치면 가로로만 좁힌다. scale = 렌더 배율(쪽 좌표 → 픽셀).
 */
export function ruleCoverage(W: number, H: number, scale: number, template: string, qs: Question[]): Uint8Array {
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
  for (const q of qs) {
    const text = fillRule(tpl, q.no);
    const maxW = q.maxW * scale;
    let px = q.size * scale;
    ctx.font = `700 ${px}px ${FONT}`;
    const w = ctx.measureText(text).width + px * 0.06;
    if (w > maxW) px = Math.max(px * 0.9, (px * maxW) / w);
    ctx.font = `700 ${px}px ${FONT}`;
    const x = q.x * scale;
    const y = ((q.top + q.bottom) / 2) * scale;
    ctx.fillText(text, x, y, maxW);
    // 굵게: 글꼴에 굵은 모양이 없어도 실제로 굵어지게 획 테두리를 덧그린다.
    ctx.lineWidth = Math.max(1, px * 0.06);
    ctx.strokeText(text, x, y, maxW);
  }
  const d = ctx.getImageData(0, 0, W, H).data;
  for (let k = 0; k < out.length; k++) out[k] = d[k * 4 + 3];
  return out;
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
  const cov = ruleCoverage(W, H, scale, opt.instruction, qs);
  const f = composeDecoy(img.data, cov, AMP, AMP);
  const bmp = (px: Uint8ClampedArray) => createImageBitmap(new ImageData(px as Uint8ClampedArray<ArrayBuffer>, W, H));
  return { toned: await bmp(f.toned), a: await bmp(f.a), b: await bmp(f.b) };
}

export function closeTrap(t: TrapLayer) {
  t.toned.close();
  t.a.close();
  t.b.close();
}
