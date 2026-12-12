// 답안 규칙 색 계산 단위 검증(초록↔자홍 등휘도 색 변조): 모든 원본 회색값 × 덮임 정도에서 A·B 선형광 평균이
// 어둡게 한 원본(toned)과 sRGB ±1 이내인지, 흰 바탕 위 함정 글자가 실제로 A·B에 색으로 찍히고 휘도는 유지되는지 확인한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { composeDecoy } from '../src/decoy-math.ts';
import { linAvg, lumaOf } from '../src/color-math.ts';

function grid() {
  // 픽셀 = (원본 회색 v, 덮임 c) 조합 전체, 색 원본도 일부
  const vals = [];
  for (let v = 0; v < 256; v += 3) for (let c = 0; c < 256; c += 5) vals.push([v, v, v, c]);
  for (const rgb of [[255, 0, 0], [0, 128, 255], [200, 220, 30]]) for (let c = 0; c < 256; c += 15) vals.push([...rgb, c]);
  const src = new Uint8ClampedArray(vals.length * 4);
  const cov = new Uint8Array(vals.length);
  vals.forEach(([r, g, b, c], i) => (src.set([r, g, b, 255], i * 4), (cov[i] = c)));
  return { src, cov };
}

for (const tone of [0.15, 0.2, 0.3, 0.4, 0.5])
  for (const amp of [...new Set([0.1, tone])])
    test(`tone=${tone} amp=${amp}: A·B 평균 = toned ±1`, () => {
      const { src, cov } = grid();
      const f = composeDecoy(src, cov, amp, tone);
      let worst = 0;
      for (let i = 0; i < src.length; i += 4) for (let ch = 0; ch < 3; ch++) worst = Math.max(worst, Math.abs(linAvg(f.a[i + ch], f.b[i + ch]) - f.toned[i + ch]));
      assert.ok(worst <= 1, `최대 오차 ${worst}`);
    });

test('검은 글자 획 위에서는 함정 글자가 사라지고 원본 그대로(0)', () => {
  const f = composeDecoy(new Uint8ClampedArray([0, 0, 0, 255]), new Uint8Array([255]), 0.5, 0.5);
  assert.deepEqual([...f.a.slice(0, 3), ...f.b.slice(0, 3)], [0, 0, 0, 0, 0, 0]);
});

test('흰 바탕 위 A·B 휘도가 바탕과 같고 색은 달라진다(진폭 0.5)', () => {
  const f = composeDecoy(new Uint8ClampedArray([255, 255, 255, 255]), new Uint8Array([255]), 0.5, 0.5);
  const Y = lumaOf(f.toned[0], f.toned[1], f.toned[2]);
  for (const F of [f.a, f.b]) assert.ok(Math.abs(lumaOf(F[0], F[1], F[2]) - Y) < 0.004, `${[...F.slice(0, 3)]}`);
  const diff = Math.max(...[0, 1, 2].map((c) => Math.abs(f.a[c] - f.b[c])));
  assert.ok(diff > 60, `A ${[...f.a.slice(0, 3)]} B ${[...f.b.slice(0, 3)]}`);
  assert.equal(f.toned[0], 188, '바탕 sRGB 188');
});
