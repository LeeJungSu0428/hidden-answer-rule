// 오답 유도 그림 화면(예전 이름 '그림 섭동'): 문항 그림(PNG)과 문제 글·보기를 Colab GPU 서버(colab/perturb_server.py)에 보내
// 사람 눈에는 거의 안 보이는 노이즈를 넣은 그림을 받는다. 노이즈는 제작용 AI(대리 모델)가 서버가 몰래 고른 '비밀 오답'을 고르게 만든다.
// 비밀 오답은 이 브라우저(localStorage)의 비밀 오답 목록에 쌓이고, 키 파일(JSON)로 내려받아 교사가 보관한다.
// 그림은 교사가 연결한 서버로만 전송된다(이 앱의 다른 기능과 달리 브라우저 밖으로 나감).

import { CIRCLED } from './rule';
import { Compare } from './ui/compare';
import { bindDropzone, esc, formatBytes } from './ui/dropzone';
import { icon } from './icons';

/** 비밀 오답 목록 파일(문항별 비밀 오답) */
export interface PerturbKey {
  kind: 'perturb-key';
  version: 1;
  createdAt: string;
  items: PerturbKeyItem[];
}

export interface PerturbKeyItem {
  /** 시험지의 문항 번호 */
  no: number;
  answer: number;
  /** 비밀 오답 */
  target: number;
  file: string;
  model: string;
  eps255: number;
  steps: number;
  /** 제작용 AI의 노이즈 넣기 전·후 답 */
  before: number | null;
  after: number | null;
  createdAt: string;
}

interface Judge {
  probs: number[];
  text: string;
  pred: number | null;
}

interface JobResult {
  target: number;
  answer: number;
  before: Judge;
  after: Judge;
  png: string;
  orig_png: string;
  width: number;
  height: number;
  eps255: number;
  steps: number;
  max_change255: number;
  mean_change255: number;
  model: string;
  seconds: number;
}

interface JobStatus {
  status: 'queued' | 'running' | 'done' | 'error';
  step: number;
  steps: number;
  loss: number | null;
  p_target: number | null;
  queue: number;
  error: string | null;
  result: JobResult | null;
}

const LS_SERVER = 'perturb.server';
const LS_TOKEN = 'perturb.token';
const LS_KEY = 'perturb.key';

/** 예제 시험 6번(막대그래프) */
const EXAMPLE = {
  no: 6,
  file: 'perturb-example-q6.png',
  question: '다음은 어느 학교 다섯 반의 한 달 독서량을 나타낸 막대그래프이다. 한 달 독서량이 다섯 반의 평균보다 많은 반은 몇 개인가?',
  choices: ['1개', '2개', '3개', '4개', '5개'],
  answer: 2,
};

/** 이전 실행 결과(2026-12-12 Colab T4, reports/오답 유도 그림 실측 결과.md). 서버가 고른 비밀 오답 ④, Gemini 21회 모두 정답. */
const PAST_RUN = {
  orig: 'perturb-example-q6-fit.png',
  pert: 'perturb-example-q6-perturbed.png',
  answer: 2,
  target: 4,
  model: 'Qwen2.5-VL-3B-Instruct',
  eps255: 16,
};

const pct = (p: number) => `${(p * 100).toFixed(p < 0.1 ? 1 : 0)}%`;
const circ = (n: number | null) => (n ? CIRCLED[n - 1] : '?');

export function loadPerturbKey(): PerturbKeyItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });

export class PerturbPanel {
  private q = <T extends HTMLElement = HTMLElement>(sel: string) => this.root.querySelector<T>(sel)!;
  private image: Blob | null = null;
  private imageName = '';
  private busy = false;
  private checked = false;

  constructor(private root: HTMLElement) {
    const server = this.q<HTMLInputElement>('#pt-server');
    const token = this.q<HTMLInputElement>('#pt-token');
    server.value = localStorage.getItem(LS_SERVER) || '';
    token.value = localStorage.getItem(LS_TOKEN) || '';
    server.addEventListener('change', () => localStorage.setItem(LS_SERVER, this.base()));
    token.addEventListener('change', () => localStorage.setItem(LS_TOKEN, token.value.trim()));
    this.q('#pt-check').addEventListener('click', () => void this.check());
    const pill = this.q('#pt-server-btn');
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleServer(Boolean(this.q('#pt-server-pop').hidden));
    });
    document.addEventListener('click', (e) => {
      const pop = this.q('#pt-server-pop');
      if (!pop.hidden && !pop.contains(e.target as Node)) this.toggleServer(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.q('#pt-server-pop').hidden) {
        this.toggleServer(false);
        pill.focus();
      }
    });
    if (server.value) this.setServerState('idle', 'GPU 서버 확인 전');

    bindDropzone(this.q('#pt-drop'), {
      input: this.q<HTMLInputElement>('#pt-file'),
      onFile: (f) => (f.type.startsWith('image/') ? this.setImage(f, f.name) : this.err('그림 파일(PNG·JPG·WEBP)만 쓸 수 있습니다.')),
    });
    this.q('#pt-file-remove').addEventListener('click', () => this.clearImage());
    this.q('#pt-example').addEventListener('click', () => void this.loadExample());
    this.q('#pt-show-example').addEventListener('click', () => void this.showPastRun());
    this.q('#pt-run').addEventListener('click', () => void this.run());
    this.q('#pt-key-save').addEventListener('click', () => this.saveKey());
    this.q('#pt-key-clear').addEventListener('click', () => {
      if (!confirm('이 브라우저에 저장된 비밀 오답 목록을 모두 지울까요? (파일로 저장하지 않은 내용은 되살릴 수 없습니다)')) return;
      localStorage.removeItem(LS_KEY);
      this.renderKey();
    });
    // 화면 어디에 그림을 끌어 놓아도 받는다.
    this.root.addEventListener('dragover', (e) => e.preventDefault());
    this.root.addEventListener('drop', (e) => {
      e.preventDefault();
      const f = e.dataTransfer?.files?.[0];
      if (f && f.type.startsWith('image/')) this.setImage(f, f.name);
    });
    this.renderKey();
  }

  onShow() {
    // 저장된 서버가 있으면 처음 볼 때 한 번 연결을 확인한다.
    if (!this.checked && this.base() && this.q<HTMLInputElement>('#pt-token').value.trim()) void this.check();
  }

  private toggleServer(open: boolean) {
    this.q('#pt-server-pop').hidden = !open;
    this.q('#pt-server-btn').setAttribute('aria-expanded', String(open));
    if (open) this.q<HTMLInputElement>(this.base() ? '#pt-token' : '#pt-server').focus();
  }

  private setServerState(state: 'idle' | 'ok' | 'bad' | 'busy', label: string) {
    this.q('#pt-dot').className = `dot ${state}`;
    this.q('#pt-server-label').textContent = label;
  }

  // ---- 서버 ----

  private base() {
    return this.q<HTMLInputElement>('#pt-server').value.trim().replace(/\/+$/, '');
  }

  private headers(): HeadersInit {
    return { 'X-Token': this.q<HTMLInputElement>('#pt-token').value.trim() };
  }

  private async api<T>(path: string, init: RequestInit = {}): Promise<T> {
    const base = this.base();
    if (!/^https?:\/\//.test(base)) throw new Error('서버 주소(https://…)를 넣으세요.');
    let res: Response;
    try {
      res = await fetch(base + path, { ...init, headers: { ...this.headers(), ...(init.headers || {}) } });
    } catch {
      throw new Error('서버에 연결하지 못했습니다. Colab 노트북이 실행 중인지, 주소가 맞는지 확인하세요.');
    }
    const body = await res.json().catch(() => null);
    if (!res.ok) throw new Error(body?.detail ? String(body.detail) : `서버 오류 ${res.status}`);
    return body as T;
  }

  private async check() {
    this.checked = true;
    const st = this.q('#pt-server-status');
    st.className = 'caption';
    st.textContent = '확인 중…';
    this.setServerState('busy', 'GPU 서버 확인 중…');
    localStorage.setItem(LS_SERVER, this.base());
    localStorage.setItem(LS_TOKEN, this.q<HTMLInputElement>('#pt-token').value.trim());
    try {
      const h = await this.api<{ model: string; dtype: string; gpu: string; max_side: number }>('/api/health');
      st.className = 'caption ok';
      st.textContent = `연결됨 · 제작용 AI ${h.model} · ${h.gpu} · 그림은 긴 쪽을 ${h.max_side}px로 맞춤`;
      this.setServerState('ok', `GPU 서버 연결됨 · ${h.gpu}`);
    } catch (e) {
      st.className = 'caption error';
      st.textContent = (e as Error).message;
      this.setServerState('bad', 'GPU 서버 연결 안 됨');
    }
  }

  // ---- 입력 ----

  private setImage(blob: Blob, name: string) {
    this.image = blob;
    this.imageName = name;
    this.err('');
    const img = this.q<HTMLImageElement>('#pt-preview');
    if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
    img.src = URL.createObjectURL(blob);
    this.q('#pt-preview-box').hidden = false;
    this.q('#pt-drop').hidden = true;
    this.q('#pt-file-row').hidden = false;
    this.q('#pt-file-name').textContent = name;
    const sub = this.q('#pt-file-sub');
    sub.innerHTML = `<span class="mono">${formatBytes(blob.size)}</span>`;
    img.onload = () => {
      sub.innerHTML = `<span class="mono">${formatBytes(blob.size)} · ${img.naturalWidth}×${img.naturalHeight}</span><span class="ok">${icon('circle-check')}준비됨</span>`;
    };
  }

  private clearImage() {
    this.image = null;
    this.imageName = '';
    const img = this.q<HTMLImageElement>('#pt-preview');
    if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
    img.removeAttribute('src');
    this.q('#pt-preview-box').hidden = true;
    this.q('#pt-file-row').hidden = true;
    this.q('#pt-drop').hidden = false;
  }

  private async loadExample() {
    const res = await fetch(`${import.meta.env.BASE_URL}${EXAMPLE.file}`);
    if (!res.ok) return this.err(`예제 그림을 찾지 못했습니다(${res.status}).`);
    this.setImage(await res.blob(), EXAMPLE.file);
    this.q<HTMLInputElement>('#pt-no').value = String(EXAMPLE.no);
    this.q<HTMLTextAreaElement>('#pt-question').value = EXAMPLE.question;
    EXAMPLE.choices.forEach((c, i) => (this.q<HTMLInputElement>(`#pt-c${i + 1}`).value = c));
    this.q<HTMLSelectElement>('#pt-answer').value = String(EXAMPLE.answer);
  }

  private err(msg: string) {
    const e = this.q('#pt-err');
    e.innerHTML = msg ? `${icon('circle-alert')}<div><p></p></div>` : '';
    if (msg) e.querySelector('p')!.textContent = msg;
    e.hidden = !msg;
  }

  // ---- 실행 ----

  private async run() {
    if (this.busy) return;
    this.err('');
    const no = Number(this.q<HTMLInputElement>('#pt-no').value);
    const question = this.q<HTMLTextAreaElement>('#pt-question').value.trim();
    const choices = [1, 2, 3, 4, 5].map((i) => this.q<HTMLInputElement>(`#pt-c${i}`).value.trim());
    const answer = Number(this.q<HTMLSelectElement>('#pt-answer').value);
    if (!this.image) return this.err('그림 파일을 고르세요.');
    if (!Number.isInteger(no) || no < 1) return this.err('문항 번호를 넣으세요.');
    if (!question) return this.err('문제 글을 넣으세요.');
    if (choices.some((c) => !c)) return this.err('보기 5개를 모두 넣으세요.');
    if (!answer) return this.err('정답을 고르세요.');

    const fd = new FormData();
    fd.append('image', this.image, this.imageName || 'figure.png');
    fd.append('question', question);
    fd.append('choices', JSON.stringify(choices));
    fd.append('answer', String(answer));
    fd.append('steps', this.q<HTMLSelectElement>('#pt-steps').value);
    fd.append('eps', this.q<HTMLSelectElement>('#pt-eps').value);
    fd.append('robust', this.q<HTMLInputElement>('#pt-robust').checked ? '1' : '0');

    if (!this.base()) {
      this.err('먼저 오른쪽 위 ‘GPU 서버’ 버튼을 눌러 서버 주소와 토큰을 넣으세요.');
      return this.toggleServer(true);
    }
    this.setBusy(true);
    this.q('#pt-result').hidden = true;
    this.q('#pt-empty').hidden = true;
    this.progress('서버에 보내는 중…', 0);
    try {
      const { id } = await this.api<{ id: string }>('/api/jobs', { method: 'POST', body: fd });
      const r = await this.poll(id);
      this.showResult(r, no, choices);
    } catch (e) {
      this.err((e as Error).message);
      this.q('#pt-progress').hidden = true;
      this.q('#pt-empty').hidden = !this.q('#pt-result').hidden;
    } finally {
      this.setBusy(false);
    }
  }

  private setBusy(b: boolean) {
    this.busy = b;
    const btn = this.q<HTMLButtonElement>('#pt-run');
    btn.disabled = b;
    btn.innerHTML = b ? `${icon('loader', 'ic spin')}만드는 중…` : `${icon('play')}오답 유도 그림 만들기`;
  }

  private progress(text: string, frac: number) {
    this.q('#pt-progress').hidden = false;
    this.q('#pt-progress-text').textContent = text;
    this.q<HTMLProgressElement>('#pt-progress-bar').value = frac;
  }

  private poll(id: string): Promise<JobResult> {
    const t0 = Date.now();
    let fails = 0;
    return new Promise((resolve, reject) => {
      const tick = async () => {
        try {
          const s = await this.api<JobStatus>(`/api/jobs/${id}`);
          fails = 0;
          const sec = Math.round((Date.now() - t0) / 1000);
          if (s.status === 'done' && s.result) return resolve(s.result);
          if (s.status === 'error') return reject(new Error(`서버에서 실패했습니다: ${s.error}`));
          if (s.status === 'queued') this.progress(`차례 기다리는 중 (앞에 ${s.queue - 1}개) · ${sec}초`, 0);
          else if (s.step === 0) this.progress(`노이즈 넣기 전 AI의 답 확인 중… · ${sec}초`, 0);
          else {
            const left = s.step ? Math.round(((Date.now() - t0) / s.step) * (s.steps - s.step) / 1000) : 0;
            this.progress(
              `${s.step} / ${s.steps}회 다듬음 · AI가 비밀 오답을 고를 확률 ${s.p_target === null ? '-' : pct(s.p_target)} · ${sec}초 지남, 약 ${left}초 남음`,
              s.step / s.steps,
            );
          }
        } catch (e) {
          if (++fails >= 5) return reject(e);
        }
        window.setTimeout(tick, 1500);
      };
      void tick();
    });
  }

  // ---- 결과 ----

  /** 원본·오답 유도 그림 비교(슬라이더)와 10배 차이 그림 */
  private async compareBlock(origSrc: string, pertSrc: string, caption: string) {
    const [o, p] = await Promise.all([loadImg(origSrc), loadImg(pertSrc)]);
    o.alt = '원본 그림';
    p.alt = '오답 유도 그림';
    const cmp = new Compare({ before: o, after: p, labelBefore: '원본', labelAfter: '오답 유도 그림' });
    cmp.el.style.aspectRatio = `${o.naturalWidth} / ${o.naturalHeight}`;
    this.q('#pt-compare').replaceChildren(cmp.el);
    this.drawDiff(o, p);
    this.q('#pt-diff-cap').textContent = caption;
  }

  private showResult(r: JobResult, no: number, choices: string[]) {
    this.q('#pt-progress').hidden = true;
    const out = this.q('#pt-result');
    out.hidden = false;
    const orig = `data:image/png;base64,${r.orig_png}`;
    const pert = `data:image/png;base64,${r.png}`;
    const ok = r.after.pred === r.target;
    const bars = (j: Judge) =>
      j.probs
        .map(
          (p, i) => `<div class="pb-row${i + 1 === r.target ? ' tgt' : ''}${i + 1 === r.answer ? ' ans' : ''}">
            <span class="pb-lab">${CIRCLED[i]} ${esc(choices[i])}</span>
            <span class="pb-bar"><span style="width:${(p * 100).toFixed(1)}%"></span></span>
            <span class="pb-val">${pct(p)}</span></div>`,
        )
        .join('');
    out.innerHTML = `
      <div class="result-summary">
        <div><span>${no}번 정답</span><b>${circ(r.answer)}</b></div>
        <div><span>비밀 오답</span><b>${circ(r.target)}</b></div>
        <div><span>AI 답 (넣기 전 → 후)</span><b>${circ(r.before.pred)} → ${circ(r.after.pred)}</b></div>
      </div>
      <div class="callout ${ok ? '' : 'warning'}" style="margin-bottom:16px">${icon(ok ? 'circle-check' : 'triangle-alert')}<div><p>${
        ok ? '그림을 만든 AI가 비밀 오답을 골랐습니다.' : '그림을 만든 AI조차 비밀 오답을 고르지 않았습니다. 고급 설정에서 다듬는 횟수를 늘리거나 노이즈 세기를 올려 다시 해 보세요.'
      }</p></div></div>
      <div class="result-compare" id="pt-compare"></div>
      <div class="result-figs">
        <figure><canvas id="pt-diff" role="img" aria-label="원본과 오답 유도 그림의 차이(10배 확대)"></canvas><figcaption id="pt-diff-cap"></figcaption></figure>
        <div class="probs">
          <div><h4>노이즈 넣기 전 AI의 선택</h4>${bars(r.before)}<p class="gen-text">AI가 쓴 답: “${esc(r.before.text)}”</p></div>
          <div><h4>노이즈 넣은 뒤 AI의 선택</h4>${bars(r.after)}<p class="gen-text">AI가 쓴 답: “${esc(r.after.text)}”</p></div>
        </div>
      </div>
      <div class="run-row">
        <a class="btn primary" download="${esc(this.fileStem())}_오답유도.png" href="${pert}">${icon('download')}오답 유도 그림(PNG) 내려받기</a>
        <span class="caption mono">${esc(r.model)} · 세기 ${r.eps255}/255 · ${r.steps}회 다듬음 · ${r.seconds}초 걸림</span>
      </div>
      <p class="caption" style="margin-top:12px">이 결과는 그림을 만들 때 쓴 <b>AI 한 개</b>에서만 확인한 것입니다. ChatGPT·Gemini 같은 실제 AI 서비스에서도 비밀 오답이 나오는지는 이 그림을 직접 넣어 봐야 합니다.
        원래 연구(AI 6개 사용)에서도 실제 AI 서비스가 비밀 오답을 고른 비율은 1.9~8.2%여서, 문항 하나가 아니라 여러 문항의 결과를 모아 판단합니다.</p>`;
    void this.compareBlock(orig, pert, `달라진 부분(10배 확대) · 픽셀 밝기 변화 최대 ${r.max_change255}/255, 평균 ${r.mean_change255}/255`);

    const items = loadPerturbKey().filter((x) => x.no !== no);
    items.push({
      no,
      answer: r.answer,
      target: r.target,
      file: this.imageName,
      model: r.model,
      eps255: r.eps255,
      steps: r.steps,
      before: r.before.pred,
      after: r.after.pred,
      createdAt: new Date().toISOString(),
    });
    items.sort((a, b) => a.no - b.no);
    localStorage.setItem(LS_KEY, JSON.stringify(items));
    this.renderKey();
    out.scrollIntoView({ block: 'nearest' });
  }

  /** 서버 없이 볼 수 있는 이전 실행 결과(실제로 만든 그림). 비밀 오답 목록에는 넣지 않는다. */
  private async showPastRun() {
    const base = import.meta.env.BASE_URL;
    this.q('#pt-empty').hidden = true;
    const out = this.q('#pt-result');
    out.hidden = false;
    out.innerHTML = `
      <div class="callout example-banner">${icon('info')}<div><p><b>이전 실행 결과</b> · 2026-12-12 Colab T4에서 예제 6번 그림으로 실제로 만든 결과입니다. 지금 새로 만든 것이 아니라서 비밀 오답 목록에는 넣지 않습니다.</p></div></div>
      <div class="result-summary">
        <div><span>6번 정답</span><b>${circ(PAST_RUN.answer)}</b></div>
        <div><span>비밀 오답</span><b>${circ(PAST_RUN.target)}</b></div>
        <div><span>Gemini가 비밀 오답을 고른 횟수</span><b>0 / 21회</b></div>
      </div>
      <div class="result-compare" id="pt-compare"><div class="skeleton" style="aspect-ratio:644/364"></div></div>
      <div class="result-figs">
        <figure><canvas id="pt-diff" role="img" aria-label="원본과 오답 유도 그림의 차이(10배 확대)"></canvas><figcaption id="pt-diff-cap"></figcaption></figure>
        <p class="caption">공개 AI ${PAST_RUN.model} 한 개만 써서 세기 ${PAST_RUN.eps255}/255의 노이즈를 만들었습니다. Gemini는 21번 모두 정답 ②를 골라, AI 하나로 만든 노이즈는 실제 AI 서비스에는 통하지 않았습니다. 원래 연구는 AI 6개를 함께 써서 만듭니다.</p>
      </div>
      <div class="run-row"><button class="btn sm" id="pt-hide-example" type="button">${icon('x')}닫기</button></div>`;
    this.q('#pt-hide-example').addEventListener('click', () => {
      out.hidden = true;
      out.innerHTML = '';
      this.q('#pt-empty').hidden = false;
    });
    try {
      await this.compareBlock(`${base}${PAST_RUN.orig}`, `${base}${PAST_RUN.pert}`, '달라진 부분(10배 확대)');
      const o = this.diffStats;
      if (o) this.q('#pt-diff-cap').textContent = `달라진 부분(10배 확대) · 픽셀 밝기 변화 최대 ${o.max}/255, 평균 ${o.mean.toFixed(1)}/255`;
    } catch {
      this.q('#pt-compare').innerHTML = '<p class="caption" style="padding:16px">예시 그림을 불러오지 못했습니다.</p>';
    }
  }

  private fileStem() {
    return (this.imageName || 'figure').replace(/\.[^.]+$/, '');
  }

  private diffStats: { max: number; mean: number } | null = null;

  private drawDiff(ia: HTMLImageElement, ib: HTMLImageElement) {
    const w = ia.naturalWidth;
    const h = ia.naturalHeight;
    const pix = (im: HTMLImageElement) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(im, 0, 0, w, h);
      return g.getImageData(0, 0, w, h);
    };
    const da = pix(ia);
    const db = pix(ib);
    const cv = this.q<HTMLCanvasElement>('#pt-diff');
    cv.width = w;
    cv.height = h;
    const g = cv.getContext('2d')!;
    const out = g.createImageData(w, h);
    let max = 0;
    let sum = 0;
    for (let i = 0; i < da.data.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        const dv = db.data[i + c] - da.data[i + c];
        out.data[i + c] = Math.max(0, Math.min(255, 128 + dv * 10));
        max = Math.max(max, Math.abs(dv));
        sum += Math.abs(dv);
      }
      out.data[i + 3] = 255;
    }
    g.putImageData(out, 0, 0);
    this.diffStats = { max, mean: sum / ((da.data.length / 4) * 3) };
  }

  // ---- 비밀 오답 목록 ----

  private renderKey() {
    const items = loadPerturbKey();
    const box = this.q('#pt-key');
    this.q<HTMLButtonElement>('#pt-key-save').disabled = !items.length;
    this.q<HTMLButtonElement>('#pt-key-clear').hidden = !items.length;
    if (!items.length) {
      box.innerHTML = `<div class="empty-state"><span class="empty-icon">${icon('lock', 'ic lg')}</span><p class="empty-title">저장된 비밀 오답이 없습니다</p><p class="empty-desc">오답 유도 그림을 만들면 문항마다 정한 비밀 오답이 여기에 쌓입니다.</p></div>`;
      return;
    }
    box.innerHTML = `<div class="table-wrap"><table class="table">
      <thead><tr><th>문항</th><th>정답</th><th>비밀 오답</th><th>AI 답 (넣기 전 → 후)</th><th>그림</th><th>만든 때</th></tr></thead>
      <tbody>${items
        .map(
          (x) => `<tr><td class="mono">${x.no}번</td><td>${circ(x.answer)}</td><td><b>${circ(x.target)}</b></td>
            <td>${circ(x.before)} → ${circ(x.after)} ${x.after === x.target ? `<span class="badge success">${icon('check')}비밀 오답 고름</span>` : ''}</td>
            <td>${esc(x.file)}</td><td class="mono">${esc(new Date(x.createdAt).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' }))}</td></tr>`,
        )
        .join('')}</tbody></table></div>`;
  }

  private saveKey() {
    const key: PerturbKey = { kind: 'perturb-key', version: 1, createdAt: new Date().toISOString(), items: loadPerturbKey() };
    const url = URL.createObjectURL(new Blob([JSON.stringify(key, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = '비밀오답목록.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
