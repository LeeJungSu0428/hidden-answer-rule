import { renderPage, pageSizes, type PdfDoc } from './pdf';
import { buildTrapLayer, closeTrap, DEFAULT_TRAP, type TrapLayer, type TrapOptions } from './trap';
import { detectQuestions, type Question, type QuestionScan } from './questions';
import { pickRuleNumbers } from './rule';

/** normal: 원본(회색 바탕) / trap: 답안 규칙(규칙 문항의 보기 위 한 줄, 초록↔자홍 색 글씨) */
export type Mode = 'normal' | 'trap';
export const MODE_NAMES: Record<Mode, string> = { normal: '일반', trap: '답안 규칙' };

export interface DocInfo {
  doc: PdfDoc;
  name: string;
  kind: 'example' | 'pdf';
  /** 원본 PDF 바이트(규칙 숨긴 PDF를 만들 때 씀) */
  bytes: Uint8Array;
}

/** 규칙 문항 뽑기 설정 */
export interface RulePick {
  percent: number;
  seed: number;
}

export const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

const CSS_PER_PT = 96 / 72; // PDF 포인트 → CSS 픽셀
const MAX_PIXELS = 12_000_000; // 페이지 한 장의 최대 렌더 픽셀 수(메모리 보호)
const PAD = 16;
const HZ_SAMPLE = 30; // 주사율 추정에 쓰는 갱신 횟수
export const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];

function blank(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

interface PageState {
  slot: HTMLDivElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  size: { w: number; h: number };
  renderKey: string | null;
  original: ImageBitmap | null;
  pixels: ImageData | null;
  trap: TrapLayer | null;
  trapKey: string | null;
  near: boolean;
  visible: boolean;
}

export interface RefreshInfo {
  hz: number;
}

/**
 * 시험 화면. 일반 모드는 회색 바탕 원본을, 답안 규칙 모드는 그로부터 만든 프레임 A·B를 갱신마다 바꿔 그린다.
 * 모드를 바꿔도 캔버스 크기·배치가 그대로라 페이지·배율·스크롤 위치가 유지된다.
 */
export class ExamViewer {
  info: DocInfo | null = null;
  mode: Mode = 'normal';
  trap: TrapOptions = { ...DEFAULT_TRAP };
  /** 이 문서에서 찾은 객관식 문항 */
  scan: QuestionScan = { questions: [], numbered: false };
  pick: RulePick = { percent: 30, seed: newSeed() };
  /** 규칙을 넣을 문항 번호 */
  ruleNos: number[] = [];
  zoomMode: 'fit' | number = 'fit';
  zoom = 1;
  currentPage = 1;
  onPageChange?: (cur: number, total: number) => void;
  onZoomChange?: (zoom: number, mode: 'fit' | number) => void;
  /** 주사율을 추정할 때마다 불린다(답안 규칙 모드 실행 중). */
  onRefresh?: (info: RefreshInfo) => void;

  private pages: PageState[] = [];
  private raf = 0;
  private frameIdx = 0;
  private active = false;
  private gen = 0;
  private dpr = window.devicePixelRatio || 1;
  private queue: Promise<void> = Promise.resolve();
  private nearObs: IntersectionObserver;
  private visObs: IntersectionObserver;
  private saved = { top: 0, left: 0 };
  private scrollRaf = 0;
  private lastT = 0;
  private sinceHz = 0;
  /** 최근 갱신 간격(ms). 중앙값으로 주사율을 잰다(시작 직후 긴 간격·가끔 밀린 프레임에 흔들리지 않게). */
  private dts: number[] = [];

  constructor(
    private scroller: HTMLElement,
    private container: HTMLElement,
  ) {
    this.nearObs = new IntersectionObserver((es) => this.onNear(es), { root: scroller, rootMargin: '150% 0px' });
    this.visObs = new IntersectionObserver((es) => this.onVisible(es), { root: scroller, rootMargin: '0px' });
    scroller.addEventListener('scroll', () => {
      if (!this.scrollRaf) this.scrollRaf = requestAnimationFrame(() => ((this.scrollRaf = 0), this.updateCurrentPage()));
    });
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => this.onResize(), 150);
    });
    document.addEventListener('visibilitychange', () => (this.lastT = 0));
  }

  get totalPages() {
    return this.pages.length;
  }

  async load(info: DocInfo) {
    this.stopLoop();
    this.clear();
    this.info = info;
    this.mode = 'normal';
    this.scan = await detectQuestions(info.doc);
    this.pick = { ...this.pick, seed: newSeed() };
    this.ruleNos = pickRuleNumbers(this.scan.questions.map((q) => q.no), this.pick.percent, this.pick.seed);
    const sizes = await pageSizes(info.doc);
    for (const size of sizes) {
      const slot = document.createElement('div');
      slot.className = 'page-slot';
      const canvas = document.createElement('canvas');
      canvas.className = 'page-canvas';
      canvas.width = canvas.height = 1;
      slot.appendChild(canvas);
      this.container.appendChild(slot);
      const ctx = canvas.getContext('2d', { alpha: false })!;
      blank(ctx); // alpha:false 캔버스의 초기값은 검정이므로 흰색으로 채운다
      this.pages.push({
        slot, canvas, ctx, size,
        renderKey: null, original: null, pixels: null, trap: null, trapKey: null, near: false, visible: false,
      });
    }
    this.zoomMode = 'fit';
    this.layout();
    this.scroller.scrollTo(0, 0);
    this.pages.forEach((p) => (this.nearObs.observe(p.slot), this.visObs.observe(p.slot)));
    this.updateCurrentPage();
  }

  /** 시험 화면이 보일 때/가려질 때. 가려지면 애니메이션을 멈추고 스크롤 위치를 저장한다. */
  activate() {
    this.active = true;
    this.scroller.scrollTo(this.saved.left, this.saved.top);
    // 가려진 동안 창 크기가 바뀌었으면 '폭 맞춤' 배율만 다시 맞춘다(보던 위치 기준)
    if (this.zoomMode === 'fit' && this.pages.length && Math.abs(this.fitZoom() - this.zoom) > 1e-3) this.setZoom('fit');
    if (this.mode !== 'normal') this.startLoop();
  }
  deactivate() {
    this.saved = { top: this.scroller.scrollTop, left: this.scroller.scrollLeft };
    this.active = false;
    this.stopLoop();
  }

  setMode(mode: Mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    if (mode === 'normal') {
      this.stopLoop();
      for (const p of this.pages) this.draw(p);
      return;
    }
    this.stopLoop();
    for (const p of this.pages) if (p.near) this.schedule(p);
    this.startLoop();
  }

  setTrap(patch: Partial<TrapOptions>) {
    this.trap = { ...this.trap, ...patch };
    this.refreshTraps();
  }

  /** 규칙 문항 다시 뽑기(비율·씨앗) */
  setPick(patch: Partial<RulePick>) {
    this.pick = { ...this.pick, ...patch };
    this.ruleNos = pickRuleNumbers(this.scan.questions.map((q) => q.no), this.pick.percent, this.pick.seed);
    this.refreshTraps();
  }

  /** 규칙을 넣을 문항 자리(전체 또는 한 쪽) */
  ruleQuestions(pageNo?: number): Question[] {
    return this.scan.questions.filter((q) => (pageNo === undefined || q.page === pageNo) && this.ruleNos.includes(q.no));
  }

  private refreshTraps() {
    for (const p of this.pages) if (p.near) this.schedule(p);
    for (const p of this.pages) this.draw(p);
  }

  /** 검증 스크립트용: 현재 상태와 1쪽 띠 정보. */
  debugState() {
    const p = this.pages[0];
    return {
      mode: this.mode,
      trapReady: !!p?.trap && p.trapKey === this.keys(p).tkey,
      trapReadyPages: this.pages.map((q) => !!q.trap && q.trapKey === this.keys(q).tkey),
      frameIdx: this.frameIdx,
    };
  }

  setZoom(z: 'fit' | number) {
    const anchor = this.anchor();
    this.zoomMode = z;
    this.layout();
    if (anchor) this.restoreAnchor(anchor);
    this.gen++;
    for (const p of this.pages) if (p.near) this.schedule(p);
  }

  zoomStep(dir: 1 | -1) {
    const z = this.zoom;
    const next = dir > 0 ? ZOOM_STEPS.find((s) => s > z + 1e-3) : [...ZOOM_STEPS].reverse().find((s) => s < z - 1e-3);
    if (next) this.setZoom(next);
  }

  goToPage(n: number) {
    const p = this.pages[Math.max(0, Math.min(this.pages.length - 1, n - 1))];
    if (p) this.scroller.scrollTo({ top: p.slot.offsetTop - PAD, left: this.scroller.scrollLeft });
  }

  // ---- 내부 ----

  private clear() {
    for (const p of this.pages) {
      this.nearObs.unobserve(p.slot);
      this.visObs.unobserve(p.slot);
      this.evict(p);
    }
    this.pages = [];
    this.container.innerHTML = '';
    void this.info?.doc.loadingTask.destroy();
    this.info = null;
    this.gen++;
  }

  private fitZoom() {
    const maxW = Math.max(...this.pages.map((p) => p.size.w), 1) * CSS_PER_PT;
    const avail = this.scroller.clientWidth - PAD * 2;
    return Math.max(0.3, Math.min(3, avail / maxW));
  }

  private layout() {
    this.zoom = this.zoomMode === 'fit' ? this.fitZoom() : this.zoomMode;
    for (const p of this.pages) {
      p.slot.style.width = `${Math.round(p.size.w * CSS_PER_PT * this.zoom)}px`;
      p.slot.style.height = `${Math.round(p.size.h * CSS_PER_PT * this.zoom)}px`;
    }
    this.onZoomChange?.(this.zoom, this.zoomMode);
  }

  private anchor() {
    const cy = this.scroller.scrollTop + this.scroller.clientHeight / 2;
    const p = this.pages.find((q) => q.slot.offsetTop + q.slot.offsetHeight >= cy) ?? this.pages[this.pages.length - 1];
    if (!p) return null;
    return { p, ry: (cy - p.slot.offsetTop) / p.slot.offsetHeight, rx: (this.scroller.scrollLeft + this.scroller.clientWidth / 2) / Math.max(1, this.container.scrollWidth) };
  }
  private restoreAnchor(a: { p: PageState; ry: number; rx: number }) {
    const top = a.p.slot.offsetTop + a.ry * a.p.slot.offsetHeight - this.scroller.clientHeight / 2;
    const left = a.rx * this.container.scrollWidth - this.scroller.clientWidth / 2;
    this.scroller.scrollTo(Math.max(0, left), Math.max(0, top));
  }

  private onResize() {
    const dpr = window.devicePixelRatio || 1;
    if (this.zoomMode === 'fit' || dpr !== this.dpr) {
      this.dpr = dpr;
      this.setZoom(this.zoomMode);
    }
  }

  private renderScale(p: PageState) {
    let s = this.zoom * CSS_PER_PT * this.dpr;
    const px = p.size.w * p.size.h * s * s;
    if (px > MAX_PIXELS) s *= Math.sqrt(MAX_PIXELS / px);
    return s;
  }

  private onNear(entries: IntersectionObserverEntry[]) {
    for (const e of entries) {
      const p = this.pages.find((q) => q.slot === e.target);
      if (!p) continue;
      p.near = e.isIntersecting;
      if (p.near) this.schedule(p);
      else this.evict(p);
    }
  }

  private onVisible(entries: IntersectionObserverEntry[]) {
    for (const e of entries) {
      const p = this.pages.find((q) => q.slot === e.target);
      if (p) p.visible = e.isIntersecting;
    }
  }

  private updateCurrentPage() {
    if (!this.pages.length) return;
    const cy = this.scroller.scrollTop + this.scroller.clientHeight / 2;
    let best = 0;
    let bestD = Infinity;
    this.pages.forEach((p, i) => {
      const top = p.slot.offsetTop;
      const bottom = top + p.slot.offsetHeight;
      const d = cy < top ? top - cy : cy > bottom ? cy - bottom : 0;
      if (d < bestD) (bestD = d), (best = i);
    });
    this.currentPage = best + 1;
    this.onPageChange?.(this.currentPage, this.pages.length);
  }

  /** 렌더링·프레임 생성을 한 번에 하나씩 처리한다(화면이 덜 끊기도록). */
  private schedule(p: PageState) {
    this.queue = this.queue.then(() => this.prepare(p)).catch((err) => console.error(err));
  }

  /** 페이지 준비물(렌더링, 규칙 프레임)의 현재 설정 기준 키. */
  private keys(p: PageState) {
    const key = this.renderScale(p).toFixed(5);
    const nos = this.ruleQuestions(this.pages.indexOf(p) + 1).map((q) => q.no);
    return { key, tkey: `${key}|${JSON.stringify(this.trap)}|${nos.join(',')}` };
  }

  private async prepare(p: PageState) {
    if (!p.near || !this.info) return;
    const gen = this.gen;
    const k = this.keys(p);
    if (p.renderKey === k.key && p.original && p.trapKey === k.tkey) return;
    const scale = this.renderScale(p);
    const trapOpt = { ...this.trap };

    let original = p.original;
    let pixels = p.pixels;
    let w = p.canvas.width;
    let h = p.canvas.height;
    const fresh = p.renderKey !== k.key || !original || !pixels;
    if (fresh) {
      const src = await renderPage(this.info.doc, this.pages.indexOf(p) + 1, scale);
      if (gen !== this.gen || !p.near) return;
      pixels = src.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, src.width, src.height);
      original = await createImageBitmap(src);
      w = src.width;
      h = src.height;
    }
    // 규칙 프레임은 일반 모드에서도 미리 만들어 두어 모드 전환이 즉시 되게 한다(일반 모드의 회색 바탕도 여기서 나옴).
    // 새 준비물은 모두 만든 뒤 한꺼번에 바꿔 넣는다(규칙 모드에서 원본이나 빈 화면이 끼지 않도록).
    let trap: TrapLayer | null = null;
    if (fresh || p.trapKey !== k.tkey) {
      trap = await buildTrapLayer(pixels!, trapOpt, this.ruleQuestions(this.pages.indexOf(p) + 1), scale);
    }

    const now = this.keys(p);
    if (gen !== this.gen || !p.near || now.tkey !== k.tkey) {
      // 그 사이 설정이 바뀌었다: 버리고, 바뀐 설정으로 다시 예약된 작업에 맡긴다.
      if (fresh) original!.close();
      if (trap) closeTrap(trap);
      return;
    }
    if (fresh) {
      p.original?.close();
      p.original = original;
      p.pixels = pixels;
      p.renderKey = k.key;
      p.canvas.width = w;
      p.canvas.height = h;
    }
    if (trap) {
      if (p.trap) closeTrap(p.trap);
      p.trap = trap;
      p.trapKey = k.tkey;
    }
    this.draw(p);
  }

  private evict(p: PageState) {
    p.original?.close();
    if (p.trap) closeTrap(p.trap);
    p.trap = null;
    p.trapKey = null;
    p.original = null;
    p.pixels = null;
    p.renderKey = null;
    if (p.canvas.width > 1) {
      p.canvas.width = p.canvas.height = 1;
      blank(p.ctx);
    }
  }

  private draw(p: PageState) {
    if (!p.original) return;
    const ready = (key: string | null) => key?.startsWith(p.renderKey + '|');
    const layer = p.trap && ready(p.trapKey) ? p.trap : null;
    if (this.mode !== 'normal') {
      // 답안 규칙: 프레임이 준비되면 페이지 전체를 A·B로 번갈아 그린다. 준비 전에는 원본을 보여주지 않는다.
      if (layer) p.ctx.drawImage(this.frameIdx % 2 ? layer.b : layer.a, 0, 0);
      else blank(p.ctx);
      return;
    }
    // 일반 모드: 답안 규칙 모드와 같은 회색 바탕을 써서 모드를 바꿔도 화면 평균이 같다.
    p.ctx.drawImage(layer ? layer.toned : p.original, 0, 0);
  }

  private startLoop() {
    if (this.raf || !this.active) return;
    this.lastT = 0;
    this.sinceHz = 0;
    this.dts = [];
    this.raf = requestAnimationFrame(this.tick);
  }

  private stopLoop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private tick = (t: number) => {
    this.raf = 0;
    if (this.mode === 'normal' || !this.active) return;
    this.frameIdx = (this.frameIdx + 1) % 2;
    for (const p of this.pages) if (p.visible) this.draw(p);
    if (this.lastT) {
      this.dts.push(t - this.lastT);
      if (this.dts.length > HZ_SAMPLE) this.dts.shift();
      if (++this.sinceHz >= HZ_SAMPLE) {
        this.sinceHz = 0;
        // 최근 갱신 간격의 중앙값으로 주사율을 추정한다. 2프레임 교대의 깜빡임 주파수는 그 절반.
        const sorted = [...this.dts].sort((a, b) => a - b);
        this.onRefresh?.({ hz: 1000 / sorted[sorted.length >> 1] });
      }
    }
    this.lastT = t;
    this.raf = requestAnimationFrame(this.tick);
  };
}

