// 색 계산 공통(순수 함수, DOM 없음 — Node 단위 검증에서도 그대로 불러 쓴다).

/** 이 주사율 미만이면 화면에 ‘120Hz 이상 모니터 권장’ 경고를 띄운다(2프레임 교대 → 주사율 절반의 깜빡임). */
export const WARN_BELOW_HZ = 100;

export const toLin = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
/** 선형광 → sRGB(0..255, 반올림하지 않은 실수). */
export const toSrgbF = (l: number) => {
  const x = Math.max(0, Math.min(1, l));
  return 255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
};
export const toSrgb = (l: number) => Math.max(0, Math.min(255, Math.round(toSrgbF(l))));

/** 두 sRGB 값의 선형광 평균을 sRGB로(반올림). 검증용. */
export const linAvg = (x: number, y: number) => toSrgb((toLin(x) + toLin(y)) / 2);
/** 휘도(선형광, 0..1). 검증용. */
export const lumaOf = (r: number, g: number, b: number) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
