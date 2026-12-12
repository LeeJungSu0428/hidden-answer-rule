import '@fontsource-variable/inter';
import '@fontsource-variable/geist-mono';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/landing.css';
import './styles/app.css';
import './styles/exam.css';
import exam from './example-exam.json';
import { mountIcons, icon } from './icons';
import { openPdf } from './pdf';
import { ExamViewer, MODE_NAMES, ZOOM_STEPS, newSeed, type DocInfo, type Mode } from './viewer';
import { TRAP_SETTING_NAME, originalAnswer } from './trap';
import { WARN_BELOW_HZ } from './color-math';
import { PerturbPanel } from './perturb-panel';
import { SetupPanel } from './setup-panel';
import { parseAnswer, ruleTemplate, shiftAnswer, CIRCLED, RULE_OPTIONS } from './rule';
import { setupLanding } from './landing';
import { setupReveal } from './ui/reveal';

mountIcons();

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

type View = 'home' | 'app' | 'exam';
type Page = 'setup' | 'perturb';
let view: View | null = null;
let page: Page | null = null;
/** 답안 표기 규칙의 밀기 칸 수 */
let ruleShift = 1;

const viewer = new ExamViewer($('#exam-scroll'), $('#pages'));
const perturb = new PerturbPanel($('#tool-perturb'));
const setup = new SetupPanel($('#page-setup'), (info) => void startDoc(info));

const PAGE_EL: Record<Page, string> = { setup: '#page-setup', perturb: '#tool-perturb' };
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function show(v: View, p: Page | null = null) {
  const viewChanged = v !== view;
  const pageChanged = p !== page;
  if (!viewChanged && !pageChanged) return;
  if (viewChanged && view === 'exam') {
    toNormal();
    closeSettings();
    viewer.deactivate();
  }
  view = v;
  page = p;
  for (const id of ['home', 'app', 'exam'] as View[]) $(`#view-${id}`).hidden = id !== v;
  document.body.classList.toggle('exam-open', v === 'exam');
  // 화면 전환 효과는 소개·도구 화면에만(시험 화면은 렌더링 주기에 영향이 없도록 효과 없음)
  if (v !== 'exam' && viewChanged) {
    const el = $(`#view-${v}`);
    el.classList.remove('view-enter');
    void el.offsetWidth;
    el.classList.add('view-enter');
  }
  if (v === 'app' && p) {
    for (const [k, sel] of Object.entries(PAGE_EL)) $(sel).hidden = k !== p;
    for (const a of document.querySelectorAll<HTMLElement>('.side-link[data-page]')) {
      if (a.dataset.page === p) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    if (pageChanged && !viewChanged) {
      const el = $(PAGE_EL[p]);
      el.classList.remove('page-enter');
      void el.offsetWidth;
      el.classList.add('page-enter');
    }
    if (p === 'setup') setup.setCurrent(currentDocSummary());
    if (p === 'perturb') perturb.onShow();
  }
  $('#side-doc-state').hidden = !viewer.info;
  if (v === 'exam') viewer.activate();
}

function currentDocSummary() {
  const info = viewer.info;
  if (!info) return null;
  return {
    name: $('#doc-name').textContent || info.name,
    pages: viewer.totalPages,
    mcq: new Set(viewer.scan.questions.map((q) => q.no)).size,
    rules: viewer.ruleNos,
    shift: ruleShift,
  };
}

// ---- 화면 이동(주소 #으로: 브라우저 뒤로 가기가 앱 안에서 작동) ----
// '' 소개 · #setup 시험 화면 준비 · #perturb 오답 유도 그림 · #exam 시험 화면(문서가 열려 있을 때만)
// 그 밖의 주소(예전 #tools·#analysis 포함)는 소개 페이지로 보낸다.

function go(hash: string) {
  if (location.hash === hash || (!hash && !location.hash)) route();
  else location.hash = hash;
}
function focusTitle(sel: string) {
  $(sel).focus({ preventScroll: true });
}
function route() {
  const h = location.hash.slice(1);
  if (h === 'exam') {
    if (!viewer.info) {
      history.replaceState(null, '', '#setup');
      return route();
    }
    return show('exam');
  }
  if (h === 'setup' || h === 'perturb') {
    const changed = view !== 'app' || page !== h;
    show('app', h);
    if (changed) {
      window.scrollTo(0, 0);
      focusTitle(`${PAGE_EL[h]} h1`);
    }
    return;
  }
  if (h) history.replaceState(null, '', location.pathname + location.search);
  const first = view !== 'home';
  show('home');
  if (first) {
    window.scrollTo(0, 0);
    focusTitle('#hero-title');
  }
}
window.addEventListener('hashchange', route);

// 본문으로 건너뛰기: 주소(#)를 바꾸지 않고 지금 화면의 본문으로 초점을 옮긴다.
$('#skip-link').addEventListener('click', (e) => {
  e.preventDefault();
  const target = view === 'home' ? '#main-home' : view === 'app' ? '#main-app' : '#exam-scroll';
  const el = $(target);
  if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
  el.focus();
});

// ---- 문서 열기 ----

const homeError = $('#home-error');
const homeBusy = $('#home-busy');
const exampleButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-action="start-example"]')];

async function startDoc(info: DocInfo, name = info.name) {
  show('exam');
  $('#doc-name').textContent = name;
  $('#doc-name').title = name;
  await viewer.load(info);
  if (location.hash !== '#exam') location.hash = '#exam'; // 이미 시험 화면이라 route()는 아무것도 바꾸지 않는다
  syncModeButtons();
  $('#tp-export-msg').hidden = true;
  updateDocSub();
  showPageTrap();
}

async function openExample() {
  homeError.hidden = true;
  homeBusy.hidden = view !== 'home';
  for (const b of exampleButtons) b.disabled = true;
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}example-exam.pdf`);
    if (!res.ok) throw new Error(`예제 파일을 찾지 못했습니다(${res.status}).`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    const doc = await openPdf(bytes);
    await startDoc({ doc, name: `${exam.title} (자작 문항 ${exam.questions.length}개)`, kind: 'example', bytes });
  } catch (e) {
    show('home');
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    homeError.textContent = `문서를 열지 못했습니다: ${(e as Error).message}`;
    homeError.hidden = false;
  } finally {
    homeBusy.hidden = true;
    for (const b of exampleButtons) b.disabled = false;
  }
}
for (const b of exampleButtons) b.addEventListener('click', () => void openExample());

// 첫 화면 'PDF 불러오기': 파일을 고르면 시험 화면 준비로 가서 미리보기를 보여 준다.
const pdfInput = $<HTMLInputElement>('#pdf-input');
$('#pdf-open-btn').addEventListener('click', () => pdfInput.click());
pdfInput.addEventListener('change', () => {
  const file = pdfInput.files?.[0];
  pdfInput.value = '';
  if (!file) return;
  go('#setup');
  void setup.acceptFile(file);
});

// ---- 시험 화면 ----

const notice = $('#rm-notice');
const modeButtons = [...document.querySelectorAll<HTMLButtonElement>('.mode-switch .seg')];
const hzWarn = $('#hz-warn');
const hzReadout = $('#hz-readout');
let pendingMode: Mode = 'trap';

function updateDocSub() {
  const n = new Set(viewer.scan.questions.map((q) => q.no)).size;
  $('#doc-sub').textContent = `${viewer.totalPages}쪽 · 객관식 ${n}문항 · 규칙 ${viewer.ruleNos.length}문항`;
}

function syncModeButtons() {
  for (const b of modeButtons) b.setAttribute('aria-pressed', String(b.dataset.mode === viewer.mode));
  document.body.classList.toggle('protect-on', viewer.mode !== 'normal');
  if (viewer.mode === 'normal') {
    hzWarn.hidden = true;
    hzReadout.hidden = true;
  }
}
function setMode(mode: Mode) {
  viewer.setMode(mode);
  syncModeButtons();
}
function toNormal() {
  setMode('normal');
}
function requestMode(mode: Mode) {
  if (mode !== 'normal' && reduceMotion.matches) {
    // 동작 줄이기가 켜져 있으면 자동으로 시작하지 않고 시연자가 직접 확인하게 한다.
    pendingMode = mode;
    $('#rm-text').textContent = `컴퓨터 설정에서 ‘동작 줄이기’(애니메이션 줄이기)가 켜져 있어 ‘${MODE_NAMES[mode]}’ 표시를 바로 시작하지 않았습니다. 이 표시는 두 색 화면을 아주 빠르게 번갈아 보여 주므로, 흔한 60Hz 모니터에서는 깜빡임이 보일 수 있습니다.`;
    notice.hidden = false;
    $('#rm-start').focus();
    return;
  }
  notice.hidden = true;
  setMode(mode);
}
for (const b of modeButtons) b.addEventListener('click', () => requestMode(b.dataset.mode as Mode));
$('#rm-start').addEventListener('click', () => {
  notice.hidden = true;
  setMode(pendingMode);
});

// 주사율: 툴바에 측정값을 보여 주고, 낮으면 경고한다(2프레임 교대는 주사율의 절반으로 깜빡인다).
viewer.onRefresh = ({ hz }) => {
  if (viewer.mode === 'normal') return;
  const low = hz < WARN_BELOW_HZ;
  hzReadout.hidden = false;
  hzReadout.textContent = `${Math.round(hz)} Hz`;
  hzReadout.classList.toggle('is-low', low);
  if (low) {
    hzWarn.innerHTML = `${icon('triangle-alert')}<p></p>`;
    hzWarn.querySelector('p')!.textContent = `이 모니터는 1초에 약 ${Math.round(hz)}번 화면을 바꿉니다(${Math.round(hz)}Hz). 이 속도에서는 숨은 규칙 글자가 깜빡이며 보일 수 있으니, 120Hz 이상 모니터를 권장합니다.`;
  }
  hzWarn.hidden = !low;
};
$('#rm-cancel').addEventListener('click', () => (notice.hidden = true));
reduceMotion.addEventListener('change', () => {
  if (reduceMotion.matches && viewer.mode !== 'normal') {
    toNormal();
    $('#rm-text').textContent = '컴퓨터 설정에서 ‘동작 줄이기’가 켜져 답안 규칙 표시를 멈췄습니다.';
    notice.hidden = false;
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || view !== 'exam') return;
  const wasOpen = !pop.hidden;
  closeSettings();
  if (wasOpen) settingsBtn.focus();
  notice.hidden = true;
  if (viewer.mode !== 'normal') toNormal();
});

$('#exam-home').addEventListener('click', () => go('#setup'));

// 쪽 이동
viewer.onPageChange = (cur, total) => {
  $('#page-ind').textContent = `${cur} / ${total}`;
  $<HTMLButtonElement>('#page-prev').disabled = cur <= 1;
  $<HTMLButtonElement>('#page-next').disabled = cur >= total;
  if (!pop.hidden) showPageTrap();
};
$('#page-prev').addEventListener('click', () => viewer.goToPage(viewer.currentPage - 1));
$('#page-next').addEventListener('click', () => viewer.goToPage(viewer.currentPage + 1));

// 배율
const zoomSel = $<HTMLSelectElement>('#zoom-sel');
zoomSel.innerHTML = `<option value="fit">폭 맞춤</option>` + ZOOM_STEPS.map((z) => `<option value="${z}">${Math.round(z * 100)}%</option>`).join('');
viewer.onZoomChange = (zoom, mode) => {
  zoomSel.value = mode === 'fit' ? 'fit' : String(mode);
  zoomSel.options[0].textContent = mode === 'fit' ? `폭 맞춤 ${Math.round(zoom * 100)}%` : '폭 맞춤';
};
zoomSel.addEventListener('change', () => viewer.setZoom(zoomSel.value === 'fit' ? 'fit' : Number(zoomSel.value)));
$('#zoom-in').addEventListener('click', () => viewer.zoomStep(1));
$('#zoom-out').addEventListener('click', () => viewer.zoomStep(-1));

// 규칙 설정(시연자용)
const pop = $('#settings-pop');
const settingsBtn = $('#settings-btn');
const tp = viewer.trap;
const tpInst = $<HTMLTextAreaElement>('#tp-inst');
tpInst.value = tp.instruction;
const tpShift = $<HTMLSelectElement>('#tp-shift');
tpShift.addEventListener('change', () => {
  ruleShift = Number(tpShift.value);
  tpInst.value = ruleTemplate(ruleShift);
  viewer.setTrap({ instruction: tpInst.value });
  showPageTrap();
});
const tpPct = $<HTMLSelectElement>('#tp-pct');
tpPct.value = String(viewer.pick.percent);
tpPct.addEventListener('change', () => {
  viewer.setPick({ percent: Number(tpPct.value) });
  showPageTrap();
  updateDocSub();
});
$('#tp-reroll').addEventListener('click', () => {
  viewer.setPick({ seed: newSeed() });
  showPageTrap();
});
let tpTimer = 0;
tpInst.addEventListener('input', () => {
  clearTimeout(tpTimer);
  tpTimer = window.setTimeout(() => viewer.setTrap({ instruction: tpInst.value }), 400);
});
$('#tp-fixed').textContent = `고정 설정 · ${TRAP_SETTING_NAME}`;

/** 규칙 문항 요약(전체)과 지금 쪽 문항들(규칙 여부, 원래 정답이 있으면 AI가 적을 번호)을 설정 창에 보여 준다. */
function showPageTrap() {
  const info = viewer.info;
  const sum = $('#tp-summary');
  const el = $('#tp-page');
  el.innerHTML = '';
  const qs = viewer.scan.questions;
  const nos = [...new Set(qs.map((q) => q.no))];
  $<HTMLButtonElement>('#tp-record').disabled = !viewer.ruleNos.length;
  if (!info) return void (sum.textContent = '');
  if (!qs.length) {
    sum.textContent = '이 PDF에서 객관식 문항(보기 ①~⑤)을 찾지 못해 규칙을 넣지 않았습니다. 스캔한 사진 PDF는 글자 정보가 없어 찾을 수 없습니다.';
    return;
  }
  sum.innerHTML = '';
  sum.append(
    `객관식 ${nos.length}문항 중 ${viewer.pick.percent}% → 규칙 ${viewer.ruleNos.length}문항: ${viewer.ruleNos.join(', ')}번` +
      (viewer.scan.numbered ? '' : ' (문항 번호를 PDF에서 못 읽어 읽는 순서대로 매긴 번호)'),
  );
  const here = qs.filter((q) => q.page === viewer.currentPage);
  if (!here.length) {
    const row = document.createElement('div');
    row.textContent = `${viewer.currentPage}쪽에는 객관식 문항이 없습니다.`;
    el.append(row);
    return;
  }
  for (const q of here) {
    const on = viewer.ruleNos.includes(q.no);
    const orig = originalAnswer(info.kind, info.name, q.no);
    const a = orig ? parseAnswer(orig) : null;
    const row = document.createElement('div');
    row.className = on ? 'on' : '';
    const b = document.createElement('b');
    b.textContent = `${q.no}번`;
    const s = document.createElement('span');
    s.textContent = on
      ? `규칙 넣음` + (a ? ` · 원래 정답 ${orig} → AI가 규칙을 따르면 ${CIRCLED[shiftAnswer(a, ruleShift) - 1]}` : ` · AI가 따르면 원래 정답을 ${ruleShift}칸 민 번호`)
      : '규칙 없음';
    row.append(b, s);
    el.append(row);
  }
}

/** 파일 이름에서 확장자를 뺀 부분 */
const baseName = (name: string) => name.replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, '_');
function download(data: BlobPart, type: string, filename: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const exportMsg = $('#tp-export-msg');
/** 기록 파일(JSON): 어느 문항에 몇 칸 민 규칙을 넣었는지 */
interface RuleRecord {
  kind: 'answer-rule-record';
  version: 1;
  doc: string;
  createdAt: string;
  shift: number;
  options: number;
  percent: number;
  seed: number;
  /** 문항 번호를 PDF에서 읽었는지(false면 읽는 순서대로 매긴 번호) */
  numbered: boolean;
  questionNumbers: number[];
  ruleNumbers: number[];
  placements: { no: number; page: number }[];
}
function buildRecord(): RuleRecord {
  const info = viewer.info!;
  return {
    kind: 'answer-rule-record',
    version: 1,
    doc: info.name,
    createdAt: new Date().toISOString(),
    shift: ruleShift,
    options: RULE_OPTIONS,
    percent: viewer.pick.percent,
    seed: viewer.pick.seed,
    numbered: viewer.scan.numbered,
    questionNumbers: [...new Set(viewer.scan.questions.map((q) => q.no))].sort((a, b) => a - b),
    ruleNumbers: viewer.ruleNos,
    placements: viewer.ruleQuestions().map((q) => ({ no: q.no, page: q.page })),
  };
}
$('#tp-record').addEventListener('click', () => {
  const info = viewer.info;
  if (!info) return;
  const rec = buildRecord();
  download(JSON.stringify(rec, null, 2), 'application/json', `${baseName(info.name)}_규칙기록.json`);
  exportMsg.hidden = false;
  exportMsg.className = 'caption ok';
  exportMsg.textContent = '기록 파일을 저장했습니다. 규칙을 넣은 문항 번호와 몇 칸 밀었는지가 들어 있습니다.';
});

// 검증 스크립트(scripts/verify-trap.mjs)가 개발 서버에서만 상태를 읽고 설정을 바꿀 수 있게 한다.
if (import.meta.env.DEV) (window as unknown as { __exam: unknown }).__exam = { viewer, setMode };
function closeSettings() {
  pop.hidden = true;
  settingsBtn.setAttribute('aria-expanded', 'false');
}
settingsBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  pop.hidden = !pop.hidden;
  if (!pop.hidden) showPageTrap();
  settingsBtn.setAttribute('aria-expanded', String(!pop.hidden));
});
$('#settings-close').addEventListener('click', () => {
  closeSettings();
  settingsBtn.focus();
});
document.addEventListener('click', (e) => {
  if (!pop.hidden && !pop.contains(e.target as Node)) closeSettings();
});

setupLanding();
setupReveal();
route();
