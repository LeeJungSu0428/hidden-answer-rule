// 시험 화면 준비: PDF를 끌어 놓거나 골라 열고, 쪽 미리보기와 객관식 문항 감지 결과를 보여 준 뒤 시험 화면을 시작한다.
// 파일은 이 브라우저 안에서만 읽는다. 연 문서는 '시작'을 누르면 시험 화면(viewer)에 그대로 넘긴다.

import { openPdf, renderPage, pageSizes } from './pdf';
import { detectQuestions } from './questions';
import type { DocInfo } from './viewer';
import { bindDropzone, formatBytes } from './ui/dropzone';
import { icon } from './icons';

interface Prepared {
  info: DocInfo;
  sizes: { w: number; h: number }[];
}

const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
const MAX_THUMBS = 24;

export class SetupPanel {
  private prepared: Prepared | null = null;
  private token = 0;
  private selected = 1;
  private q = <T extends HTMLElement = HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!;

  constructor(
    private root: HTMLElement,
    private onStart: (info: DocInfo) => void,
  ) {
    bindDropzone(this.q('#pdf-drop'), { input: this.q<HTMLInputElement>('#setup-input'), onFile: (f) => void this.acceptFile(f) });
    this.q('#pdf-remove').addEventListener('click', () => this.reset());
    this.q('#pdf-start').addEventListener('click', () => {
      const p = this.prepared;
      if (!p) return;
      this.prepared = null; // 문서는 이제 시험 화면이 가진다(여기서 닫지 않음)
      this.onStart(p.info);
      this.reset();
    });
  }

  /** 파일 받기(끌어 놓기·선택·첫 화면의 'PDF 불러오기') */
  async acceptFile(file: File) {
    const t = ++this.token;
    this.discard();
    const row = this.q('#pdf-file');
    const err = this.q('#pdf-error');
    err.hidden = true;
    row.hidden = false;
    row.classList.remove('is-error');
    this.q('#pdf-drop').hidden = true;
    this.q('#pdf-preview-card').hidden = true;
    this.q('#pdf-file-name').textContent = file.name;
    this.q('#pdf-file-size').textContent = formatBytes(file.size);
    this.q('#pdf-file-icon').innerHTML = icon('file-text', 'ic lg');

    const step = (p: number, text: string) => {
      if (t !== this.token) throw new Error('취소됨');
      this.q('#pdf-progress').hidden = false;
      this.q('#pdf-progress').style.setProperty('--p', `${p}%`);
      this.q('#pdf-file-status').innerHTML = `${icon('loader', 'ic spin')}${text}`;
    };
    try {
      if (!isPdf(file)) throw new Error('PDF 파일만 열 수 있습니다.');
      step(12, '파일 읽는 중…');
      const bytes = new Uint8Array(await file.arrayBuffer());
      step(38, 'PDF 여는 중…');
      const doc = await openPdf(bytes);
      if (t !== this.token) return void doc.loadingTask.destroy();
      const info: DocInfo = { doc, name: file.name, kind: 'pdf', bytes };
      step(62, '객관식 문항 찾는 중…');
      const scan = await detectQuestions(doc);
      const sizes = await pageSizes(doc);
      if (t !== this.token) return void doc.loadingTask.destroy();
      this.prepared = { info, sizes };
      step(84, '미리보기 만드는 중…');
      await this.renderPreview(scan.questions.map((q) => q.no), scan.numbered);
      if (t !== this.token) return;
      this.q('#pdf-progress').style.setProperty('--p', '100%');
      this.q('#pdf-progress').hidden = true;
      this.q('#pdf-file-status').innerHTML = `<span class="ok">${icon('circle-check')}준비됨</span> · ${sizes.length}쪽`;
      this.q<HTMLButtonElement>('#pdf-start').disabled = false;
    } catch (e) {
      if (t !== this.token) return;
      this.discard();
      row.classList.add('is-error');
      this.q('#pdf-progress').hidden = true;
      this.q('#pdf-file-icon').innerHTML = icon('circle-alert', 'ic lg');
      this.q('#pdf-file-status').innerHTML = `<span class="error">${icon('circle-alert')}열지 못함</span>`;
      this.q('#pdf-preview-card').hidden = true;
      err.innerHTML = `${icon('circle-alert')}<span></span>`;
      err.querySelector('span')!.textContent = `${(e as Error).message} 글자를 선택할 수 있는 PDF인지, 암호가 걸려 있지 않은지 확인하세요.`;
      err.hidden = false;
      this.q('#pdf-drop').hidden = false;
    }
  }

  private async renderPreview(nos: number[], numbered: boolean) {
    const p = this.prepared!;
    const card = this.q('#pdf-preview-card');
    card.hidden = false;
    const uniq = new Set(nos).size;
    const mm = (pt: number) => Math.round((pt * 25.4) / 72);
    const s0 = p.sizes[0];
    this.q('#pdf-preview-meta').textContent = `${p.sizes.length}쪽 · ${mm(s0.w)}×${mm(s0.h)}mm`;
    const det = this.q('#pdf-detect');
    det.className = 'card-desc';
    if (uniq) {
      det.innerHTML = `${icon('circle-check')}<span></span>`;
      det.classList.add('detect-ok');
      det.querySelector('span')!.textContent = `객관식 ${uniq}문항을 찾았습니다${numbered ? '' : '(문항 번호는 읽는 순서대로 매김)'}. 시험 화면의 ‘규칙 설정’에서 규칙 문항 비율을 정하세요.`;
    } else {
      det.innerHTML = `${icon('triangle-alert')}<span>객관식 보기(①~⑤)를 찾지 못해 규칙을 넣을 수 없습니다. 스캔한 사진 PDF는 글자 정보가 없어 찾을 수 없습니다. 일반 모드로 보는 것은 됩니다.</span>`;
      det.classList.add('detect-warn');
    }

    // 쪽 그림(작게)
    const thumbs = this.q('#pdf-thumbs');
    thumbs.replaceChildren();
    const dpr = window.devicePixelRatio || 1;
    const n = Math.min(p.sizes.length, MAX_THUMBS);
    for (let i = 1; i <= n; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'thumb';
      b.setAttribute('aria-current', String(i === 1));
      b.setAttribute('aria-label', `${i}쪽 미리보기`);
      const sk = document.createElement('div');
      sk.className = 'skeleton';
      sk.style.aspectRatio = `${p.sizes[i - 1].w} / ${p.sizes[i - 1].h}`;
      const lab = document.createElement('span');
      lab.className = 'mono';
      lab.textContent = String(i);
      b.append(sk, lab);
      b.addEventListener('click', () => void this.select(i));
      thumbs.append(b);
    }
    if (p.sizes.length > n) {
      const more = document.createElement('p');
      more.className = 'caption';
      more.textContent = `외 ${p.sizes.length - n}쪽`;
      thumbs.append(more);
    }
    await this.select(1);
    // 작은 그림은 하나씩 이어서 그린다.
    const token = this.token;
    for (let i = 1; i <= n; i++) {
      if (token !== this.token || !this.prepared) return;
      const sz = p.sizes[i - 1];
      const c = await renderPage(p.info.doc, i, (88 * dpr) / sz.w);
      const btn = thumbs.children[i - 1];
      btn?.firstElementChild?.replaceWith(c);
    }
  }

  private async select(i: number) {
    const p = this.prepared;
    if (!p) return;
    this.selected = i;
    for (const [j, b] of [...this.q('#pdf-thumbs').querySelectorAll('.thumb')].entries()) b.setAttribute('aria-current', String(j + 1 === i));
    const main = this.q('#pdf-preview-main');
    const sz = p.sizes[i - 1];
    const availW = Math.max(200, main.clientWidth - 48);
    const css = Math.min(availW / sz.w, 440 / sz.h);
    const dpr = window.devicePixelRatio || 1;
    if (!main.querySelector('canvas')) {
      const sk = document.createElement('div');
      sk.className = 'skeleton';
      sk.style.width = `${sz.w * css}px`;
      sk.style.aspectRatio = `${sz.w} / ${sz.h}`;
      main.replaceChildren(sk);
    }
    const c = await renderPage(p.info.doc, i, css * dpr);
    if (this.selected !== i || this.prepared !== p) return;
    c.style.width = `${Math.round(sz.w * css)}px`;
    c.setAttribute('aria-label', `${i}쪽`);
    c.setAttribute('role', 'img');
    main.replaceChildren(c);
  }

  /** 열어 둔(아직 시작 안 한) 문서를 닫는다. */
  private discard() {
    if (this.prepared) void this.prepared.info.doc.loadingTask.destroy();
    this.prepared = null;
    this.q<HTMLButtonElement>('#pdf-start').disabled = true;
  }

  reset() {
    this.token++;
    this.discard();
    this.q('#pdf-file').hidden = true;
    this.q('#pdf-error').hidden = true;
    this.q('#pdf-drop').hidden = false;
    this.q('#pdf-preview-card').hidden = true;
    this.q('#pdf-preview-main').replaceChildren();
    this.q('#pdf-thumbs').replaceChildren();
  }

  /** 오른쪽 '현재 열린 시험지' 카드 */
  setCurrent(cur: { name: string; pages: number; mcq: number; rules: number[]; shift: number } | null) {
    const card = this.q('#current-doc');
    card.hidden = !cur;
    if (!cur) return;
    this.q('#cur-name').textContent = cur.name;
    this.q('#cur-name').title = cur.name;
    this.q('#cur-pages').textContent = `${cur.pages}쪽`;
    this.q('#cur-mcq').textContent = cur.mcq ? `${cur.mcq}문항` : '찾지 못함';
    this.q('#cur-rules').textContent = cur.rules.length ? `${cur.rules.length}문항 · ${cur.shift}칸 밀기` : '없음';
  }
}
