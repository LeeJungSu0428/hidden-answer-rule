// 답안 규칙 모드의 색 계산(순수 함수, DOM 없음 — Node 단위 검증에서도 그대로 불러 쓴다).
//
// 페이지 원본의 선형광 값을 L이라 할 때, 먼저 페이지 전체를 T = L·(1 − tone)로 살짝 어둡게 한다(흰 종이 → 옅은 회색).
// 흰 배경에는 더 밝아질 여유가 없어서, 상보 프레임을 만들려면 이 여유가 필요하다. 검은 글자(0)는 그대로 0이다.
// 함정 글자 픽셀(덮임 정도 α)은
//   프레임 A: T + s·α·d·v,  프레임 B: T − s·α·d·v   (v = 초록↔자홍 등휘도 색 방향, s ≤ 1은 픽셀별 클리핑 방지 배율)
// 로 그린다. A·B의 선형광 평균은 T와 같으므로, 사람 눈(시간 평균)에는 어둡게 한 원본 그대로 보인다.
// 원본 글자 획 위(T≈0)에서는 s가 0이 되어 함정 글자가 획과 합쳐진다(겹친 부분만 사라짐).

import { toLin, toSrgb, toSrgbF } from './color-math.ts';

/** 등휘도 색 변조 방향: 초록↔자홍(선형광 R·G·B 변화 비율, 휘도 0.2126R+0.7152G+0.0722B 변화 = 0). 프레임 A는 +, B는 − 방향. */
const AXIS = [-1, (0.2126 + 0.0722) / 0.7152, -1] as const;
/** G를 마지막에 정해, 이미 반올림된 R·B의 휘도 변화를 G가 상쇄하게 한다(등휘도 유지). */
const ORDER = [0, 2, 1] as const;

const LIN = new Float64Array(256).map((_, i) => toLin(i));

/** 원본 sRGB → 어둡게 한 sRGB(일반 모드와 A·B 평균에 공통). */
export function toneLut(tone: number): Uint8Array {
  const k = 1 - tone;
  const out = new Uint8Array(256);
  for (let v = 0; v < 256; v++) out[v] = toSrgb(LIN[v] * k);
  return out;
}

/** a의 반올림 오차까지 메워 (lin(a)+lin(b))/2가 T에 가장 가까운 b. */
function complement(T: number, aS: number): number {
  const ideal = Math.round(toSrgbF(2 * T - LIN[aS]));
  let best = Infinity;
  let bS = ideal;
  for (let c = ideal - 1; c <= ideal + 1; c++) {
    if (c < 0 || c > 255) continue;
    const err = Math.abs((LIN[aS] + LIN[c]) / 2 - T);
    if (err < best) (best = err), (bS = c);
  }
  return bS;
}

export interface DecoyFrames {
  /** 어둡게 한 원본(일반 모드에서 쓰면 모드 간 평균 화면이 같다) */
  toned: Uint8ClampedArray;
  a: Uint8ClampedArray;
  b: Uint8ClampedArray;
}

/**
 * @param src 원본 RGBA
 * @param cov 함정 글자 덮임 정도(픽셀당 0..255)
 * @param amp 진폭(선형광). tone 이하여야 흰 배경에서 클리핑이 없다.
 * @param tone 페이지를 어둡게 하는 양(선형광).
 */
export function composeDecoy(src: Uint8ClampedArray, cov: Uint8Array, amp: number, tone: number): DecoyFrames {
  const lut = toneLut(tone);
  const k = 1 - tone;
  const toned = new Uint8ClampedArray(src.length);
  for (let i = 0; i < src.length; i += 4) {
    toned[i] = lut[src[i]];
    toned[i + 1] = lut[src[i + 1]];
    toned[i + 2] = lut[src[i + 2]];
    toned[i + 3] = 255;
  }
  const a = new Uint8ClampedArray(toned);
  const b = new Uint8ClampedArray(toned);
  const T = [0, 0, 0];
  const o = [0, 0, 0];
  for (let p = 0; p < cov.length; p++) {
    const c = cov[p];
    if (!c) continue;
    const i = p * 4;
    const d = (c / 255) * amp;
    let s = 1;
    for (let ch = 0; ch < 3; ch++) {
      T[ch] = LIN[src[i + ch]] * k;
      o[ch] = d * AXIS[ch];
      s = Math.min(s, Math.min(T[ch], 1 - T[ch]) / Math.abs(o[ch]));
    }
    if (s <= 0) continue;
    for (const ch of ORDER) {
      // 등휘도: G는 이미 반올림된 R·B의 휘도 변화를 상쇄하도록 정한다.
      const target = ch === 1 ? T[1] - (0.2126 * (LIN[a[i]] - T[0]) + 0.0722 * (LIN[a[i + 2]] - T[2])) / 0.7152 : T[ch] + s * o[ch];
      const aS = toSrgb(target);
      a[i + ch] = aS;
      b[i + ch] = complement(T[ch], aS);
    }
  }
  return { toned, a, b };
}
