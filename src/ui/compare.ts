// 비교 슬라이더: 두 화면을 겹쳐 놓고 손잡이 왼쪽은 before, 오른쪽은 after를 보여 준다.
// 끌기·누르기·키보드(←→, Home/End)로 움직이고, 손잡이는 role="slider"라 화면 읽기 프로그램도 값을 읽는다.

import { icon } from '../icons';

export interface CompareOptions {
  before: HTMLElement;
  after: HTMLElement;
  labelBefore: string;
  labelAfter: string;
  iconBefore?: string;
  iconAfter?: string;
  /** 처음 위치(0~100) */
  initial?: number;
  /** 슬라이더의 접근성 이름 */
  name?: string;
  /** after 쪽(잘리는 층) 안에 함께 넣을 요소(차이 표시 등) */
  afterOverlay?: HTMLElement[];
}

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Compare {
  readonly el: HTMLDivElement;
  private handle: HTMLDivElement;
  private tagL: HTMLElement;
  private tagR: HTMLElement;
  private pos: number;
  private anim = 0;
  /** 위치가 바뀔 때(0~100) */
  onChange?: (pos: number) => void;

  constructor(opt: CompareOptions) {
    this.pos = opt.initial ?? 50;
    const el = document.createElement('div');
    el.className = 'compare';
    const before = document.createElement('div');
    before.className = 'compare-layer compare-before';
    before.append(opt.before);
    const after = document.createElement('div');
    after.className = 'compare-layer compare-after';
    after.append(opt.after, ...(opt.afterOverlay ?? []));
    const tag = (cls: string, text: string, ic?: string) => {
      const t = document.createElement('span');
      t.className = `compare-tag ${cls}`;
      t.innerHTML = ic ? icon(ic) : '';
      t.append(text);
      return t;
    };
    this.tagL = tag('left', opt.labelBefore, opt.iconBefore);
    this.tagR = tag('right', opt.labelAfter, opt.iconAfter);
    const handle = document.createElement('div');
    handle.className = 'compare-handle';
    handle.tabIndex = 0;
    handle.setAttribute('role', 'slider');
    handle.setAttribute('aria-label', opt.name ?? `${opt.labelBefore}와 ${opt.labelAfter} 비교 위치`);
    handle.setAttribute('aria-valuemin', '0');
    handle.setAttribute('aria-valuemax', '100');
    handle.innerHTML = `<span class="compare-knob">${icon('chevrons-lr')}</span>`;
    el.append(before, after, this.tagL, this.tagR, handle);
    this.el = el;
    this.handle = handle;

    const fromEvent = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return ((e.clientX - r.left) / Math.max(1, r.width)) * 100;
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.stopAnim();
      el.setPointerCapture(e.pointerId);
      el.classList.add('is-dragging');
      this.set(fromEvent(e));
      handle.focus({ preventScroll: true });
    });
    el.addEventListener('pointermove', (e) => {
      if (el.hasPointerCapture(e.pointerId)) this.set(fromEvent(e));
    });
    const end = (e: PointerEvent) => {
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      el.classList.remove('is-dragging');
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    handle.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 10 : 2;
      const next =
        e.key === 'ArrowLeft' || e.key === 'ArrowDown'
          ? this.pos - step
          : e.key === 'ArrowRight' || e.key === 'ArrowUp'
            ? this.pos + step
            : e.key === 'Home'
              ? 0
              : e.key === 'End'
                ? 100
                : null;
      if (next === null) return;
      e.preventDefault();
      this.stopAnim();
      this.set(next);
    });
    this.set(this.pos);
  }

  set(p: number) {
    this.pos = Math.max(0, Math.min(100, p));
    this.el.style.setProperty('--pos', `${this.pos}%`);
    this.handle.setAttribute('aria-valuenow', String(Math.round(this.pos)));
    this.handle.setAttribute('aria-valuetext', `${Math.round(this.pos)}%`);
    // 손잡이가 꼬리표를 덮으면 꼬리표를 감춘다.
    this.tagL.style.opacity = this.pos < 22 ? '0' : '1';
    this.tagR.style.opacity = this.pos > 78 ? '0' : '1';
    this.onChange?.(this.pos);
  }

  /** 처음 한 번 손잡이를 살짝 움직여 끌 수 있다는 것을 보여 준다(동작 줄이기면 생략). */
  hint(to = 34, ms = 1400) {
    if (reduceMotion()) return;
    const from = this.pos;
    const t0 = performance.now();
    const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      // from → to → from
      const s = k < 0.5 ? ease(k * 2) : ease((1 - k) * 2);
      this.set(from + (to - from) * s);
      this.anim = k < 1 ? requestAnimationFrame(tick) : 0;
    };
    this.anim = requestAnimationFrame(tick);
  }

  private stopAnim() {
    if (this.anim) cancelAnimationFrame(this.anim);
    this.anim = 0;
  }
}
